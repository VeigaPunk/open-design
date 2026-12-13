// @vitest-environment node

// A media `output` is a PROJECT-RELATIVE PATH: `assets/hero.png` must land at
// <project>/assets/hero.png and be reported back under that name, and no
// output may make the daemon write — or create a directory — outside the
// project. This spec drives the real daemon HTTP boundary with a local
// OpenAI-compatible image server standing in for the provider, so it can see
// both what landed on disk and whether the provider was ever called.

import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, symlink } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, test } from 'vitest';

import { requestJson, requestJsonResult } from '@/vitest/http';
import { createMockOpenAiServer, MOCK_IMAGE_PNG_BASE64 } from '@/vitest/mock-openai';
import { createSmokeSuite } from '@/vitest/suite';

type GenerateReceipt = { startedAt: number; status: string; taskId: string };

type TaskSnapshot = {
  error?: { message?: string; nextStep?: string; status?: number } | null;
  file?: { kind?: string; mime?: string; name?: string; size?: number } | null;
  nextSince?: number;
  status: string;
  taskId: string;
};

type TaskListResponse = {
  tasks: Array<{ error?: { message?: string } | null; file?: { name?: string } | null; status: string; taskId: string }>;
};

type FilesResponse = { files: Array<{ name: string }> };

const FOREIGN_ORIGIN = 'http://evil.example';
const IMAGE_MODEL = 'gpt-image-1';

describe('media output path', () => {
  test('[P1] media output lands at its project-relative path and never escapes the project', async () => {
    const suite = await createSmokeSuite('media-output-path');
    const provider = await createMockOpenAiServer({ model: IMAGE_MODEL });
    const outside = join(suite.scratchDir, 'outside');
    await mkdir(outside, { recursive: true });

    try {
      await suite.with.toolsDev(async ({ start }) => {
        const daemonUrl = start.daemon?.status.url;
        if (typeof daemonUrl !== 'string') throw new Error('tools-dev did not expose the daemon URL');
        const imageCalls = () =>
          provider.requests().filter((request) => request.path === '/v1/images/generations').length;

        await requestJson(daemonUrl, '/api/app-config', {
          body: {
            onboardingCompleted: true,
            telemetry: { artifactManifest: false, content: false, metrics: false },
          },
          method: 'PUT',
        });
        await requestJson(daemonUrl, '/api/media/config', {
          body: { providers: { openai: { apiKey: 'e2e-placeholder-key', baseUrl: provider.baseUrl } } },
          method: 'PUT',
        });

        const projectId = `media-output-${randomUUID()}`;
        await requestJson(daemonUrl, '/api/projects', {
          body: {
            designSystemId: null,
            id: projectId,
            metadata: { kind: 'image' },
            name: 'Media output path',
            skillId: null,
          },
        });
        // The project directory exists once it holds a file; the symlink
        // fixtures below are planted inside it.
        await requestJson(daemonUrl, `/api/projects/${projectId}/files`, {
          body: { content: 'fixture', encoding: 'utf8', name: 'readme.txt' },
        });
        const projectDir = join(suite.dataDir, 'projects', projectId);
        await symlink(outside, join(projectDir, 'linked'));
        await symlink(join(outside, 'dangling-target.png'), join(projectDir, 'dangle.png'));
        await symlink(join(outside, 'swapped-target.png'), join(projectDir, 'swap.png'));

        const settle = async (output: string): Promise<TaskSnapshot> => {
          const generated = await requestJsonResult<GenerateReceipt | { error: unknown }>(
            daemonUrl,
            `/api/projects/${projectId}/media/generate`,
            { body: { model: IMAGE_MODEL, output, prompt: 'a lighthouse', surface: 'image' } },
          );
          expect(generated.status, `generate ${output}`).toBe(202);
          const receipt = generated.body as GenerateReceipt;
          expect(typeof receipt.taskId).toBe('string');

          let since = 0;
          const deadline = Date.now() + 30_000;
          while (Date.now() < deadline) {
            const { body: snapshot } = await requestJsonResult<TaskSnapshot>(
              daemonUrl,
              `/api/media/tasks/${receipt.taskId}/wait`,
              { body: { since, timeoutMs: 5_000 } },
            );
            if (snapshot.status === 'done' || snapshot.status === 'failed' || snapshot.status === 'interrupted') {
              return snapshot;
            }
            since = snapshot.nextSince ?? since;
          }
          throw new Error(`media task ${receipt.taskId} did not settle in time`);
        };

        // A nested output keeps its directory.
        const nested = await settle('assets/hero.png');
        expect(nested.status).toBe('done');
        expect(nested.file?.name).toBe('assets/hero.png');
        expect(nested.file?.kind).toBe('image');
        expect(await readFile(join(projectDir, 'assets', 'hero.png'))).toEqual(
          Buffer.from(MOCK_IMAGE_PNG_BASE64, 'base64'),
        );
        expect(await exists(join(projectDir, 'assets_hero.png'))).toBe(false);
        expect(imageCalls()).toBe(1);

        // The renderer's suggested extension swaps the basename only: a dotted
        // directory segment is never mistaken for the file's own extension.
        const swapped = await settle('assets.v2/poster.jpg');
        expect(swapped.status).toBe('done');
        expect(swapped.file?.name).toBe('assets.v2/poster.png');
        expect(await exists(join(projectDir, 'assets.v2', 'poster.png'))).toBe(true);
        expect(await exists(join(projectDir, 'assets.png'))).toBe(false);
        expect(imageCalls()).toBe(2);

        const files = await requestJson<FilesResponse>(daemonUrl, `/api/projects/${projectId}/files`);
        expect(files.files.map((file) => file.name)).toEqual(
          expect.arrayContaining(['assets/hero.png', 'assets.v2/poster.png']),
        );

        // Every refusal is decided before the provider is called and before
        // anything is created on disk.
        const refusals: Array<{ output: string; reason: RegExp }> = [
          { output: '../escape.png', reason: /invalid file name/ },
          { output: '/abs.png', reason: /invalid file name/ },
          { output: 'C:\\drive.png', reason: /invalid file name/ },
          { output: 'a/../b.png', reason: /invalid file name/ },
          { output: '%2e%2e%2fencoded.png', reason: /encoded path separator/ },
          { output: '.file-versions/x.png', reason: /reserved project path/ },
          { output: 'linked/hero.png', reason: /escapes project dir/ },
          { output: 'linked/deep/hero.png', reason: /escapes project dir/ },
          { output: 'dangle.png', reason: /existing symlink/ },
          { output: 'assets', reason: /existing directory/ },
          { output: 'assets/', reason: /existing directory/ },
        ];
        for (const { output, reason } of refusals) {
          const snapshot = await settle(output);
          expect(snapshot.status, output).toBe('failed');
          expect(snapshot.error?.message, output).toMatch(reason);
          expect(snapshot.file ?? null, output).toBeNull();
        }
        expect(imageCalls(), 'no refusal reached the provider').toBe(2);
        expect(await readdir(outside), 'nothing was created outside the project').toEqual([]);
        expect(await exists(join(projectDir, 'escape.png'))).toBe(false);
        expect(await exists(join(projectDir, 'b.png'))).toBe(false);

        // The extension swap names a path the pre-flight never saw. The
        // renderer has already answered by then, but the write is still
        // checked again: a dangling symlink at the swapped name is refused
        // instead of being followed out of the project.
        const swappedOntoLink = await settle('swap.jpg');
        expect(swappedOntoLink.status).toBe('failed');
        expect(swappedOntoLink.error?.message).toMatch(/"swap\.png" is an existing symlink/);
        expect(imageCalls()).toBe(3);
        expect(await readdir(outside)).toEqual([]);
        expect(await exists(join(projectDir, 'swap.jpg'))).toBe(false);

        // The project task list reports the same outcomes the waits did.
        const tasks = await requestJson<TaskListResponse>(
          daemonUrl,
          `/api/projects/${projectId}/media/tasks?includeDone=1`,
        );
        expect(
          tasks.tasks.filter((task) => task.status === 'done').map((task) => task.file?.name),
        ).toEqual(expect.arrayContaining(['assets/hero.png', 'assets.v2/poster.png']));
        expect(tasks.tasks.filter((task) => task.status === 'failed')).toHaveLength(refusals.length + 1);

        // Media routes refuse a foreign browser origin before any dispatch.
        const foreignGenerate = await requestJsonResult(daemonUrl, `/api/projects/${projectId}/media/generate`, {
          body: { model: IMAGE_MODEL, output: 'foreign.png', prompt: 'a lighthouse', surface: 'image' },
          headers: { origin: FOREIGN_ORIGIN },
        });
        expect(foreignGenerate.status).toBe(403);
        const foreignWait = await requestJsonResult(daemonUrl, `/api/media/tasks/${nested.taskId}/wait`, {
          body: { since: 0, timeoutMs: 0 },
          headers: { origin: FOREIGN_ORIGIN },
        });
        expect(foreignWait.status).toBe(403);
        const foreignList = await requestJsonResult(daemonUrl, `/api/projects/${projectId}/media/tasks`, {
          headers: { origin: FOREIGN_ORIGIN },
        });
        expect(foreignList.status).toBe(403);
        expect(imageCalls()).toBe(3);
        expect(await exists(join(projectDir, 'foreign.png'))).toBe(false);
      }, {
        env: {
          AMR_HOME: join(suite.scratchDir, 'amr-home'),
          AZURE_API_KEY: '',
          AZURE_OPENAI_API_KEY: '',
          OD_OPENAI_API_KEY: '',
          // A local e2e daemon never phones the telemetry sink.
          OPEN_DESIGN_VELA_TELEMETRY: 'off',
          OPENAI_API_KEY: '',
        },
      });
    } finally {
      await provider.close();
    }
  }, 180_000);
});

async function exists(path: string): Promise<boolean> {
  return lstat(path).then(() => true, () => false);
}

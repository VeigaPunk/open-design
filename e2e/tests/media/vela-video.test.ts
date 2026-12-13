// @vitest-environment node

// The Vela video catalogue does not publish an audio envelope for magi-2, yet
// the CLI rejects a magi-2 submission that omits `--generate-audio`. The
// daemon therefore decides from its own audio-model list, and every silent
// model must stay silent. This spec drives the real daemon HTTP boundary with
// a local fake `vela` executable (VELA_BIN) and inspects the exact argv the
// daemon submits, so no provider call or network access is involved.

import { randomUUID } from 'node:crypto';
import { chmod, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, test } from 'vitest';

import { requestJson, requestJsonResult } from '@/vitest/http';
import { createSmokeSuite } from '@/vitest/suite';

type GenerateReceipt = { status: string; taskId: string };

type TaskSnapshot = {
  error?: { code?: string; message?: string; nextStep?: string; status?: number } | null;
  file?: { kind?: string; mime?: string; name?: string; size?: number } | null;
  nextSince?: number;
  status: string;
  taskId: string;
};

type VelaInvocation = {
  argv: string[];
  cwd: string;
  env: { VELA_BIN?: string | null };
};

type FakeVela = { bin: string; logPath: string };

const MAGI_MODEL = 'vela/magi-2';
const SEEDANCE_MODEL = 'vela/doubao-seedance-2-0-260128';

// The 0.1.8 catalogue shape: `durations` / `ratios` / `resolutions` value
// envelopes, `max_input_images`, and no `audio` envelope for magi-2.
const VELA_CATALOGUE = {
  models: [
    {
      model: 'magi-2',
      kind: 'video',
      capabilities: {
        durations: { values: [4, 5], default: 4 },
        max_input_images: 5,
        ratios: { values: ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'], default: '16:9' },
        resolutions: { values: ['1080p'], default: '1080p' },
      },
    },
    {
      model: 'doubao-seedance-2-0-260128',
      kind: 'video',
      capabilities: {
        durations: { values: [5, 10], default: 5 },
        ratios: { values: ['16:9', '1:1'], default: '16:9' },
        resolutions: { values: ['720p', '1080p'], default: '720p' },
        max_input_images: 1,
      },
    },
  ],
};

describe('vela video audio', () => {
  test('[P1] magi-2 video submissions request generated audio while silent models stay silent', async () => {
    const suite = await createSmokeSuite('vela-video-audio');
    const fake = await createFakeVela(join(suite.scratchDir, 'fake-vela'));
    const projectId = `vela-video-${randomUUID()}`;

    await suite.with.toolsDev(async ({ start }) => {
      const daemonUrl = start.daemon?.status.url;
      if (typeof daemonUrl !== 'string') throw new Error('tools-dev did not expose the daemon URL');

      await requestJson(daemonUrl, '/api/projects', {
        body: {
          designSystemId: null,
          id: projectId,
          metadata: { kind: 'video' },
          name: 'Vela video audio',
          skillId: null,
        },
      });

      const settle = async (input: {
        aspect: string;
        length: number;
        model: string;
        output: string;
        prompt: string;
        resolution: string;
      }): Promise<TaskSnapshot> => {
        const generated = await requestJsonResult<GenerateReceipt | { error: unknown }>(
          daemonUrl,
          `/api/projects/${projectId}/media/generate`,
          { body: { ...input, surface: 'video' } },
        );
        expect(generated.status, `generate ${input.output}`).toBe(202);
        const receipt = generated.body as GenerateReceipt;
        expect(typeof receipt.taskId).toBe('string');

        let since = 0;
        const deadline = Date.now() + 60_000;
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

      const magi = await settle({
        aspect: '16:9',
        length: 4,
        model: MAGI_MODEL,
        output: 'clips/magi.mp4',
        prompt: 'a paper boat drifting down a rainy canal',
        resolution: '1080p',
      });
      const seedance = await settle({
        aspect: '16:9',
        length: 5,
        model: SEEDANCE_MODEL,
        output: 'clips/seedance.mp4',
        prompt: 'a paper boat drifting down a rainy canal',
        resolution: '720p',
      });

      // Record the evidence before asserting on it: a failing expectation must
      // still leave the observed argv inspectable in the report.
      const invocations = await readInvocations(fake.logPath);
      const genArgvs = invocations
        .filter((invocation) => invocation.argv[0] === 'video' && invocation.argv[1] === 'gen')
        .map((invocation) => invocation.argv);
      const magiArgv = genArgvs.find((argv) => flagValue(argv, '--model') === 'magi-2');
      const seedanceArgv = genArgvs.find(
        (argv) => flagValue(argv, '--model') === 'doubao-seedance-2-0-260128',
      );
      await suite.report.json('vela-argv.json', {
        generatedAt: new Date().toISOString(),
        magi: { argv: magiArgv ?? null, snapshot: magi },
        seedance: { argv: seedanceArgv ?? null, snapshot: seedance },
        invocations,
      });

      expect(magi.status).toBe('done');
      expect(magi.file?.name).toBe('clips/magi.mp4');
      expect(magi.file?.kind).toBe('video');
      const magiBytes = await stat(join(suite.dataDir, 'projects', projectId, 'clips', 'magi.mp4'));
      expect(magiBytes.size).toBeGreaterThan(0);

      expect(seedance.status).toBe('done');
      expect(seedance.file?.name).toBe('clips/seedance.mp4');

      expect(magiArgv, 'magi-2 video gen invocation was not recorded').toBeDefined();
      expect(flagValue(magiArgv!, '--model')).toBe('magi-2');
      expect(magiArgv).toContain('--generate-audio');
      expect(magiArgv).toEqual(
        expect.arrayContaining(['--duration', '4', '--ratio', '16:9', '--resolution', '1080p', '--no-wait', '--json']),
      );

      // A silent model must not inherit the audio flag: the magi-2 exception is
      // per-model, not "every Vela video submission".
      expect(seedanceArgv, 'seedance video gen invocation was not recorded').toBeDefined();
      expect(flagValue(seedanceArgv!, '--model')).toBe('doubao-seedance-2-0-260128');
      expect(seedanceArgv).not.toContain('--generate-audio');
      expect(seedanceArgv).toEqual(
        expect.arrayContaining(['--duration', '5', '--ratio', '16:9', '--resolution', '720p', '--no-wait', '--json']),
      );

      // A submit the CLI refuses before a task exists carries its verdict only
      // on stderr. The task record has to keep the 402 so the client offers
      // credit instead of a generic "contact support" dead end.
      const refused = await settle({
        aspect: '16:9',
        length: 4,
        model: MAGI_MODEL,
        output: 'clips/no-credit.mp4',
        prompt: 'a paper boat (out-of-credit account)',
        resolution: '1080p',
      });
      await suite.report.json('vela-refusal.json', refused);
      expect(refused.status).toBe('failed');
      expect(refused.error?.status).toBe(402);
      expect(refused.error?.code).toBe('insufficient_balance');
      expect(refused.error?.nextStep).toBe('add-credit');
    }, {
      env: {
        AMR_HOME: join(suite.scratchDir, 'amr-home'),
        AZURE_API_KEY: '',
        AZURE_OPENAI_API_KEY: '',
        OD_OPENAI_API_KEY: '',
        // Poll fast so the fake CLI task settles in milliseconds.
        OD_VELA_VIDEO_POLL_INTERVAL_MS: '50',
        // A local e2e daemon never phones the telemetry sink.
        OPEN_DESIGN_VELA_TELEMETRY: 'off',
        OPENAI_API_KEY: '',
        VELA_API_KEY: '',
        VELA_BIN: fake.bin,
        VELA_LINK_URL: '',
        VELA_RUNTIME_KEY: '',
      },
    });
  }, 180_000);
});

/**
 * Install a fake `vela` executable that records every invocation and answers
 * the media subcommands the daemon uses. The wrapper execs this Node binary by
 * absolute path, so the daemon's sanitized spawn PATH cannot hide it.
 */
async function createFakeVela(root: string): Promise<FakeVela> {
  await mkdir(root, { recursive: true });
  const logPath = join(root, 'invocations.jsonl');
  const counterPath = join(root, 'video-task-counter');
  const scriptPath = join(root, 'fake-vela.mjs');
  const binPath = join(root, 'vela');
  const outputBytesHex = '00000018667479706d703432000000006d70343269736f6d';

  const script = [
    "import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';",
    '',
    `const LOG_PATH = ${JSON.stringify(logPath)};`,
    `const COUNTER_PATH = ${JSON.stringify(counterPath)};`,
    `const CATALOGUE = ${JSON.stringify(VELA_CATALOGUE)};`,
    '',
    'const argv = process.argv.slice(2);',
    'appendFileSync(',
    '  LOG_PATH,',
    "  JSON.stringify({ argv, cwd: process.cwd(), env: { VELA_BIN: process.env.VELA_BIN ?? null } }) + '\\n',",
    ');',
    '',
    'const flagValue = (name) => {',
    '  const index = argv.indexOf(name);',
    "  return index >= 0 ? argv[index + 1] : undefined;",
    '};',
    "const emit = (value) => process.stdout.write(JSON.stringify(value) + '\\n');",
    'const fail = (message) => {',
    "  process.stderr.write('fake vela: ' + message + '\\n');",
    '  process.exit(1);',
    '};',
    '',
    "if (argv.length === 1 && argv[0] === '--version') {",
    "  process.stdout.write('0.1.8\\n');",
    "} else if (argv[0] === 'media' && argv[1] === 'models' && argv.includes('--json')) {",
    '  emit(CATALOGUE);',
    "} else if (argv[0] === 'video' && argv[1] === 'gen' && argv.includes('--json')) {",
    "  if ((flagValue('--prompt') || '').includes('out-of-credit')) {",
    // The CLI's real billing refusal: no task JSON, only this stderr sentence.
    "    process.stderr.write('Error: insufficient credits; recharge before retrying (insufficient_balance, HTTP 402)\\n');",
    '    process.exit(1);',
    '  }',
    '  let next = 1;',
    '  try {',
    "    next = Number(readFileSync(COUNTER_PATH, 'utf8').trim()) || 1;",
    '  } catch {',
    '    next = 1;',
    '  }',
    '  writeFileSync(COUNTER_PATH, String(next + 1));',
    "  emit({ task_id: 'mt_e2e_' + next, status: 'queued' });",
    "} else if (argv[0] === 'video' && argv[1] === 'get') {",
    '  const taskId = argv[2];',
    "  const output = flagValue('--output');",
    "  if (typeof taskId !== 'string' || taskId === '' || typeof output !== 'string' || output === '') {",
    "    fail('video get needs <task_id> and --output <path>');",
    '  }',
    `  writeFileSync(output, Buffer.from(${JSON.stringify(outputBytesHex)}, 'hex'));`,
    '  emit({ task_id: taskId, status: \'succeeded\' });',
    '} else {',
    "  fail('unsupported invocation: ' + argv.join(' '));",
    '}',
    '',
  ].join('\n');

  await writeFile(scriptPath, script, 'utf8');
  await writeFile(
    binPath,
    `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(scriptPath)} "$@"\n`,
    'utf8',
  );
  await chmod(binPath, 0o755);
  return { bin: binPath, logPath };
}

async function readInvocations(logPath: string): Promise<VelaInvocation[]> {
  const raw = await readFile(logPath, 'utf8');
  return raw
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as VelaInvocation);
}

function flagValue(argv: readonly string[], name: string): string | undefined {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

/**
 * Media `output` is a PROJECT-RELATIVE PATH, not a bare filename.
 *
 * The dispatcher used to resolve it with sanitizeName(), which replaces `/`
 * with `_`: `assets/hero.png` was written as `assets_hero.png` at the project
 * root while the task reported the caller's `assets/hero.png`, so the file the
 * agent referenced did not exist. Path-bearing output now goes through
 * sanitizePath() semantics (per-segment sanitization, separator preserved) and
 * invalid paths are rejected outright instead of being flattened into some
 * other root file.
 *
 * Everything here runs the local stub renderer (OD_MEDIA_ALLOW_STUBS=1) — no
 * provider is contacted and nothing is billed.
 */

import { execFile as execFileCb } from 'node:child_process';
import type { Dirent } from 'node:fs';
import { link, lstat, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { generateMedia } from '../../src/media/index.js';

const execFile = promisify(execFileCb);

// `bfl` has no renderer wired up, so (provider, surface) falls through to the
// stub — the cheapest deterministic path through the dispatcher.
const STUB_MODEL = 'flux-schnell';
const STUB_IMAGE = { surface: 'image' as const, model: STUB_MODEL };

// JPEG magic bytes: sniffImageExt() answers '.jpg', so a renderer that
// suggests a different suffix than the requested one can be exercised.
const JPEG_BASE64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a';

describe('media output resolves as a project-relative path', () => {
  let root: string;
  let projectRoot: string;
  let projectsRoot: string;
  let projectDir: string;

  const originalAllowStubs = process.env.OD_MEDIA_ALLOW_STUBS;
  const originalImageRouterKey = process.env.OD_IMAGEROUTER_API_KEY;
  const originalMediaConfigDir = process.env.OD_MEDIA_CONFIG_DIR;

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'od-media-output-path-'));
    projectRoot = path.join(root, 'project-root');
    projectsRoot = path.join(projectRoot, '.od', 'projects');
    projectDir = path.join(projectsRoot, 'project-1');
    await mkdir(projectsRoot, { recursive: true });
    process.env.OD_MEDIA_ALLOW_STUBS = '1';
    // No provider credential may leak into the dispatch: the point is the
    // stub path, never a real (billed) request.
    delete process.env.OD_IMAGEROUTER_API_KEY;
    delete process.env.OD_MEDIA_CONFIG_DIR;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    if (originalAllowStubs == null) delete process.env.OD_MEDIA_ALLOW_STUBS;
    else process.env.OD_MEDIA_ALLOW_STUBS = originalAllowStubs;
    if (originalImageRouterKey == null) delete process.env.OD_IMAGEROUTER_API_KEY;
    else process.env.OD_IMAGEROUTER_API_KEY = originalImageRouterKey;
    if (originalMediaConfigDir == null) delete process.env.OD_MEDIA_CONFIG_DIR;
    else process.env.OD_MEDIA_CONFIG_DIR = originalMediaConfigDir;
    await rm(root, { recursive: true, force: true });
  });

  async function listProjectFiles(): Promise<string[]> {
    const out: string[] = [];
    async function walk(dir: string, rel: string) {
      let entries: Dirent[] = [];
      try {
        entries = await readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const childRel = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) await walk(path.join(dir, entry.name), childRel);
        else out.push(childRel);
      }
    }
    await walk(projectDir, '');
    return out.sort();
  }

  it('keeps the directory of a path-bearing output and reports it verbatim', async () => {
    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'assets/hero.png',
    });

    expect(result.name).toBe('assets/hero.png');
    const written = await stat(path.join(projectDir, 'assets', 'hero.png'));
    expect(written.isFile()).toBe(true);
    expect(result.size).toBe(written.size);
    // The pre-fix behavior wrote `assets_hero.png` at the root; nothing may
    // land there any more.
    expect(await listProjectFiles()).toEqual(['assets/hero.png']);
  });

  it('still writes a plain filename at the project root', async () => {
    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'hero.png',
    });

    expect(result.name).toBe('hero.png');
    expect((await stat(path.join(projectDir, 'hero.png'))).isFile()).toBe(true);
    expect(await listProjectFiles()).toEqual(['hero.png']);
  });

  it('keeps automatic naming when output is absent', async () => {
    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
    });

    expect(result.name).toMatch(/^image-flux-schnell-[a-z0-9]+\.png$/);
    expect(result.name).not.toContain('/');
    expect((await stat(path.join(projectDir, result.name))).isFile()).toBe(true);
    expect(await listProjectFiles()).toEqual([result.name]);
  });

  it('sanitizes each segment while preserving the directory', async () => {
    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'my assets/he ro.png',
    });

    expect(result.name).toBe('my-assets/he-ro.png');
    expect((await stat(path.join(projectDir, 'my-assets', 'he-ro.png'))).isFile()).toBe(true);
  });

  it.each([
    ['./assets/hero.png', 'assets/hero.png'],
    ['assets/./hero.png', 'assets/hero.png'],
    ['assets//hero.png', 'assets/hero.png'],
  ])('normalizes %s to %s', async (output, expected) => {
    // '.' is a no-op in every path join the project performs, so a caller's
    // natural `./assets/hero.png` guess must land exactly where it says.
    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output,
    });

    expect(result.name).toBe(expected);
    expect((await stat(path.join(projectDir, expected))).isFile()).toBe(true);
    expect(await listProjectFiles()).toEqual([expected]);
  });

  it.each([
    ['parent traversal', '../evil.png'],
    ['nested traversal', 'assets/../../evil.png'],
    ['dot-segment traversal', 'assets/../evil.png'],
    ['absolute path', '/etc/passwd'],
    ['drive letter', 'C:/Windows/system32/evil.png'],
    ['reserved project segment', '.file-versions/evil.png'],
    ['encoded traversal', '%2e%2e/evil.png'],
    ['encoded separator', 'assets%2Fhero.png'],
    ['NUL byte', 'assets/hero\u0000.png'],
  ])('rejects %s and leaves no file behind', async (_label, output) => {
    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output,
    })).rejects.toThrow();

    expect(await listProjectFiles()).toEqual([]);
    // Nothing escaped the project either.
    await expect(stat(path.join(projectsRoot, 'evil.png'))).rejects.toThrow();
    await expect(stat(path.join(root, 'evil.png'))).rejects.toThrow();
  });

  it('refuses to write through a project subdirectory symlink that leaves the project', async () => {
    // Honoring directories makes this reachable: `assets` resolves inside the
    // project by string, but the OS follows the link at write time.
    const outside = path.join(root, 'outside');
    await mkdir(outside, { recursive: true });
    await mkdir(projectDir, { recursive: true });
    await symlink(outside, path.join(projectDir, 'assets'), 'dir');

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'assets/hero.png',
    })).rejects.toThrow();

    expect(await readdir(outside)).toEqual([]);
  });

  it('preserves the directory when a renderer suggests a different extension', async () => {
    // A sniffer-backed renderer is needed for suggestedExt: the stub never
    // suggests one. imagerouter sniffs the served bytes, so JPEG bytes in a
    // request for `assets/hero.png` must land as `assets/hero.jpg`. `fetch` is
    // mocked — no provider is contacted and nothing is billed.
    process.env.OD_IMAGEROUTER_API_KEY = 'test-key';
    const fetchMock = vi.fn(async () => new Response(
      JSON.stringify({ data: [{ b64_json: JPEG_BASE64 }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      surface: 'image',
      model: 'openai/gpt-image-2',
      prompt: 'a hero image',
      output: 'assets/hero.png',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    // A stub fallback here would produce no suggestedExt and hide the swap.
    expect(result.providerId).toBe('imagerouter');
    expect(result.usedStubFallback).toBe(false);
    expect(result.name).toBe('assets/hero.jpg');
    expect((await stat(path.join(projectDir, 'assets', 'hero.jpg'))).isFile()).toBe(true);
    expect(await listProjectFiles()).toEqual(['assets/hero.jpg']);
  });

  it('keeps a dotted directory segment when the extension is swapped', async () => {
    // The extension is read from the basename only: a dot in a directory
    // segment must not be mistaken for the file's own extension, which would
    // rewrite `assets.v2/hero` to `assets.png` at the project root.
    process.env.OD_IMAGEROUTER_API_KEY = 'test-key';
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ data: [{ b64_json: JPEG_BASE64 }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )));

    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      surface: 'image',
      model: 'openai/gpt-image-2',
      prompt: 'a hero image',
      output: 'assets.v2/hero',
    });

    expect(result.name).toBe('assets.v2/hero.jpg');
    expect(await listProjectFiles()).toEqual(['assets.v2/hero.jpg']);
  });

  it('rejects a directory chain that leaves the project without creating anything outside it', async () => {
    // `assets` is a symlink out of the project and the output names a segment
    // that does not exist under it. mkdir(dirname(target), { recursive: true })
    // follows the link and CREATES `deep` outside the project before the
    // symlink-aware boundary ever runs, so the rejection must come first.
    const outside = path.join(root, 'outside');
    await mkdir(outside, { recursive: true });
    await mkdir(projectDir, { recursive: true });
    await symlink(outside, path.join(projectDir, 'assets'), 'dir');

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'assets/deep/hero.png',
    })).rejects.toThrow();

    // Nothing was materialized through the link: `deep` is gone from the
    // outside directory and never existed under the project either.
    expect(await readdir(outside)).toEqual([]);
    await expect(stat(path.join(outside, 'deep'))).rejects.toThrow();
    await expect(stat(path.join(projectDir, 'assets', 'deep', 'hero.png'))).rejects.toThrow();
  });

  it.each([
    ['a directory name', 'assets'],
    ['a directory name with a trailing separator', 'assets/'],
  ])('refuses %s as the output before any provider is called', async (_label, output) => {
    // The target is an existing directory: the write can only ever fail with
    // EISDIR, so a real provider must not be called (and billed) first.
    await mkdir(path.join(projectDir, 'assets'), { recursive: true });
    process.env.OD_IMAGEROUTER_API_KEY = 'test-key';
    const fetchMock = vi.fn(async () => new Response(
      JSON.stringify({ data: [{ b64_json: JPEG_BASE64 }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      surface: 'image',
      model: 'openai/gpt-image-2',
      prompt: 'a hero image',
      output,
    })).rejects.toThrow();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(await listProjectFiles()).toEqual([]);
  });

  it('refuses to write through a pre-existing symlink at the output path', async () => {
    // A DANGLING link at the target is invisible to the symlink-aware boundary:
    // realpath() fails with ENOENT, so the longest-existing-prefix fallback
    // re-appends the final segment and the string check passes. Following it
    // would materialize the file outside the project, so escapes are refused.
    const outside = path.join(root, 'outside');
    await mkdir(outside, { recursive: true });
    await mkdir(projectDir, { recursive: true });
    await symlink(path.join(outside, 'evil.png'), path.join(projectDir, 'hero.png'), 'file');

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'hero.png',
    })).rejects.toThrow();

    expect(await readdir(outside)).toEqual([]);
    await expect(stat(path.join(outside, 'evil.png'))).rejects.toThrow();
  });

  it('follows a dangling output symlink that resolves inside the project', async () => {
    // A legitimate layout: `hero.png` links to a shot that does not exist yet.
    // The link is invisible to realpath(), so it must be followed by hand and
    // the bytes must land at the link target.
    await mkdir(path.join(projectDir, 'shots'), { recursive: true });
    await symlink('shots/0004.png', path.join(projectDir, 'hero.png'));

    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'hero.png',
    });

    expect(result.name).toBe('hero.png');
    const written = await stat(path.join(projectDir, 'shots', '0004.png'));
    expect(written.isFile()).toBe(true);
    expect(result.size).toBe(written.size);
  });

  it('creates the output directory only once the provider returned bytes', async () => {
    // A failed provider call must not leave an empty `assets/deep/` behind;
    // the pre-flight may only inspect, never mkdir.
    process.env.OD_IMAGEROUTER_API_KEY = 'test-key';
    delete process.env.OD_MEDIA_ALLOW_STUBS;
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ error: { message: 'upstream unavailable' } }),
      { status: 503, headers: { 'content-type': 'application/json' } },
    )));

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      surface: 'image',
      model: 'openai/gpt-image-2',
      prompt: 'a hero image',
      output: 'assets/deep/hero.png',
    })).rejects.toThrow();

    expect(await listProjectFiles()).toEqual([]);
    await expect(stat(path.join(projectDir, 'assets'))).rejects.toThrow();
  });

  it('refuses a symlink swapped in between the target check and the write', async () => {
    // The target did not exist at check time, so the write is exclusive: a
    // link appearing in the window must make it fail, never be followed.
    const outside = path.join(root, 'outside');
    await mkdir(outside, { recursive: true });

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'hero.png',
      beforeWriteForTest: async (writeTarget: string) => {
        await symlink(path.join(outside, 'evil.png'), writeTarget);
      },
    })).rejects.toThrow();

    expect(await readdir(outside)).toEqual([]);
    await expect(stat(path.join(outside, 'evil.png'))).rejects.toThrow();
  });

  it('overwrites an existing regular output file without leaving a temp file behind', async () => {
    const request = {
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'hero.png',
    };

    await generateMedia(request);
    const result = await generateMedia(request);

    expect(result.name).toBe('hero.png');
    expect((await stat(path.join(projectDir, 'hero.png'))).size).toBe(result.size);
    // The replacement goes through a temp file; it must be rename()d away, not
    // left beside the target.
    expect(await listProjectFiles()).toEqual(['hero.png']);
  });

  it('does not follow a symlink swapped in over an existing output file', async () => {
    // The target WAS a regular file at check time, so it is replaced through a
    // temp file + rename(): rename(2) exchanges the directory entry, so a link
    // dropped in that window is replaced rather than followed.
    const outside = path.join(root, 'outside');
    await mkdir(outside, { recursive: true });
    await mkdir(projectDir, { recursive: true });
    await writeFile(path.join(projectDir, 'hero.png'), 'previous bytes');

    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'hero.png',
      beforeWriteForTest: async (writeTarget: string) => {
        await rm(writeTarget, { force: true });
        await symlink(path.join(outside, 'evil.png'), writeTarget);
      },
    });

    expect(result.name).toBe('hero.png');
    expect(await readdir(outside)).toEqual([]);
    const written = await lstat(path.join(projectDir, 'hero.png'));
    expect(written.isSymbolicLink()).toBe(false);
    expect(written.isFile()).toBe(true);
    expect(written.size).toBe(result.size);
    await expect(stat(path.join(outside, 'evil.png'))).rejects.toThrow();
  });

  it('refuses to overwrite a hard-linked output file before calling the provider', async () => {
    const outside = path.join(root, 'outside');
    await mkdir(outside, { recursive: true });
    await mkdir(projectDir, { recursive: true });
    const secretPath = path.join(outside, 'secret.txt');
    await writeFile(secretPath, 'original bytes');
    await link(secretPath, path.join(projectDir, 'hero.png'));

    process.env.OD_IMAGEROUTER_API_KEY = 'test-key';
    delete process.env.OD_MEDIA_ALLOW_STUBS;
    const fetchMock = vi.fn(async () => new Response(
      JSON.stringify({ data: [{ b64_json: JPEG_BASE64 }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      surface: 'image',
      model: 'openai/gpt-image-2',
      prompt: 'a hero image',
      output: 'hero.png',
    })).rejects.toThrow(/hard links/);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(await readFile(secretPath, 'utf8')).toBe('original bytes');
  });

  it.skipIf(process.platform === 'win32')('refuses to overwrite a FIFO output instead of blocking on it', async () => {
    // Without the isFile() check this write opens the FIFO and never returns:
    // there is no reader, so the open blocks until the test times out.
    await mkdir(projectDir, { recursive: true });
    await execFile('mkfifo', [path.join(projectDir, 'hero.png')]);

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'hero.png',
    })).rejects.toThrow(/non-regular file/);
  }, 2000);

  it('refuses an existing in-project symlink that resolves into a reserved project directory', async () => {
    // The request names `hero.png`, so the request-level reserved-segment
    // check cannot see it; the link resolves into .file-versions, whose
    // manifest must not be replaced by media bytes.
    const reservedDir = path.join(projectDir, '.file-versions', 'abc');
    await mkdir(reservedDir, { recursive: true });
    await writeFile(path.join(reservedDir, 'manifest.json'), '{"entries":[]}');
    await symlink('.file-versions/abc/manifest.json', path.join(projectDir, 'hero.png'));

    await expect(generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      ...STUB_IMAGE,
      prompt: 'a hero image',
      output: 'hero.png',
    })).rejects.toThrow(/reserved project path/);

    expect(await readFile(path.join(reservedDir, 'manifest.json'), 'utf8')).toBe('{"entries":[]}');
  });
});

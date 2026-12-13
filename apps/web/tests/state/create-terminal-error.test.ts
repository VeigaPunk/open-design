import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTerminal } from '../../src/state/projects';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createTerminal failure reason', () => {
  it("returns the daemon's error message so the UI can say why the terminal could not start", async () => {
    const message =
      'The native PTY helper (node-pty) could not be loaded: Failed to load native module: pty.node. '
      + 'Rebuild the native addon for this Node.js with `pnpm rebuild node-pty`.';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ error: { code: 'TERMINAL_SPAWN_FAILED', message } }), {
          status: 500,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    await expect(createTerminal('project-1')).resolves.toEqual({ terminal: null, error: message });
  });

  it('returns no reason when the failure body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('bad gateway', { status: 502 })));

    await expect(createTerminal('project-1')).resolves.toEqual({ terminal: null, error: null });
  });
});

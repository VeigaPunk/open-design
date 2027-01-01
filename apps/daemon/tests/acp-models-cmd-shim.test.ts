import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { detectAcpModels } from '../src/agent-protocol/index.js';

const realPlatform = process.platform;
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'od-acp-shim-'));
});

afterEach(() => {
  Object.defineProperty(process, 'platform', { value: realPlatform, configurable: true });
  rmSync(root, { recursive: true, force: true });
});

const AGENT_SOURCE = `
import { createInterface } from 'node:readline';
createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method } = JSON.parse(line);
  const result = method === 'session/new'
    ? { sessionId: 's1', models: { availableModels: [{ modelId: 'k2', name: 'K2' }] } }
    : {};
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\\n');
});
`;

/**
 * Lay out an ACP agent the way `npm i -g` does on Windows: a `.cmd` shim that is
 * only runnable through cmd.exe, in a directory whose name contains a space.
 * Off Windows, a stand-in ComSpec records its argv and runs the agent, so the
 * launch path is exercised on every CI platform.
 */
function installShimmedAgent(): { bin: string; env: NodeJS.ProcessEnv; comSpecArgvPath: string } {
  const dir = join(root, 'npm global');
  mkdirSync(dir);
  const agent = join(dir, 'agent.mjs');
  const bin = join(dir, 'kimi.cmd');
  const comSpecArgvPath = join(dir, 'comspec-argv.json');
  writeFileSync(agent, AGENT_SOURCE);
  writeFileSync(bin, `@"${process.execPath}" "%~dp0agent.mjs" %*\r\n`);
  if (realPlatform === 'win32') return { bin, env: process.env, comSpecArgvPath };

  const comSpec = join(dir, 'comspec.mjs');
  writeFileSync(comSpec, [
    `#!${process.execPath}`,
    `import { writeFileSync } from 'node:fs';`,
    `writeFileSync(${JSON.stringify(comSpecArgvPath)}, JSON.stringify(process.argv.slice(2)));`,
    `await import('./agent.mjs');`,
  ].join('\n'));
  chmodSync(comSpec, 0o755);
  Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
  return { bin, env: { ...process.env, ComSpec: comSpec }, comSpecArgvPath };
}

it('detectAcpModels reads live models from an agent installed as a Windows .cmd shim', async () => {
  const { bin, env, comSpecArgvPath } = installShimmedAgent();

  const models = await detectAcpModels({ bin, args: ['acp'], env, timeoutMs: 10_000 });

  expect(models.map((model) => model.id)).toEqual(['default', 'k2']);
  if (realPlatform !== 'win32') {
    expect(JSON.parse(readFileSync(comSpecArgvPath, 'utf8')))
      .toEqual(['/d', '/s', '/c', `""${bin}" acp"`]);
  }
});

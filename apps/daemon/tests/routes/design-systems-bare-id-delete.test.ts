/**
 * `DELETE /api/design-systems/:id` with a bare (non-`user:`) id. User design
 * systems are catalogued and deleted as `user:<dir>` by the guarded handler
 * (workspace authorization, team unshare, binding-row cleanup). A bare id
 * must never reach the filesystem: it used to crash with
 * `Failed to remove: … Received undefined`, and simply "fixing" that would
 * have deleted user systems without any of the guarded checks.
 *
 * Assertions stay on HTTP status and on-disk state, not the error body.
 */
import type http from 'node:http';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { ensureWorkspaceResource, openDatabase } from '../../src/db.js';
import { startServer } from '../../src/server.js';

describe('DELETE /api/design-systems/:id — bare ids', () => {
  let server: http.Server;
  let baseUrl: string;
  let dataDir: string;
  let userDesignSystemsDir: string;
  const cleanup: string[] = [];

  beforeAll(async () => {
    const started = (await startServer({ port: 0, returnServer: true })) as {
      url: string;
      server: http.Server;
    };
    baseUrl = started.url;
    server = started.server;
    const resolved = process.env.OD_DATA_DIR;
    if (!resolved) throw new Error('OD_DATA_DIR is required for daemon route tests');
    dataDir = resolved;
    userDesignSystemsDir = path.join(dataDir, 'design-systems');
    mkdirSync(userDesignSystemsDir, { recursive: true });
  });

  afterEach(() => {
    for (const dir of cleanup.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  function seedUserDesignSystem(dirName: string): string {
    const dir = path.join(userDesignSystemsDir, dirName);
    mkdirSync(dir, { recursive: true });
    cleanup.push(dir);
    writeFileSync(path.join(dir, 'DESIGN.md'), `# ${dirName}\n\nCategory: Testing\n\nFixture.\n`);
    return dir;
  }

  it('refuses a bare id for an installed design system and deletes it only by its user: id', async () => {
    const dir = seedUserDesignSystem('installed-brand');

    const bare = await fetch(`${baseUrl}/api/design-systems/installed-brand`, { method: 'DELETE' });
    expect(bare.status).toBe(404);
    expect(await bare.text()).not.toContain('Received undefined');
    expect(existsSync(dir)).toBe(true);

    const scoped = await fetch(`${baseUrl}/api/design-systems/user:installed-brand`, {
      method: 'DELETE',
    });
    expect(scoped.status).toBe(204);
    expect(existsSync(dir)).toBe(false);
  });

  it('does not let a bare id bypass the workspace checks of a bound design system', async () => {
    const dir = seedUserDesignSystem('claimed-brand');
    // Same daemon database the server opened (singleton keyed by data dir).
    const db = openDatabase(dataDir, { dataDir });
    ensureWorkspaceResource(db, 'design_system', 'ws-bare-id', 'user:claimed-brand', {
      visibility: 'personal',
      resourceState: 'active',
      createdByWorkspaceMemberId: 'member-owner',
    });

    // The guarded path refuses a headerless caller for a bound system.
    const scoped = await fetch(`${baseUrl}/api/design-systems/user:claimed-brand`, {
      method: 'DELETE',
    });
    expect(scoped.status).toBe(400);
    expect(existsSync(dir)).toBe(true);

    // The bare id must not succeed where the guarded path refused.
    const bare = await fetch(`${baseUrl}/api/design-systems/claimed-brand`, { method: 'DELETE' });
    expect(bare.status).toBeGreaterThanOrEqual(400);
    expect(bare.status).toBeLessThan(500);
    expect(existsSync(dir)).toBe(true);
    expect(existsSync(path.join(dir, 'DESIGN.md'))).toBe(true);
  });

  it('still refuses to delete a built-in design system', async () => {
    const resp = await fetch(`${baseUrl}/api/design-systems/agentic`, { method: 'DELETE' });
    expect(resp.status).toBe(403);
  });

  it('returns 404 for an unknown bare id', async () => {
    const resp = await fetch(`${baseUrl}/api/design-systems/no-such-brand-${Date.now()}`, {
      method: 'DELETE',
    });
    expect(resp.status).toBe(404);
  });
});

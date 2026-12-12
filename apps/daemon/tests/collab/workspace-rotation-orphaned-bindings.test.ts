// Issue #9721 — "Local project bindings are orphaned when the personal
// workspace ID rotates after sign-out/sign-in".
//
// This suite is a MECHANISM PROOF, not a fix. It seeds the reporter's exact
// before/after state against the REAL sqlite `workspace_projects` table and
// drives the REAL routes (`GET /api/workspace/directory`,
// `GET /api/workspaces/:id/projects`, `GET /api/projects`) so that every claim
// in the handoff is an observed outcome of shipped code rather than a reading
// of it.
//
// The three questions it answers, each as its own case:
//
//   1. WHY does `activeWorkspaceId` come back null? Because
//      `routes/collab-context.ts` treats the saved id as a RESTART BOOTSTRAP
//      HINT and deletes it the moment the directory stops listing it
//      (`clearIf`, lines 602-604) — it is a stored pointer that is dropped, not
//      a derived value and not rotation detection.
//
//   2. IS the old workspace gone server-side? From this daemon's side it is
//      indistinguishable from deleted: the directory is the only authority for
//      workspace existence, and `resolveExact`
//      (`collab/vela-workspace-context.ts`) gates on directory membership
//      BEFORE it will issue any request naming a workspace. There is no probe
//      that can ask "did this account own this workspace id" for an id the
//      directory no longer lists.
//
//   3. IS a rebind provable? No. `workspace_projects` carries no account-scoped
//      key — only `workspace_id` and `created_by_workspace_member_id`, and BOTH
//      rotated (the reporter's own evidence shows a new member id too). The row
//      cannot prove which account wrote it, so re-pointing it to the new
//      personal workspace would be a guess that hands one account's projects to
//      another. The last two cases pin that boundary as executable behavior:
//      the naive rebind leaks a project created by a DIFFERENT member, and
//      `collapseWorkspaceProjectHomes` (the one existing repair path) has no
//      account dimension to separate them with either.

import express from 'express';
import type http from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerProjectRoutes } from '../../src/routes/project/index.js';
import { registerCollabContextRoutes } from '../../src/routes/collab-context.js';
import {
  closeDatabase,
  ensureWorkspaceProject,
  getProject,
  getWorkspaceProject,
  getWorkspaceProjectByProjectId,
  insertProject,
  listProjects,
  listUnboundProjects,
  listWorkspaceProjectBindings,
  listWorkspaceProjects,
  openDatabase,
  rebindWorkspaceProject,
  updateWorkspaceProject,
} from '../../src/db.js';
import {
  reconcileWorkspaceProjectsWithRemote,
  type LocalTeamProjectBinding,
} from '../../src/collab/workspace-projects-reconciler.js';
import { createAuthorizeProjectRequest } from '../../src/collab/project-request-authority.js';
import { createDevWorkspaceContextProvider } from '../../src/collab/workspace-context.js';
import { createActiveWorkspaceSelectionStore } from '../../src/collab/active-workspace-selection.js';
import { workspaceContextFromDirectoryItem } from '../../src/collab/vela-workspace-context.js';
import {
  collapseWorkspaceProjectHomes,
  type WorkspaceProjectHomeRow,
} from '../../src/collab/workspace-project-home.js';
import type { WorkspaceDirectoryItem } from '@open-design/contracts';

// The reporter's own ids, so the failure shape is the reported one.
const OLD_WORKSPACE_ID = 'pb0ngd8s9wortu19vlj11o7z';
const OLD_MEMBER_ID = 'zo54o5c2wgoq967zdskchob3';
const NEW_WORKSPACE_ID = 'l12xngiivl6zf6gargdbb1gu';
const NEW_MEMBER_ID = 'er2f5lqqd2a86vhl5589rbyd';
const PROJECT_COUNT = 8;

/** The one directory item the account has AFTER the rotation. */
const ROTATED_DIRECTORY: WorkspaceDirectoryItem[] = [
  {
    workspaceId: NEW_WORKSPACE_ID,
    workspaceName: "240xu's workspace",
    workspaceType: 'personal',
    workspaceMemberId: NEW_MEMBER_ID,
    role: 'owner',
    memberStatus: 'active',
    lifecycleState: 'active',
  },
];

function personalHeaders(workspaceId: string, memberId: string): Record<string, string> {
  return {
    'content-type': 'application/json',
    'x-od-workspace-id': workspaceId,
    'x-od-workspace-member-id': memberId,
    'x-od-workspace-role': 'owner',
    'x-od-workspace-type': 'personal',
    'x-od-workspace-member-status': 'active',
    'x-od-workspace-lifecycle-state': 'active',
    'x-od-workspace-can-share-projects': 'true',
    'x-od-workspace-can-write-synced-files': 'true',
  };
}

/** One row of `listWorkspaceProjects`, narrowed to the columns read here. */
interface WorkspaceProjectListRow {
  id: string;
  workspaceId: string;
  workspaceVisibility: string;
  createdByWorkspaceMemberId: string | null;
}

/** `db.ts` returns `Record<string, any>` rows; read the three columns the
 *  assertions need without restating the whole projection. */
function projectListRows(
  database: ReturnType<typeof openDatabase>,
  workspaceId: string,
): WorkspaceProjectListRow[] {
  const rows: unknown[] = listWorkspaceProjects(database, workspaceId);
  const narrowed: WorkspaceProjectListRow[] = [];
  for (const entry of rows) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    narrowed.push({
      id: String(row.id),
      workspaceId: String(row.workspaceId),
      workspaceVisibility: String(row.workspaceVisibility),
      createdByWorkspaceMemberId:
        typeof row.createdByWorkspaceMemberId === 'string'
          ? row.createdByWorkspaceMemberId
          : null,
    });
  }
  return narrowed;
}

describe('issue #9721 — personal workspace id rotation orphans local project bindings', () => {
  let tempDir: string;
  let projectsRoot: string;
  let db: ReturnType<typeof openDatabase>;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), 'od-workspace-rotation-'));
    projectsRoot = path.join(tempDir, 'projects');
    db = openDatabase(projectsRoot, { dataDir: tempDir });
  });

  afterEach(async () => {
    closeDatabase();
    await rm(tempDir, { recursive: true, force: true });
  });

  /** The reporter's BEFORE state: 8 local projects, every binding on the old id. */
  function seedReporterBeforeState(): string[] {
    const ids: string[] = [];
    for (let index = 0; index < PROJECT_COUNT; index += 1) {
      const projectId = `project-${index}`;
      ids.push(projectId);
      insertProject(db, {
        id: projectId,
        name: `Project ${index}`,
        skillId: null,
        designSystemId: null,
        pendingPrompt: null,
        metadata: null,
        customInstructions: null,
        createdAt: 1_700_000_000_000 + index,
        updatedAt: 1_700_000_000_000 + index,
      });
      // Exactly what `bindCreatedProjectToWorkspace`
      // (collab/created-project-workspace.ts) writes at creation: personal,
      // local_only, and attributed to the creating member.
      ensureWorkspaceProject(db, {
        projectId,
        workspaceId: OLD_WORKSPACE_ID,
        visibility: 'personal',
        resourceState: 'active',
        createdByWorkspaceMemberId: OLD_MEMBER_ID,
        updatedByWorkspaceMemberId: OLD_MEMBER_ID,
        syncState: 'local_only',
        resourceHubResourceId: null,
        cloudTombstonedAt: null,
        createdAt: 1_700_000_000_000 + index,
        updatedAt: 1_700_000_000_000 + index,
      });
    }
    return ids;
  }

  /**
   * `GET /api/workspaces/:id/projects` through the REAL route, wired to the real
   * db the seed above wrote into. The authority verifier mirrors production's
   * `verifyExplicitWorkspaceRequestContext`: it resolves the request's claimed
   * pair against the directory, which is what refuses the OLD id.
   */
  function buildProjectRoutesDeps(options: {
    directory: WorkspaceDirectoryItem[];
    /** Production source gate: `OD_WORKSPACE_CONTEXT_SOURCE=vela`. */
    directoryBackedAuthority?: boolean;
  }) {
    const noop = vi.fn();
    const sendApiError = (res: express.Response, status: number, code: string, message: string) =>
      res.status(status).json({ error: { code, message } });
    // Production's real verifier shape (`collab/request-workspace-context.ts`):
    // a claimed pair the directory does not list is WORKSPACE_ACCESS_DENIED.
    const verify = async (req: express.Request) => {
      const claimedWorkspaceId = req.get('x-od-workspace-id')?.trim() ?? '';
      const claimedMemberId = req.get('x-od-workspace-member-id')?.trim() ?? '';
      if (!claimedWorkspaceId || !claimedMemberId) {
        return {
          ok: false as const,
          status: 400 as const,
          code: 'WORKSPACE_CONTEXT_REQUIRED' as const,
          message: 'an explicit workspace context is required',
        };
      }
      const membership = options.directory.find(
        (item) =>
          item.workspaceId === claimedWorkspaceId
          && item.workspaceMemberId === claimedMemberId
          && item.memberStatus === 'active'
          && item.lifecycleState !== 'deleted',
      );
      if (!membership) {
        return {
          ok: false as const,
          status: 403 as const,
          code: 'WORKSPACE_ACCESS_DENIED' as const,
          message: 'the requested workspace is not available to this member',
        };
      }
      return { ok: true as const, context: workspaceContextFromDirectoryItem(membership) };
    };

    const authorizeProjectRequest = createAuthorizeProjectRequest({
      db,
      getWorkspaceProject: (_db, workspaceId, projectId) =>
        getWorkspaceProject(db, workspaceId, projectId),
      getWorkspaceProjectByProjectId: (_db, projectId) =>
        getWorkspaceProjectByProjectId(db, projectId),
      sendApiError,
    });

    return {
      db,
      // `GET /api/projects` folds live run status into each row; an empty run
      // set is the honest "nothing is running" answer for this fixture.
      design: { runs: { list: () => [], isTerminal: () => false } },
      http: { createSseResponse: noop, sendApiError },
      paths: {
        DESIGN_SYSTEMS_DIR: '',
        PROJECTS_DIR: projectsRoot,
        RUNTIME_DATA_DIR: tempDir,
        RUNTIME_DATA_DIR_CANONICAL: tempDir,
        SKILLS_DIR: '',
        BRANDS_DIR: path.join(tempDir, 'brands'),
        USER_DESIGN_SYSTEMS_DIR: path.join(tempDir, 'user-design-systems'),
      },
      projectStore: {
        insertProject: (row: Record<string, unknown>) => insertProject(db, row),
        validateLinkedDirs: () => ({ dirs: [] }),
        getProject: (_db: unknown, id: string) => getProject(db, id),
        updateProject: noop,
        dbDeleteProject: noop,
        removeProjectDir: noop,
        stageProjectDirsForDelete: vi.fn(async () => ({
          rollback: vi.fn(async () => {}),
          commit: vi.fn(async () => {}),
        })),
        deleteWorkspaceProject: noop,
        countWorkspaceProjectRefs: vi.fn(() => 1),
        ensureWorkspaceProject: (_db: unknown, input: Record<string, unknown>) =>
          ensureWorkspaceProject(db, input),
        getWorkspaceProject: (_db: unknown, workspaceId: string, projectId: string) =>
          getWorkspaceProject(db, workspaceId, projectId),
        getWorkspaceProjectByProjectId: (_db: unknown, projectId: string) =>
          getWorkspaceProjectByProjectId(db, projectId),
        listWorkspaceProjectBindings: () => listWorkspaceProjectBindings(db),
        listWorkspaceProjects: (_db: unknown, workspaceId: string) =>
          listWorkspaceProjects(db, workspaceId),
        updateWorkspaceProject: (
          _db: unknown,
          workspaceId: string,
          projectId: string,
          patch: Record<string, unknown>,
        ) => updateWorkspaceProject(db, workspaceId, projectId, patch),
        rebindWorkspaceProject: (
          _db: unknown,
          projectId: string,
          patch: Record<string, unknown>,
        ) => rebindWorkspaceProject(db, projectId, patch),
      },
      projectFiles: {
        writeProjectFile: noop,
        readProjectFile: noop,
        ensureProject: noop,
        listFiles: () => [],
        listTabs: () => [],
        setTabs: noop,
        resolveProjectDir: () => '',
      },
      conversations: { insertConversation: noop },
      templates: {
        getTemplate: noop,
        listTemplates: () => [],
        deleteTemplate: noop,
        insertTemplate: noop,
        findTemplateByNameAndProject: noop,
        updateTemplate: noop,
      },
      status: {
        listLatestProjectRunStatuses: () => new Map(),
        listProjectsAwaitingInput: () => new Set(),
        normalizeProjectDisplayStatus: (status: string) => status,
        composeProjectDisplayStatus: (status: unknown) => status,
        listProjects: () => listProjects(db),
        // The REAL join, not a stub: the unscoped catalog must prove it hides
        // bound projects by querying, not by being told the answer.
        listUnboundProjects: () => listUnboundProjects(db),
      },
      events: { subscribeFileEvents: noop, activeProjectEventSinks: new Map() },
      ids: { randomId: () => `id-${Math.random().toString(36).slice(2)}` },
      telemetry: { reportFinalizedMessage: noop },
      appConfig: { readAppConfig: vi.fn(async () => ({})), writeAppConfig: noop },
      agents: {},
      validation: {
        validateProjectDesignSystemId: async () => ({ ok: true, id: null }),
        validateProjectSkillId: async () => ({ ok: true, id: null }),
      },
      collabSync: {
        requestTeamShare: noop,
        requestTeamUnshare: noop,
        invalidateTeamProjectCatalog: noop,
      },
      authorizeProjectRequest,
      // A directory-backed verifier is what production uses under
      // `OD_WORKSPACE_CONTEXT_SOURCE=vela`; without it the same route falls
      // back to the local data-plane gate.
      ...(options.directoryBackedAuthority
        ? { verifyWorkspaceReadAuthority: verify, verifyWorkspaceRequestAuthority: verify }
        : {}),
      // Route fixtures receive `unknown`-typed values; this cast is the
      // established seam every sibling suite uses for the registrar's deps.
    } as unknown as Parameters<typeof registerProjectRoutes>[1];
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 1. The mechanism behind `activeWorkspaceId: null`.
  // ───────────────────────────────────────────────────────────────────────────
  it('drops the saved selection because the directory stopped listing it, not because rotation was detected', async () => {
    seedReporterBeforeState();
    const selection = createActiveWorkspaceSelectionStore(tempDir);
    // The client had deliberately selected the OLD workspace before sign-out.
    await selection.set(OLD_WORKSPACE_ID);
    expect(selection.get()).toBe(OLD_WORKSPACE_ID);

    const app = express();
    app.use(express.json());
    registerCollabContextRoutes(app, {
      workspaceContext: createDevWorkspaceContextProvider(),
      activeWorkspace: selection,
      fetchWorkspaceDirectory: async () => ({ ok: true as const, items: ROTATED_DIRECTORY }),
    });
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      // No workspace headers: exactly the reporter's post-re-login call.
      const response = await fetch(`http://127.0.0.1:${port}/api/workspace/directory`);
      expect(response.status).toBe(200);
      const body = (await response.json()) as {
        items: WorkspaceDirectoryItem[];
        activeWorkspaceId: string | null;
      };

      expect(body.activeWorkspaceId).toBeNull();
      expect(body.items.map((item) => item.workspaceId)).toEqual([NEW_WORKSPACE_ID]);
      // The saved pointer is GONE from disk, not merely absent from the body.
      expect(selection.get()).toBeNull();
      await expect(
        readFile(path.join(tempDir, 'workspace-selection.json'), 'utf8'),
      ).rejects.toMatchObject({ code: 'ENOENT' });

      // The bindings are untouched: the directory route owns only the
      // selection and never reads `workspace_projects`.
      expect(listWorkspaceProjectBindings(db).size).toBe(PROJECT_COUNT);
      for (const workspaceId of listWorkspaceProjectBindings(db).values()) {
        expect(workspaceId).toBe(OLD_WORKSPACE_ID);
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. The reporter's AFTER symptom, reproduced end to end.
  // ───────────────────────────────────────────────────────────────────────────
  it('answers the new personal workspace with an empty list while all 8 projects stay bound to the old id', async () => {
    const ids = seedReporterBeforeState();
    const app = express();
    app.use(express.json());
    registerProjectRoutes(app, buildProjectRoutesDeps({ directory: ROTATED_DIRECTORY }));
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      const response = await fetch(
        `http://127.0.0.1:${port}/api/workspaces/${NEW_WORKSPACE_ID}/projects`,
        { headers: personalHeaders(NEW_WORKSPACE_ID, NEW_MEMBER_ID) },
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ projects: [] });

      // The unscoped catalog cannot compensate: it serves only projects with NO
      // binding row, and these eight all have one.
      const unscoped = await fetch(`http://127.0.0.1:${port}/api/projects`);
      expect(unscoped.status).toBe(200);
      expect(((await unscoped.json()) as { projects: unknown[] }).projects).toEqual([]);

      // Nothing was lost — the bytes and the bindings are all still there.
      expect(listProjects(db)).toHaveLength(PROJECT_COUNT);
      for (const projectId of ids) {
        expect(getWorkspaceProjectByProjectId(db, projectId)).toMatchObject({
          workspaceId: OLD_WORKSPACE_ID,
          visibility: 'personal',
          createdByWorkspaceMemberId: OLD_MEMBER_ID,
        });
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. The old id is unreachable: no authority will name it.
  // ───────────────────────────────────────────────────────────────────────────
  it('refuses a list read scoped to the rotated-away workspace, because the directory no longer proves membership', async () => {
    seedReporterBeforeState();
    const app = express();
    app.use(express.json());
    registerProjectRoutes(
      app,
      buildProjectRoutesDeps({ directory: ROTATED_DIRECTORY, directoryBackedAuthority: true }),
    );
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      const response = await fetch(
        `http://127.0.0.1:${port}/api/workspaces/${OLD_WORKSPACE_ID}/projects`,
        { headers: personalHeaders(OLD_WORKSPACE_ID, OLD_MEMBER_ID) },
      );
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({
        error: { code: 'WORKSPACE_ACCESS_DENIED' },
      });
      // The daemon has no other way to ask about the id: every workspace-named
      // transport resolves through the directory first.
      expect(listWorkspaceProjectBindings(db).size).toBe(PROJECT_COUNT);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. WHY a rebind cannot be proven safe — the row carries no account key.
  // ───────────────────────────────────────────────────────────────────────────
  it("cannot distinguish this account's orphaned bindings from another member's bindings already in the table", async () => {
    // 8 rows from the account that rotated away…
    const mine = seedReporterBeforeState();
    // …and one row a DIFFERENT member wrote into the same local database (the
    // same data root used by two accounts, which the project list already
    // treats as a real case — see `workspaceProjectCreatedByCurrentMember`).
    insertProject(db, {
      id: 'foreign-project',
      name: 'Another member project',
      skillId: null,
      designSystemId: null,
      pendingPrompt: null,
      metadata: null,
      customInstructions: null,
      createdAt: 1_700_000_000_999,
      updatedAt: 1_700_000_000_999,
    });
    ensureWorkspaceProject(db, {
      projectId: 'foreign-project',
      workspaceId: OLD_WORKSPACE_ID,
      visibility: 'personal',
      resourceState: 'active',
      createdByWorkspaceMemberId: 'someone-else-member',
      updatedByWorkspaceMemberId: 'someone-else-member',
      syncState: 'local_only',
      resourceHubResourceId: null,
      cloudTombstonedAt: null,
      createdAt: 1_700_000_000_999,
      updatedAt: 1_700_000_000_999,
    });

    // The only fact available to any repair is "bound to an id the directory
    // does not list". Both rows satisfy it identically.
    const orphaned = projectListRows(db, OLD_WORKSPACE_ID)
      .filter((row) => row.workspaceVisibility === 'personal');
    expect(orphaned.map((row) => row.id).sort()).toEqual(
      [...mine, 'foreign-project'].sort(),
    );

    // The rebind the issue suggests — "treat a binding whose workspace is not in
    // the directory as locally owned and re-point it" — is exactly the guess
    // that hands `foreign-project` to the new account. This asserts that
    // outcome, so the hazard is executable rather than argued.
    for (const row of orphaned) {
      rebindWorkspaceProject(db, row.id, {
        workspaceId: NEW_WORKSPACE_ID,
        visibility: 'personal',
        createdByWorkspaceMemberId: NEW_MEMBER_ID,
        updatedByWorkspaceMemberId: NEW_MEMBER_ID,
      });
    }

    const app = express();
    app.use(express.json());
    registerProjectRoutes(app, buildProjectRoutesDeps({ directory: ROTATED_DIRECTORY }));
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      const response = await fetch(
        `http://127.0.0.1:${port}/api/workspaces/${NEW_WORKSPACE_ID}/projects`,
        { headers: personalHeaders(NEW_WORKSPACE_ID, NEW_MEMBER_ID) },
      );
      expect(response.status).toBe(200);
      const listed = ((await response.json()) as { projects: Array<{ id: string }> }).projects;
      // The foreign project is now listed to an account that never created it.
      expect(listed.map((project) => project.id)).toContain('foreign-project');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 6. The reconciler this lane owns is structurally blind to the scenario.
  // ───────────────────────────────────────────────────────────────────────────
  it('never touches a personal binding, because its planner only reasons about rows bound to the current team workspace', async () => {
    seedReporterBeforeState();

    // Drive the REAL production reconciler entry point with the identity the
    // daemon would have after re-login: the NEW personal workspace, with a
    // catalog that (correctly) lists nothing, because nothing is shared.
    const applied: string[] = [];
    const result = await reconcileWorkspaceProjectsWithRemote({
      getWorkspaceIdentity: async () => ({
        workspaceId: NEW_WORKSPACE_ID,
        workspaceMemberId: NEW_MEMBER_ID,
      }),
      listRemoteTeamProjects: async () => [],
      hasLocalProject: (projectId) => getProject(db, projectId) != null,
      // Production's own wiring (server.ts `workspaceProjectsReconcilerDeps`)
      // filters to `workspaceVisibility === 'team'`, so the eight orphaned
      // personal rows are not even handed to the planner.
      listLocalTeamRows: (workspaceId) =>
        projectListRows(db, workspaceId)
          .filter((row) => row.workspaceVisibility === 'team')
          .map((row): LocalTeamProjectBinding => ({
            projectId: row.id,
            workspaceId: row.workspaceId,
            visibility: 'personal',
            createdByWorkspaceMemberId: row.createdByWorkspaceMemberId,
            resourceHubResourceId: null,
          })),
      getLocalBinding: () => null,
      applyBind: (projectId) => { applied.push(`bind:${projectId}`); },
      applyDemote: (workspaceId, projectId) => { applied.push(`demote:${workspaceId}/${projectId}`); },
      applyRevoke: (workspaceId, projectId) => { applied.push(`revoke:${workspaceId}/${projectId}`); },
    });

    // No action of any kind: a personal binding whose workspace_id no longer
    // matches is not a row this module has an opinion about, in either
    // direction. Nothing is repaired and — importantly — nothing is destroyed.
    expect(result).toEqual({ bound: 0, demoted: 0, revoked: 0 });
    expect(applied).toEqual([]);
    for (const projectId of listWorkspaceProjectBindings(db).keys()) {
      expect(getWorkspaceProjectByProjectId(db, projectId)).toMatchObject({
        workspaceId: OLD_WORKSPACE_ID,
        createdByWorkspaceMemberId: OLD_MEMBER_ID,
      });
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 7. Control: the same route DOES list projects once a binding is re-pointed,
  //    so case 2's empty list is a real symptom and not a broken fixture.
  // ───────────────────────────────────────────────────────────────────────────
  it('lists the projects again once a binding names the current workspace, proving the empty list is the orphaning and not the fixture', async () => {
    const ids = seedReporterBeforeState();
    const app = express();
    app.use(express.json());
    registerProjectRoutes(app, buildProjectRoutesDeps({ directory: ROTATED_DIRECTORY }));
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      const before = await fetch(
        `http://127.0.0.1:${port}/api/workspaces/${NEW_WORKSPACE_ID}/projects`,
        { headers: personalHeaders(NEW_WORKSPACE_ID, NEW_MEMBER_ID) },
      );
      expect(await before.json()).toEqual({ projects: [] });

      // The manual SQLite surgery the reporter performed, reproduced with the
      // daemon's own primitive. This is the behavior a fix would have to
      // produce — and the reason it cannot be automated without an account key.
      for (const projectId of ids) {
        rebindWorkspaceProject(db, projectId, {
          workspaceId: NEW_WORKSPACE_ID,
          createdByWorkspaceMemberId: NEW_MEMBER_ID,
          updatedByWorkspaceMemberId: NEW_MEMBER_ID,
        });
      }

      const after = await fetch(
        `http://127.0.0.1:${port}/api/workspaces/${NEW_WORKSPACE_ID}/projects`,
        { headers: personalHeaders(NEW_WORKSPACE_ID, NEW_MEMBER_ID) },
      );
      expect(after.status).toBe(200);
      const listed = ((await after.json()) as { projects: Array<{ id: string }> }).projects;
      expect(listed.map((project) => project.id).sort()).toEqual([...ids].sort());
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. The existing repair path cannot tell them apart either.
  // ───────────────────────────────────────────────────────────────────────────
  it('leaves the existing single-home collapse with no basis to separate the rotated account from another member', () => {
    const rows: WorkspaceProjectHomeRow[] = [
      // This account's row, before rotation.
      {
        projectId: 'p-mine',
        workspaceId: OLD_WORKSPACE_ID,
        visibility: 'personal',
        createdByWorkspaceMemberId: OLD_MEMBER_ID,
        createdAt: 100,
      },
      // Another member's row, same table, same workspace, same shape.
      {
        projectId: 'p-theirs',
        workspaceId: OLD_WORKSPACE_ID,
        visibility: 'personal',
        createdByWorkspaceMemberId: 'someone-else-member',
        createdAt: 100,
      },
    ];

    // The collapse is keyed on project id and judges evidence per row; it has
    // no account dimension, so it has nothing to say about either of these.
    expect(collapseWorkspaceProjectHomes(rows)).toEqual([]);
    // Neither row is a "back-filled guess" either — both record an act, which
    // is what makes them undeletable.
    expect(rows.every((row) => row.createdByWorkspaceMemberId != null)).toBe(true);
  });
});

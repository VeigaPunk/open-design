// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { DesignsTab } from '../../src/components/DesignsTab';
import { I18nProvider } from '../../src/i18n';
import { requestSurfaceCollection } from '../../src/surface-catalog';
import type { Project, SkillSummary } from '../../src/types';

const workspaceContext = vi.hoisted(() => ({
  workspaceId: 'ws-personal',
  workspaceType: 'personal',
  workspaceMemberId: 'wm-1',
  role: 'owner',
  memberStatus: 'active',
  lifecycleState: 'active',
  permissions: {},
}));

vi.mock('../../src/collab/useWorkspaceContext', () => ({
  useWorkspaceContext: () => ({
    context: workspaceContext,
    loading: false,
    failure: null,
    refresh: vi.fn(),
  }),
  useWorkspaceBilling: () => null,
}));

vi.mock('../../src/providers/registry', () => ({
  deleteLiveArtifact: vi.fn(),
  fetchLiveArtifacts: vi.fn(async () => []),
  fetchProjectFiles: vi.fn(async () => []),
  liveArtifactPreviewUrl: (projectId: string, artifactId: string) =>
    `/api/projects/${projectId}/live-artifacts/${artifactId}/preview`,
  projectFileUrl: (projectId: string, fileName: string) =>
    `/api/projects/${projectId}/files/${fileName}`,
}));

const htmlAnythingSkill: SkillSummary = {
  id: 'html-anything-deck',
  name: 'HTML Anything deck',
  description: 'Deck from the HTML Anything collection',
  mode: 'deck',
  surface: 'web',
  scenario: 'design',
  previewType: 'html',
  designSystemRequired: true,
  defaultFor: [],
  triggers: [],
  upstream: 'https://github.com/nexu-io/html-anything',
  hasBody: true,
  examplePrompt: '',
  aggregatesExamples: false,
};

const plainVideoSkill: SkillSummary = {
  ...htmlAnythingSkill,
  id: 'plain-video',
  name: 'Plain video',
  mode: 'video',
  scenario: 'marketing',
  upstream: null,
};

const plainPrototypeSkill: SkillSummary = {
  ...htmlAnythingSkill,
  id: 'plain-prototype',
  name: 'Plain prototype',
  mode: 'prototype',
  scenario: 'product',
  upstream: null,
};

const htmlAnythingDeck: Project = {
  id: 'project-html-anything',
  name: 'HTML Anything deck project',
  skillId: 'html-anything-deck',
  designSystemId: null,
  createdAt: 1,
  updatedAt: 4,
  status: { value: 'not_started' },
  metadata: { kind: 'deck' },
};

const htmlVideoProject: Project = {
  id: 'project-html-video',
  name: 'HTML video project',
  skillId: 'plain-video',
  designSystemId: null,
  createdAt: 2,
  updatedAt: 3,
  status: { value: 'not_started' },
  metadata: { kind: 'video', videoModel: 'hyperframes-html' },
};

const hyperframesProject: Project = {
  id: 'project-hyperframes',
  name: 'HyperFrames project',
  skillId: 'plain-video',
  designSystemId: null,
  createdAt: 3,
  updatedAt: 2,
  status: { value: 'not_started' },
  metadata: { kind: 'video', intent: 'hyperframes', videoModel: 'hyperframes-html' },
};

const plainPrototype: Project = {
  id: 'project-plain',
  name: 'Plain prototype project',
  skillId: 'plain-prototype',
  designSystemId: null,
  createdAt: 4,
  updatedAt: 1,
  status: { value: 'not_started' },
  metadata: { kind: 'prototype' },
};

const skills = [htmlAnythingSkill, plainVideoSkill, plainPrototypeSkill];
const projects = [htmlAnythingDeck, htmlVideoProject, hyperframesProject, plainPrototype];

function renderDesigns(locale?: 'de') {
  const tab = (
    <DesignsTab
      projects={projects}
      skills={skills}
      designSystems={[]}
      onOpen={vi.fn()}
      onOpenLiveArtifact={vi.fn()}
      onDelete={vi.fn()}
      onRename={vi.fn()}
      isActive={false}
    />
  );
  return render(locale ? <I18nProvider initial={locale}>{tab}</I18nProvider> : tab);
}

beforeAll(() => {
  if (window.localStorage) return;
  const store = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      clear: () => store.clear(),
      getItem: (key: string) => store.get(key) ?? null,
      removeItem: (key: string) => store.delete(key),
      setItem: (key: string, value: string) => store.set(key, value),
    },
  });
});

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('DesignsTab discovery collections', () => {
  it('filters project cards by the HTML Anything upstream metadata', async () => {
    renderDesigns();

    const collection = screen.getByTestId('designs-collection-html-anything');
    expect(collection.textContent).toContain('HTML Anything');
    expect(collection.textContent).toContain('1');

    fireEvent.click(collection);

    expect(screen.getByText('HTML Anything deck project')).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByText('Plain prototype project')).toBeNull();
    });
    expect(screen.queryByText('HTML video project')).toBeNull();
  });

  it('lands on the collection when a surface deep link parks it', () => {
    requestSurfaceCollection('html-anything');

    renderDesigns();

    expect(
      screen.getByTestId('designs-collection-html-anything').getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getByText('HTML Anything deck project')).toBeTruthy();
    expect(screen.queryByText('Plain prototype project')).toBeNull();
  });

  it('labels HyperFrames and HTML video apart from generic media', () => {
    renderDesigns();

    const htmlVideoCard = screen.getByText('HTML video project').closest('.design-card') as HTMLElement;
    expect(within(htmlVideoCard).getByText('HTML video')).toBeTruthy();
    expect(within(htmlVideoCard).queryByText('Media')).toBeNull();

    const hyperframesCard = screen.getByText('HyperFrames project').closest('.design-card') as HTMLElement;
    expect(within(hyperframesCard).getByText('HyperFrames')).toBeTruthy();
    expect(within(hyperframesCard).queryByText('Media')).toBeNull();
  });

  it('localizes the collection group name', () => {
    renderDesigns('de');

    const group = screen.getByRole('group', { name: 'Sammlungen' });
    expect(within(group).getByTestId('designs-collection-html-anything').textContent).toContain(
      'HTML Anything',
    );
    expect(screen.queryByRole('group', { name: 'Collections' })).toBeNull();
  });
});

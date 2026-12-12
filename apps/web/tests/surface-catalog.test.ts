import { describe, expect, it } from 'vitest';

import { buildPath, parseRoute } from '../src/router';
import {
  isHtmlAnythingUpstream,
  matchesSurfaceCollectionUpstream,
  parseSurfaceStartRequest,
  resolveSurfaceStart,
  surfaceDescriptor,
  surfaceStartAction,
  SURFACE_DESCRIPTOR_BY_ID,
  SURFACE_IDS,
  type SurfaceId,
  type SurfaceStartIntent,
} from '../src/surface-catalog';

const REQUIRED_SURFACES: SurfaceId[] = [
  'prototype',
  'dashboard',
  'slides',
  'image',
  'wireframe',
  'html-anything',
  'html-video',
  'design-to-code',
  'figma-to-code',
  'screenshot-to-code',
  'html-to-ppt',
];

function startRoute(path: string) {
  const route = parseRoute(path);
  if (route.kind !== 'home') throw new Error(`expected home route for ${path}`);
  return route.start ?? null;
}

function resolve(path: string) {
  const start = startRoute(path);
  if (!start) throw new Error(`expected a /start intent for ${path}`);
  const resolved = resolveSurfaceStart(start);
  if (!resolved) throw new Error(`expected a resolved surface for ${path}`);
  return resolved;
}

describe('surface descriptors', () => {
  it('covers every prioritized destination with a descriptor and no duplicate ids', () => {
    expect([...SURFACE_IDS].sort()).toEqual([...REQUIRED_SURFACES].sort());
    expect(new Set(SURFACE_IDS).size).toBe(SURFACE_IDS.length);
    for (const id of REQUIRED_SURFACES) {
      expect(surfaceDescriptor(id)?.id, id).toBe(id);
    }
    expect(surfaceDescriptor('not-a-surface')).toBeNull();
    expect(surfaceDescriptor(null)).toBeNull();
  });

  it('never introduces a new ProjectKind or a media surface of its own', () => {
    // Every descriptor routes into an existing chip, an existing Prototype
    // scene, or an upstream-derived collection. There is deliberately no
    // `kind` field to drift from `ProjectKind`.
    for (const descriptor of Object.values(SURFACE_DESCRIPTOR_BY_ID)) {
      expect(descriptor, descriptor.id).not.toHaveProperty('projectKind');
      expect(
        descriptor.chipId
        ?? descriptor.sceneSlug
        ?? descriptor.collectionId,
        descriptor.id,
      ).not.toBeNull();
    }
  });
});

describe('/start/:surface parsing and round-tripping', () => {
  it('parses the base surface without inventing query values', () => {
    expect(parseRoute('/start/prototype')).toEqual({
      kind: 'home',
      view: 'home',
      start: { surface: 'prototype', fidelity: null, templateId: null, intent: null },
    });
  });

  it('parses fidelity, template and the live-dashboard intent', () => {
    expect(startRoute('/start/dashboard?fidelity=wireframe&template=github-dashboard&intent=live'))
      .toEqual({
        surface: 'dashboard',
        fidelity: 'wireframe',
        templateId: 'github-dashboard',
        intent: 'live',
      });
  });

  it('accepts the query via the explicit search argument too', () => {
    expect(parseSurfaceStartRequest('prototype', '?fidelity=wireframe')).toEqual({
      surface: 'prototype',
      fidelity: 'wireframe',
      templateId: null,
      intent: null,
    });
  });

  it('round-trips every supported start route through buildPath', () => {
    const routes: SurfaceStartIntent[] = [
      { surface: 'prototype', fidelity: null, templateId: null, intent: null },
      { surface: 'slides', fidelity: null, templateId: 'html-ppt', intent: null },
      { surface: 'wireframe', fidelity: 'wireframe', templateId: null, intent: null },
      { surface: 'dashboard', fidelity: null, templateId: null, intent: 'live' },
      { surface: 'html-anything', fidelity: null, templateId: null, intent: null },
    ];
    for (const start of routes) {
      const built = buildPath({ kind: 'home', view: 'home', start });
      expect(parseRoute(built), built).toEqual({ kind: 'home', view: 'home', start });
    }
  });

  it('falls back to plain Home for unknown surfaces', () => {
    expect(parseRoute('/start/not-a-surface')).toEqual({ kind: 'home', view: 'home' });
    expect(parseRoute('/start')).toEqual({ kind: 'home', view: 'home' });
    expect(parseRoute('/start/not-a-surface?fidelity=wireframe'))
      .toEqual({ kind: 'home', view: 'home' });
  });
});

describe('surface resolution onto existing local entries', () => {
  it('maps static and data-backed dashboards to their two real paths', () => {
    const staticDashboard = resolve('/start/dashboard');
    expect(staticDashboard.homeChipId).toBe('business-dashboards');
    expect(staticDashboard.sceneSlug).toBe('business-dashboards');
    expect(staticDashboard.collectionId).toBeNull();

    const liveDashboard = resolve('/start/dashboard?intent=live');
    expect(liveDashboard.homeChipId).toBe('live-artifact');
    expect(liveDashboard.sceneSlug).toBeNull();
    expect(liveDashboard.fidelity).toBeNull();
  });

  it('turns a fidelity override into the existing Prototype scene, in both directions', () => {
    const prototypeWireframe = resolve('/start/prototype?fidelity=wireframe');
    expect(prototypeWireframe.homeChipId).toBe('wireframe');
    expect(prototypeWireframe.sceneSlug).toBe('wireframe');
    expect(prototypeWireframe.fidelity).toBe('wireframe');

    const wireframeHighFidelity = resolve('/start/wireframe?fidelity=high-fidelity');
    expect(wireframeHighFidelity.homeChipId).toBe('prototype');
    expect(wireframeHighFidelity.sceneSlug).toBeNull();
    expect(wireframeHighFidelity.fidelity).toBe('high-fidelity');
  });

  it('keeps media and deck surfaces on their own chips and ignores fidelity there', () => {
    expect(resolve('/start/slides').homeChipId).toBe('deck');
    expect(resolve('/start/image?fidelity=wireframe').homeChipId).toBe('image');
    expect(resolve('/start/html-video').homeChipId).toBe('hyperframes');
    expect(resolve('/start/figma-to-code').homeChipId).toBe('figma');
    expect(resolve('/start/html-to-ppt').homeChipId).toBe('deck');
    expect(resolve('/start/design-to-code').homeChipId).toBe('prototype');
    expect(resolve('/start/design-to-code').seedPrompt).toContain('implementation-ready code');
    expect(resolve('/start/screenshot-to-code').seedPrompt).toContain('screenshot');
  });

  it('turns the HTML Anything surface into a collection action, not a kind', () => {
    const resolved = resolve('/start/html-anything');
    expect(resolved.homeChipId).toBeNull();
    expect(resolved.collectionId).toBe('html-anything');
    expect(surfaceStartAction(resolved)).toEqual({
      kind: 'collection',
      view: 'projects',
      collectionId: 'html-anything',
      surface: 'html-anything',
    });
  });

  it('returns a chip action with the descriptor seed prompt for chip surfaces', () => {
    const resolved = resolve('/start/screenshot-to-code?template=saas-landing');
    expect(surfaceStartAction(resolved)).toMatchObject({
      kind: 'chip',
      view: 'home',
      chipId: 'prototype',
      surface: 'screenshot-to-code',
      templateId: 'saas-landing',
    });
  });

  it('returns a safe Home action for an unresolved surface', () => {
    expect(surfaceStartAction(null)).toEqual({ kind: 'home', view: 'home', surface: null });
  });
});

describe('HTML Anything collection is derived from upstream metadata only', () => {
  it('matches exactly the nexu-io/html-anything upstream', () => {
    expect(isHtmlAnythingUpstream('https://github.com/nexu-io/html-anything')).toBe(true);
    expect(isHtmlAnythingUpstream('http://www.github.com/nexu-io/html-anything/')).toBe(true);
    expect(isHtmlAnythingUpstream('https://github.com/nexu-io/html-anything.git')).toBe(true);
    expect(isHtmlAnythingUpstream('https://github.com/nexu-io/html-video')).toBe(false);
    expect(isHtmlAnythingUpstream('https://github.com/other/html-anything')).toBe(false);
    expect(isHtmlAnythingUpstream(null)).toBe(false);
    expect(matchesSurfaceCollectionUpstream(
      'https://github.com/nexu-io/html-anything',
      'html-anything',
    )).toBe(true);
  });
});

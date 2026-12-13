// Read-only map from product surfaces to the LOCAL creation/discovery
// entries that already exist in the web app.
//
// Why this file exists: the marketing site links `/solutions/*` and
// `/html-*` pages at distinct product surfaces, but the app itself does not
// have one `ProjectKind` per page. A surface is a *destination*, not an
// artifact kind:
//
//   - `chipId`      names an existing Home create chip (or a prototype-scene
//                   alias that `home-hero/sub-chips.ts` folds onto its parent
//                   chip, see `legacyPrototypeSceneForChipId`).
//   - `collectionId` names an existing discovery filter derived from real
//     catalogue metadata (today: the `od.upstream` of bundled templates).
//   - `defaultFidelity` is the optional refinement a deep link may carry; it
//     never introduces a new ProjectKind.
//
// Unknown surfaces resolve to `null`; the router falls back to Home so a
// stale marketing link can never strand the user on a broken route.

import type { Dict } from './i18n/types';

export type SurfaceId =
  | 'prototype'
  | 'dashboard'
  | 'slides'
  | 'image'
  | 'wireframe'
  | 'html-anything'
  | 'html-video'
  | 'design-to-code'
  | 'figma-to-code'
  | 'screenshot-to-code'
  | 'html-to-ppt';

export type SurfaceFidelity = 'wireframe' | 'high-fidelity';

/** Query refinements a `/start/:surface` link may carry. */
export type SurfaceStartIntent = {
  surface: SurfaceId;
  fidelity: SurfaceFidelity | null;
  templateId: string | null;
  /**
   * Optional alternate entry for a surface with two real local paths. Today
   * only Dashboard uses it: the default is the static Prototype scene, while
   * `intent=live` opens the data-backed `live-artifact` chip instead. They
   * remain distinct project metadata (static prototype vs live-artifact
   * intent), never one merged ProjectKind.
   */
  intent: 'live' | null;
};

export type SurfaceCollectionId = 'html-anything';

export interface SurfaceDescriptor {
  id: SurfaceId;
  /** Product-facing name; used by tests and future discoverability copy. */
  label: string;
  /** Existing Home create chip this surface starts from. */
  chipId: string | null;
  /** Existing Prototype second-level scene, when the surface is one. */
  sceneSlug: string | null;
  /** Existing discovery collection, when the surface is a catalogue slice. */
  collectionId: SurfaceCollectionId | null;
  /** Fidelity the surface implies unless the deep link overrides it. */
  defaultFidelity: SurfaceFidelity | null;
  /** A second real local path for the same surface (see `SurfaceStartIntent.intent`). */
  alternateChipId: string | null;
  /**
   * Prompt seeded into the Home composer when the chip alone cannot name the
   * job (design-to-code, screenshot-to-code, html-to-ppt). It never creates
   * anything on its own and the user can edit it.
   */
  seedPrompt: string | null;
}

// The prioritized product destinations. Keep this list explicit so adding a
// marketing page is a deliberate product edit, not a side effect of a
// template landing in the catalogue.
export const SURFACE_IDS: readonly SurfaceId[] = [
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

export const SURFACE_DESCRIPTOR_BY_ID: Readonly<Record<SurfaceId, SurfaceDescriptor>> = {
  prototype: {
    id: 'prototype',
    label: 'Prototype',
    chipId: 'prototype',
    sceneSlug: null,
    collectionId: null,
    defaultFidelity: 'high-fidelity',
    alternateChipId: null,
    seedPrompt: null,
  },
  dashboard: {
    id: 'dashboard',
    label: 'Dashboard',
    // Static KPI / analytics dashboard = the existing Prototype scene
    // (`design-templates/dashboard`, github-dashboard, …). The scene alias is
    // what the one-shot Home chip intent carries; sub-chips folds it back onto
    // Prototype. Data-backed dashboards live behind `intent=live` below.
    chipId: 'prototype',
    sceneSlug: 'business-dashboards',
    collectionId: null,
    defaultFidelity: 'high-fidelity',
    alternateChipId: 'live-artifact',
    seedPrompt: null,
  },
  slides: {
    id: 'slides',
    label: 'Slides',
    chipId: 'deck',
    sceneSlug: null,
    collectionId: null,
    defaultFidelity: null,
    alternateChipId: null,
    seedPrompt: null,
  },
  image: {
    id: 'image',
    label: 'Image',
    chipId: 'image',
    sceneSlug: null,
    collectionId: null,
    defaultFidelity: null,
    alternateChipId: null,
    seedPrompt: null,
  },
  wireframe: {
    id: 'wireframe',
    label: 'Wireframe',
    // `wireframe` is the existing retired-chip alias for the Prototype scene;
    // HomeView folds it onto `prototype` + the lo-fi scene metadata.
    chipId: 'wireframe',
    sceneSlug: 'wireframe',
    collectionId: null,
    defaultFidelity: 'wireframe',
    alternateChipId: null,
    seedPrompt: null,
  },
  'html-anything': {
    id: 'html-anything',
    label: 'HTML Anything',
    chipId: null,
    sceneSlug: null,
    collectionId: 'html-anything',
    defaultFidelity: null,
    alternateChipId: null,
    seedPrompt: null,
  },
  'html-video': {
    id: 'html-video',
    label: 'HTML Video',
    // HTML→MP4 compositions are the existing HyperFrames create chip; they
    // stay `kind: video` with `videoModel: hyperframes-html`, not a new kind.
    chipId: 'hyperframes',
    sceneSlug: null,
    collectionId: null,
    defaultFidelity: null,
    alternateChipId: null,
    seedPrompt: null,
  },
  'design-to-code': {
    id: 'design-to-code',
    label: 'Design to code',
    // The implementation handoff rides on the Prototype workspace (the agent
    // composes code from the design); no dedicated chip exists or is needed.
    chipId: 'prototype',
    sceneSlug: null,
    collectionId: null,
    defaultFidelity: 'high-fidelity',
    alternateChipId: null,
    seedPrompt:
      'Turn this design into implementation-ready code: extract tokens/components, produce the real source files, and keep the visual result faithful to the design.',
  },
  'figma-to-code': {
    id: 'figma-to-code',
    label: 'Figma to code',
    // Existing Figma migration chip (apply-figma-migration); URL imports
    // require the Figma connector, offline `.fig` decoding lives in the same
    // product flow.
    chipId: 'figma',
    sceneSlug: null,
    collectionId: null,
    defaultFidelity: null,
    alternateChipId: null,
    seedPrompt: null,
  },
  'screenshot-to-code': {
    id: 'screenshot-to-code',
    label: 'Screenshot to code',
    // Attachments are staged in the Home composer; the prototype chip carries
    // the web output without inventing an OCR backend or a new kind.
    chipId: 'prototype',
    sceneSlug: null,
    collectionId: null,
    defaultFidelity: 'high-fidelity',
    alternateChipId: null,
    seedPrompt:
      'Recreate the attached screenshot as a working, editable web prototype. Match layout, spacing, type and color, and use real content where the screenshot implies it.',
  },
  'html-to-ppt': {
    id: 'html-to-ppt',
    label: 'HTML to PPT',
    // Decks already export to editable/screenshot PPTX through the existing
    // deck pipeline; the deep link only starts the deck.
    chipId: 'deck',
    sceneSlug: null,
    collectionId: null,
    defaultFidelity: null,
    alternateChipId: null,
    seedPrompt:
      'Build a slide deck whose layout survives an editable PPTX export: real titled shapes, readable text hierarchy, and no layout that depends on browser-only effects.',
  },
};

export function surfaceDescriptor(id: string | null | undefined): SurfaceDescriptor | null {
  if (!id) return null;
  return Object.prototype.hasOwnProperty.call(SURFACE_DESCRIPTOR_BY_ID, id)
    ? SURFACE_DESCRIPTOR_BY_ID[id as SurfaceId]
    : null;
}

/** The query half of `/start/:surface`, with unknown values degraded to null. */
export function parseSurfaceStartQuery(search: string): Pick<SurfaceStartIntent, 'fidelity' | 'templateId' | 'intent'> {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const fidelity = params.get('fidelity');
  const templateId = params.get('template')?.trim() || null;
  return {
    fidelity: fidelity === 'wireframe' || fidelity === 'high-fidelity' ? fidelity : null,
    templateId,
    intent: params.get('intent') === 'live' ? 'live' : null,
  };
}

/** Parse one `/start/:surface` path segment + query, or null for an unknown surface. */
export function parseSurfaceStartRequest(
  surfaceSegment: string | null | undefined,
  search = '',
): SurfaceStartIntent | null {
  const descriptor = surfaceDescriptor(surfaceSegment);
  if (!descriptor) return null;
  return { surface: descriptor.id, ...parseSurfaceStartQuery(search) };
}

export function buildSurfaceStartSearch(intent: Pick<SurfaceStartIntent, 'fidelity' | 'templateId' | 'intent'>): string {
  const params = new URLSearchParams();
  if (intent.intent) params.set('intent', intent.intent);
  if (intent.fidelity) params.set('fidelity', intent.fidelity);
  if (intent.templateId) params.set('template', intent.templateId);
  return params.toString();
}

export function buildSurfaceStartPath(intent: SurfaceStartIntent): string {
  const search = buildSurfaceStartSearch(intent);
  return `/start/${encodeURIComponent(intent.surface)}${search ? `?${search}` : ''}`;
}

export interface ResolvedSurfaceStart {
  surface: SurfaceId;
  descriptor: SurfaceDescriptor;
  /**
   * The string the Home chip intent must carry. For a Prototype scene this is
   * the scene slug: HomeView consumes it through the same one-shot intent as a
   * retired chip id and folds it onto `prototype` + the scene refinement.
   */
  homeChipId: string | null;
  chipId: string | null;
  sceneSlug: string | null;
  collectionId: SurfaceCollectionId | null;
  fidelity: SurfaceFidelity | null;
  templateId: string | null;
  intent: 'live' | null;
  seedPrompt: string | null;
}

const PROTOTYPE_SCENE_SURFACES: Readonly<Partial<Record<SurfaceId, true>>> = {
  prototype: true,
  dashboard: true,
  wireframe: true,
  'design-to-code': true,
  'screenshot-to-code': true,
};

function surfaceSupportsPrototypeScene(id: SurfaceId): boolean {
  return PROTOTYPE_SCENE_SURFACES[id] === true;
}

/**
 * Resolve a deep link into existing local entries.
 *
 * Fidelity is a Prototype scene refinement, not a new kind:
 *   - `wireframe` selects the existing lo-fi scene for every prototype-backed
 *     surface (dashboard included: a lo-fi dashboard is still a Prototype).
 *   - `high-fidelity` drops a surface's wireframe default and returns to the
 *     plain Prototype scene.
 * Media / deck surfaces ignore the fidelity query because their contract has
 * no such field.
 */
export function resolveSurfaceStart(intent: SurfaceStartIntent): ResolvedSurfaceStart | null {
  const descriptor = surfaceDescriptor(intent.surface);
  if (!descriptor) return null;

  let chipId = descriptor.chipId;
  let sceneSlug = descriptor.sceneSlug;
  let seedPrompt = descriptor.seedPrompt;
  let fidelity = intent.fidelity ?? descriptor.defaultFidelity;

  if (intent.intent === 'live' && descriptor.alternateChipId) {
    chipId = descriptor.alternateChipId;
    sceneSlug = null;
    // live-artifact is locked to high fidelity by its own create contract.
    fidelity = null;
    seedPrompt = null;
  } else if (fidelity && surfaceSupportsPrototypeScene(descriptor.id)) {
    if (fidelity === 'wireframe') {
      chipId = 'wireframe';
      sceneSlug = 'wireframe';
    } else if (descriptor.defaultFidelity === 'wireframe') {
      chipId = 'prototype';
      sceneSlug = null;
    }
  }

  return {
    surface: descriptor.id,
    descriptor,
    homeChipId: sceneSlug ?? chipId,
    chipId,
    sceneSlug,
    collectionId: descriptor.collectionId,
    fidelity,
    templateId: intent.templateId,
    intent: intent.intent,
    seedPrompt,
  };
}

export type SurfaceStartAction =
  | {
      kind: 'collection';
      view: 'projects';
      collectionId: SurfaceCollectionId;
      surface: SurfaceId;
    }
  | {
      kind: 'chip';
      view: 'home';
      chipId: string;
      surface: SurfaceId;
      seedPrompt: string | null;
      templateId: string | null;
    }
  | {
      kind: 'home';
      view: 'home';
      surface: SurfaceId | null;
    };

/**
 * The one navigation decision App needs. Kept pure so `/start/:surface`
 * behavior is testable without mounting the whole shell.
 */
export function surfaceStartAction(
  resolved: ResolvedSurfaceStart | null,
): SurfaceStartAction {
  if (!resolved) return { kind: 'home', view: 'home', surface: null };
  if (resolved.collectionId) {
    return {
      kind: 'collection',
      view: 'projects',
      collectionId: resolved.collectionId,
      surface: resolved.surface,
    };
  }
  if (resolved.homeChipId) {
    return {
      kind: 'chip',
      view: 'home',
      chipId: resolved.homeChipId,
      surface: resolved.surface,
      seedPrompt: resolved.seedPrompt,
      templateId: resolved.templateId,
    };
  }
  return { kind: 'home', view: 'home', surface: resolved.surface };
}

// ---------------------------------------------------------------------------
// Discovery collections
// ---------------------------------------------------------------------------

const HTML_ANYTHING_UPSTREAM_REPO = 'nexu-io/html-anything';
const HTML_VIDEO_UPSTREAM_REPO = 'nexu-io/html-video';

export const SURFACE_COLLECTIONS: Readonly<
  Record<SurfaceCollectionId, { id: SurfaceCollectionId; labelKey: keyof Dict }>
> = {
  'html-anything': {
    id: 'html-anything',
    labelKey: 'examples.collectionHtmlAnything',
  },
};

function normalizedUpstreamRepo(upstream: string | null | undefined): string | null {
  const raw = upstream?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'github.com') {
      return url.pathname.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '').toLowerCase();
    }
    return `${host}${url.pathname}`.replace(/\/+$/g, '').toLowerCase();
  } catch {
    return raw
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .replace(/^github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/\/+$/g, '')
      .toLowerCase();
  }
}

/**
 * True only for real `od.upstream` metadata pointing at
 * `github.com/nexu-io/html-anything`. This is the sole aggregation key for the
 * HTML Anything collection: no ProjectKind, route, or hand-maintained id list.
 */
export function isHtmlAnythingUpstream(upstream: string | null | undefined): boolean {
  return normalizedUpstreamRepo(upstream) === HTML_ANYTHING_UPSTREAM_REPO;
}

export function matchesSurfaceCollectionUpstream(
  upstream: string | null | undefined,
  collectionId: SurfaceCollectionId,
): boolean {
  if (collectionId === 'html-anything') return isHtmlAnythingUpstream(upstream);
  return false;
}

/**
 * HTML Video / HyperFrames are video-mode surfaces, but they are not generic
 * media: the seed is an HTML composition rendered to MP4, not a generative
 * video prompt. Gallery cards must say so. Detection is metadata-only — id,
 * scenario, or the html-video upstream — so it never guesses from free copy.
 */
export function isHyperFramesSkill(input: {
  id?: string | null;
  name?: string | null;
  scenario?: string | null;
  surface?: string | null;
  upstream?: string | null;
}): boolean {
  const scenario = (input.scenario ?? '').trim().toLowerCase();
  const upstreamRepo = normalizedUpstreamRepo(input.upstream);
  if (
    upstreamRepo === HTML_VIDEO_UPSTREAM_REPO
    || upstreamRepo?.startsWith(`${HTML_VIDEO_UPSTREAM_REPO}/`)
  ) {
    return true;
  }
  if (input.surface === 'video' && (scenario === 'video' || scenario === 'hyperframes')) {
    return true;
  }
  return `${input.id ?? ''} ${input.name ?? ''}`.toLowerCase().includes('hyperframes');
}

// ---------------------------------------------------------------------------
// One-shot start latches
// ---------------------------------------------------------------------------
//
// `/start/:surface` is parsed on the route, but the components that consume
// it (HomeView through `runtime/home-intent`, DesignsTab/ExamplesTab through
// their collection filter) can mount after App handles the route. These tiny
// module latches survive that hand-off without putting transient UI state in
// the URL or a global.

export const SURFACE_COLLECTION_EVENT = 'od:surface-collection';
export const SURFACE_TEMPLATE_EVENT = 'od:surface-template';

let pendingSurfaceCollection: SurfaceCollectionId | null = null;
let pendingSurfaceTemplateId: string | null = null;

export function requestSurfaceCollection(collectionId: SurfaceCollectionId): void {
  pendingSurfaceCollection = collectionId;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(SURFACE_COLLECTION_EVENT, { detail: { collectionId } }),
    );
  }
}

export function consumeSurfaceCollection(): SurfaceCollectionId | null {
  const collectionId = pendingSurfaceCollection;
  pendingSurfaceCollection = null;
  return collectionId;
}

export function requestSurfaceTemplate(templateId: string | null): void {
  pendingSurfaceTemplateId = templateId?.trim() || null;
  if (typeof window !== 'undefined' && pendingSurfaceTemplateId) {
    window.dispatchEvent(
      new CustomEvent(SURFACE_TEMPLATE_EVENT, {
        detail: { templateId: pendingSurfaceTemplateId },
      }),
    );
  }
}

export function consumeSurfaceTemplate(): string | null {
  const templateId = pendingSurfaceTemplateId;
  pendingSurfaceTemplateId = null;
  return templateId;
}

/** Read the pending template without spending it (the panel may be on another tab). */
export function peekSurfaceTemplate(): string | null {
  return pendingSurfaceTemplateId;
}

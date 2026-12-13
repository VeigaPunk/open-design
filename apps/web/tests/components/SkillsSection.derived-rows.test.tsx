// @vitest-environment jsdom

/**
 * Example rows (`<parent>:<example>`, one per `examples/*.html` of a skill
 * that aggregates examples) share their parent's directory, and the daemon
 * refuses to uninstall them. Settings → Skills must therefore not offer
 * Delete on such a row, while the parent row and an unrelated colon-named
 * user skill keep it.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SkillsSection } from '../../src/components/SkillsSection';
import type { AppConfig } from '../../src/types';
import type { SkillSummary } from '@open-design/contracts';

const originalFetch = globalThis.fetch;

const TEST_CONFIG: AppConfig = {
  mode: 'daemon',
  apiKey: '',
  baseUrl: '',
  model: '',
  agentId: null,
  skillId: null,
  designSystemId: null,
  disabledSkills: [],
};

function makeSkill(overrides: Partial<SkillSummary>): SkillSummary {
  return {
    id: 'skill',
    name: 'Skill',
    description: 'A skill',
    triggers: [],
    mode: 'prototype',
    previewType: 'html',
    designSystemRequired: true,
    defaultFor: [],
    upstream: null,
    hasBody: true,
    examplePrompt: '',
    aggregatesExamples: false,
    source: 'user',
    ...overrides,
  };
}

function renderWith(skills: SkillSummary[]) {
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    if (input.toString() === '/api/skills') {
      return new Response(JSON.stringify({ skills }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({}), { status: 404 });
  }) as typeof fetch;
  render(<SkillsSection cfg={TEST_CONFIG} setCfg={vi.fn()} />);
}

describe('SkillsSection derived example rows', () => {
  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('offers Delete on the parent but not on its example rows', async () => {
    renderWith([
      makeSkill({ id: 'gallery', name: 'Gallery', aggregatesExamples: true }),
      makeSkill({ id: 'gallery:poster', name: 'Poster' }),
    ]);

    const parent = await screen.findByTestId('skill-row-gallery');
    const example = await screen.findByTestId('skill-row-gallery:poster');
    expect(within(parent).queryByTestId('skills-delete')).not.toBeNull();
    expect(within(example).queryByTestId('skills-delete')).toBeNull();
  });

  it('keeps Delete on a colon-named user skill with no example-aggregating parent', async () => {
    renderWith([
      makeSkill({ id: 'team', name: 'Team' }),
      makeSkill({ id: 'team:review', name: 'Team review' }),
    ]);

    const row = await screen.findByTestId('skill-row-team:review');
    expect(within(row).queryByTestId('skills-delete')).not.toBeNull();
  });
});

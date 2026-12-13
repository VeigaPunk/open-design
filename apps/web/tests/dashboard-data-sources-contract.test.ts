import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

function read(relativePath: string): string {
  return readFileSync(new URL(`../../../${relativePath}`, import.meta.url), 'utf8');
}

describe('dashboard data-source contract', () => {
  const docs = read('design-templates/dashboard/references/data-sources.md');

  it('documents CSV, JSON, polling, and the four UI states', () => {
    expect(docs).toContain('## 1. Read CSV');
    expect(docs).toContain('## 2. Read JSON');
    expect(docs).toMatch(/## 5\. Poll without overlap/);
    expect(docs).toContain('loading');
    expect(docs).toContain('empty');
    expect(docs).toContain('error');
    expect(docs).toContain('stale');
    expect(docs).toContain('AbortController');
    expect(docs).toContain('aria-live="polite"');
    expect(docs).toContain('Retry');
  });

  it('is linked from the dashboard skill so the agent actually reads it', () => {
    const skill = read('design-templates/dashboard/SKILL.md');
    expect(skill).toContain('references/data-sources.md');
  });
});

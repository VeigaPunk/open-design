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

describe('waitlist formEndpoint contract', () => {
  const template = read('design-templates/waitlist-page/assets/template.html');
  const example = read('design-templates/waitlist-page/example.html');
  const skill = read('design-templates/waitlist-page/SKILL.md');
  const checklist = read('design-templates/waitlist-page/references/checklist.md');

  it('declares a configurable HTTPS form endpoint and replaces it into the template', () => {
    expect(skill).toContain('{{FORM_ENDPOINT}}');
    expect(template).toContain('data-endpoint="{{FORM_ENDPOINT}}"');
    expect(example).toMatch(/data-endpoint="https:\/\/[^"]+"/);
  });

  it('treats form_endpoint as required and only as a fail-closed blank-endpoint guard', () => {
    // 1) frontmatter contract: the form_endpoint entry itself must say required: true.
    const frontmatter = skill.slice(3, skill.indexOf('\n---', 3));
    const formEndpoint = frontmatter.match(
      /- name: form_endpoint\n[\s\S]*?(?=\n\s*- name:|$)/,
    )?.[0] ?? '';
    expect(formEndpoint).toMatch(/\n\s*required: true\b/);

    // 2) no prose may re-legalize a blank endpoint.
    expect(skill).not.toMatch(/empty endpoint is allowed/i);

    // 3) runtime guard: blank endpoint shows the alert and returns before fetch.
    expect(template).toMatch(
      /if \(!formEndpoint\) \{\s*showError\([\s\S]*?\);\s*return;\s*\}/,
    );
    const guard = template.indexOf('if (!formEndpoint)');
    const fetchCall = template.indexOf('await fetch(formEndpoint');
    expect(guard).toBeGreaterThan(-1);
    expect(fetchCall).toBeGreaterThan(guard);
  });

  it('submits with fetch and only reveals success after a 2xx response', () => {
    expect(template).toContain("await fetch(formEndpoint");
    expect(template).toContain('if (!response.ok)');
    expect(example).toContain("await fetch(formEndpoint");
    expect(example).toContain('if (!response.ok)');

    const failureBranch = template.indexOf('if (!response.ok)');
    const successReveal = template.indexOf("success.classList.add('visible')");
    expect(failureBranch).toBeGreaterThan(-1);
    expect(successReveal).toBeGreaterThan(failureBranch);
  });

  it('renders a readable error state for network, HTTP, and missing-endpoint failures', () => {
    expect(template).toContain('role="alert"');
    expect(template).toContain('showError(');
    expect(template).toContain('Network error');
    expect(template).toContain('not connected yet');
    expect(example).toContain('role="alert"');
    expect(example).toContain('Network error');
  });

  it('keeps the checklist aligned with real submission instead of a fake toggle', () => {
    expect(checklist).toContain('form_endpoint');
    expect(checklist).toContain('2xx');
    expect(checklist.toLowerCase()).toContain('error');
    expect(checklist).toContain('empty or misconfigured endpoint');
  });
});

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// The waitlist page ships twice: as the design template and as the official
// example plugin the gallery card applies. Both copies must keep the
// fail-closed submission contract, otherwise the example card hands users a
// page that reports sign-ups which were never sent anywhere.

function read(relativePath: string): string {
  return readFileSync(new URL(`../../../${relativePath}`, import.meta.url), 'utf8');
}

const COPIES = [
  'design-templates/waitlist-page',
  'plugins/_official/examples/waitlist-page',
] as const;

const PAGES = ['assets/template.html', 'example.html'] as const;

function successRevealOffsets(html: string): number[] {
  const offsets: number[] = [];
  for (const match of html.matchAll(/[^\n]*classList\.add\(\s*['"]visible['"]\s*\)/g)) {
    if (/success/i.test(match[0])) offsets.push(match.index ?? -1);
  }
  return offsets;
}

describe.each(COPIES)('waitlist submission contract in %s', (root) => {
  it.each(PAGES)('%s never shows success before a 2xx response', (page) => {
    const html = read(`${root}/${page}`);
    const blankGuard = html.indexOf('if (!formEndpoint)');
    const fetchCall = html.indexOf('await fetch(formEndpoint');
    const failureBranch = html.indexOf('if (!response.ok)');
    const reveals = successRevealOffsets(html);

    expect(html).toMatch(/data-endpoint="[^"]*"/);
    expect(blankGuard).toBeGreaterThan(-1);
    expect(fetchCall).toBeGreaterThan(blankGuard);
    expect(failureBranch).toBeGreaterThan(fetchCall);
    expect(reveals.length).toBeGreaterThan(0);
    for (const offset of reveals) expect(offset).toBeGreaterThan(failureBranch);
  });
});

describe('waitlist example plugin manifest', () => {
  const manifest = JSON.parse(read('plugins/_official/examples/waitlist-page/open-design.json')) as {
    od?: { inputs?: Array<Record<string, unknown>> };
  };

  it('declares form_endpoint without an apply-time gate or a stand-in default', () => {
    const field = manifest.od?.inputs?.find((input) => input.name === 'form_endpoint');
    expect(field).toMatchObject({ type: 'string' });
    // `required: true` would make apply reject the card with no surface to fill
    // it; a default would ship a demo endpoint as the real one. A blank
    // endpoint is handled by the page's fail-closed guard instead.
    expect(field?.required).not.toBe(true);
    expect(field).not.toHaveProperty('default');
  });
});

// Pins validateProjectPath's no-op-segment contract: '.' and empty segments
// collapse, '..' stays refused.
import { describe, expect, it } from 'vitest';
import { isReservedProjectFilePath, sanitizePath, validateProjectPath } from '../src/projects.js';

describe('validateProjectPath', () => {
  it.each([
    ['./assets/hero.png', 'assets/hero.png'],
    ['assets/./hero.png', 'assets/hero.png'],
    ['assets//hero.png', 'assets/hero.png'],
    ['./././hero.png', 'hero.png'],
    ['assets\\hero.png', 'assets/hero.png'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(validateProjectPath(input)).toBe(expected);
  });

  it('still refuses traversal and escapes', () => {
    for (const input of [
      '..',
      '../evil.png',
      'assets/../evil.png',
      './../evil.png',
      '/etc/passwd',
      'C:/evil.png',
      'C:evil.png',
      '\\\\srv\\share\\x.png',
      'a\0b.png',
      '',
      '   ',
    ]) {
      expect(() => validateProjectPath(input), `expected ${JSON.stringify(input)} to be refused`).toThrow();
    }
  });

  it('refuses reserved project segments, including after a dot segment', () => {
    for (const input of [
      '.file-versions/x.json',
      '.live-artifacts/x.json',
      './.file-versions/x.json',
      'a/.live-artifacts/b.json',
    ]) {
      expect(() => validateProjectPath(input)).toThrow('reserved project path');
    }
  });

  it('keeps the directory through sanitizePath', () => {
    expect(sanitizePath('./assets/hero.png')).toBe('assets/hero.png');
    expect(sanitizePath('assets/hero.png')).toBe('assets/hero.png');
  });
});

describe('isReservedProjectFilePath', () => {
  it('matches whole segments only', () => {
    expect(isReservedProjectFilePath('.file-versions/abc/manifest.json')).toBe(true);
    expect(isReservedProjectFilePath('a\\.live-artifacts\\b.json')).toBe(true);
    expect(isReservedProjectFilePath('assets/hero.png')).toBe(false);
    expect(isReservedProjectFilePath('.file-versions-notes/x.json')).toBe(false);
    expect(isReservedProjectFilePath('')).toBe(false);
  });
});

// @vitest-environment jsdom

// The Figma import dialog follows the UI language: its chrome, the drop-zone
// sentence, the validation errors and the post-import summary all come from
// `figmaImport.*`, and counts keep their bold number inside each locale's
// word order.

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { FigmaImportResult } from '@open-design/contracts';

import { FigmaImportModal } from '../../src/components/FigmaImportModal';
import { I18nProvider, type Locale } from '../../src/i18n';
import { importProjectFigma } from '../../src/providers/registry';

vi.mock('../../src/providers/registry', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/providers/registry')>()),
  importProjectFigma: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const importedResult: FigmaImportResult = {
  snapshotDir: 'figma',
  files: ['figma/DESIGN-context.md'],
  inventory: {
    decoded: false,
    source: 'fig-file',
    nodeCount: 12,
    pageCount: 2,
    frameCount: 4,
    componentCount: 3,
    colors: ['#112233'],
    fonts: [{ family: 'Inter', styles: ['Regular'] }],
    assetCount: 5,
    hasThumbnail: false,
    warnings: [],
  },
  contextPath: 'figma/DESIGN-context.md',
  suggestedPrompt: 'Build it.',
  label: 'product.fig',
};

function renderModal(locale: Locale) {
  return render(
    <I18nProvider initial={locale}>
      <FigmaImportModal
        onClose={vi.fn()}
        resolveProjectId={async () => 'project-a'}
        onImported={vi.fn()}
        onFigmaUrl={vi.fn()}
      />
    </I18nProvider>,
  );
}

it('renders the dialog chrome and validation errors in the active locale', () => {
  renderModal('de');

  const dialog = screen.getByRole('dialog', { name: 'Aus Figma importieren' });
  expect(screen.getByRole('tab', { name: '.fig hochladen' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Schließen' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Importieren & bauen' })).toBeTruthy();
  expect(dialog.textContent).toContain('Lege eine .fig-Datei hier ab oder durchsuche deine Dateien');
  expect(dialog.querySelector('code')?.textContent).toBe('.fig');
  expect(dialog.textContent).not.toMatch(/Import from Figma|Drop a|browse|Cancel/);

  const input = dialog.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('expected .fig input');
  fireEvent.change(input, { target: { files: [new File(['x'], 'notes.txt')] } });
  expect(screen.getByRole('alert').textContent).toBe(
    'Das ist keine .fig-Datei. Exportiere deine Figma-Datei als .fig (File → Save local copy) und lege sie hier ab.',
  );

  fireEvent.click(screen.getByRole('tab', { name: 'Figma-URL' }));
  fireEvent.change(screen.getByPlaceholderText('https://figma.com/design/…'), { target: { value: 'not a url' } });
  fireEvent.click(screen.getByRole('button', { name: 'Importieren & bauen' }));
  expect(screen.getByRole('alert').textContent).toBe(
    'Gib eine Figma-Datei-URL ein (https://figma.com/file/… oder /design/…).',
  );
});

it('renders the import summary with localized counts in locale word order', async () => {
  vi.mocked(importProjectFigma).mockResolvedValue({ ok: true, result: importedResult });
  renderModal('ru');

  const dialog = screen.getByRole('dialog', { name: 'Импорт из Figma' });
  const input = dialog.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('expected .fig input');
  fireEvent.change(input, { target: { files: [new File(['fig'], 'product.fig')] } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Импортировать и собрать' }));
  });

  await waitFor(() => expect(screen.getByText('Узлы:', { exact: false })).toBeTruthy());
  const stats = Array.from(dialog.querySelectorAll('li'), (li) => li.textContent);
  expect(stats).toEqual([
    'Узлы: 12',
    'Страницы: 2',
    'Фреймы: 4',
    'Компоненты: 3',
    'Цвета: 1',
    'Шрифты: 1',
    'Ресурсы: 5',
  ]);
  expect(dialog.querySelector('li strong')?.textContent).toBe('12');
  expect(dialog.textContent).toContain('Импортировано: product.fig (только ресурсы — не удалось декодировать дерево узлов)');
  expect(screen.getByLabelText('Цветовые токены')).toBeTruthy();
});

it('keeps the English summary text unchanged', async () => {
  vi.mocked(importProjectFigma).mockResolvedValue({ ok: true, result: importedResult });
  renderModal('en');

  const dialog = screen.getByRole('dialog', { name: 'Import from Figma' });
  expect(dialog.textContent).toContain('Drop a .fig here, or browse');
  const input = dialog.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('expected .fig input');
  fireEvent.change(input, { target: { files: [new File(['fig'], 'product.fig')] } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Import & build' }));
  });

  await waitFor(() => expect(dialog.querySelectorAll('li')).toHaveLength(7));
  expect(Array.from(dialog.querySelectorAll('li'), (li) => li.textContent)).toEqual([
    '12 nodes', '2 pages', '4 frames', '3 components', '1 colors', '1 fonts', '5 assets',
  ]);
  expect(dialog.textContent).toContain(' Imported product.fig (assets only — the node tree could not be decoded)');
  expect(dialog.textContent).toContain('The prompt is ready in the composer — review and send to build the page.');
});

import type { MarkdownPostProcessorRegistrarRegisterMarkdownPostProcessorParams } from '@mnaoumov/obsidian-lib/markdown-post-processor-registrar';
import type {
  App as AppOriginal,
  MarkdownPostProcessorContext,
  MarkdownSectionInformation,
  WorkspaceLeaf
} from 'obsidian';

import { noopAsync } from '@mnaoumov/typescript-lib/function';
import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { ensureNonNullable } from '@mnaoumov/typescript-lib/type-guards';
import { waitForAllAsyncOperations } from '@mnaoumov/typescript-test-toolkit/async-operation-tracking';
import {
  MarkdownPreviewRenderer,
  MarkdownRenderChild,
  MarkdownRenderer,
  MarkdownView
} from 'obsidian';
import { App } from 'obsidian-test-mocks/obsidian';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { TablePaginationSettings } from '../table/note-settings.ts';

import { PAGER_CLASS } from '../table/table-pager.ts';
import { renderMarkdownUncut } from '../table/table-rows-renderer.ts';
import {
  fakeMarkdownRender,
  getFirstCells
} from '../test-helpers/fake-markdown-render.test.helper.ts';
import { ReadingViewPaginationComponent } from './reading-view-pagination-component.ts';

type PostProcessor = MarkdownPostProcessorRegistrarRegisterMarkdownPostProcessorParams['postProcessor'];

interface Renderer {
  readonly set: (text: string) => void;
}

interface SectionContext extends MarkdownPostProcessorContext {
  readonly children: MarkdownRenderChild[];
}

interface Setup {
  readonly app: AppOriginal;
  readonly component: ReadingViewPaginationComponent;
  readonly postProcessor: PostProcessor;
  readonly setSpy: ReturnType<typeof vi.fn<(text: string) => void>>;
}

const SETTINGS: TablePaginationSettings = {
  pageSize: 2,
  rowThreshold: 3,
  shouldPageInLivePreview: true,
  shouldPageInReadingView: true
};

function noteText(rowCount: number, frontmatter = ''): string {
  const lines = ['Intro', '| # | Name |', '| --- | --- |'];
  for (let row = 1; row <= rowCount; row++) {
    lines.push(`| ${String(row)} | Item ${String(row)} |`);
  }
  lines.push('', 'Outro');
  return frontmatter + lines.join('\n');
}

function renderer(): Renderer {
  return castTo<Renderer>(Object.create(MarkdownPreviewRenderer.prototype));
}

function sectionContext(info: MarkdownSectionInformation | null): SectionContext {
  const children: MarkdownRenderChild[] = [];
  return castTo<SectionContext>({
    addChild(child: MarkdownRenderChild): void {
      children.push(child);
    },
    children,
    getSectionInfo: (): MarkdownSectionInformation | null => info,
    sourcePath: 'note.md'
  });
}

function sectionEl(rowCount: number): HTMLElement {
  const el = createDiv();
  const bodyEl = el.createEl('table').createTBody();
  for (let row = 1; row <= rowCount; row++) {
    bodyEl.insertRow().insertCell().setText(String(row));
  }
  return el;
}

function setup(): Setup {
  const setSpy = vi.fn<(text: string) => void>();
  Object.assign(MarkdownPreviewRenderer.prototype, { set: setSpy });
  const app = App.createConfigured__().asOriginalType__();
  const postProcessors: PostProcessor[] = [];
  const component = new ReadingViewPaginationComponent({
    app,
    getSettings: (): TablePaginationSettings => SETTINGS,
    markdownPostProcessorRegistrar: {
      registerMarkdownPostProcessor(params): void {
        postProcessors.push(params.postProcessor);
      }
    }
  });
  component.load();
  return { app, component, postProcessor: ensureNonNullable(postProcessors[0]), setSpy };
}

describe('ReadingViewPaginationComponent', () => {
  beforeEach(() => {
    fakeMarkdownRender();
  });

  afterEach(() => {
    Reflect.deleteProperty(MarkdownPreviewRenderer.prototype, 'set');
  });

  it('cuts big tables before the renderer reads the text, keeping the line count', () => {
    const { component, setSpy } = setup();
    const text = noteText(6);
    renderer().set(text);
    const [rendered] = setSpy.mock.calls[0] ?? [];
    expect(rendered?.split('\n')).toStrictEqual(['Intro', '| # | Name |', '| --- | --- |', '| 1 | Item 1 |', '| 2 | Item 2 |', '', '', '', '', '', 'Outro']);
    component.unload();
  });

  it('passes the text through when nothing is cut, when paging is off for the note, and for its own pages', async () => {
    const { component, setSpy } = setup();
    const small = noteText(3);
    renderer().set(small);
    const optedOut = noteText(6, '---\ntablePagination:\n  shouldPageInReadingView: false\n---\n');
    renderer().set(optedOut);
    vi.mocked(MarkdownRenderer.render).mockImplementation(() => {
      renderer().set(noteText(6));
      return noopAsync();
    });
    await renderMarkdownUncut(App.createConfigured__().asOriginalType__(), 'x', createDiv(), 'note.md', component);
    expect(setSpy.mock.calls.map(([text]) => text)).toStrictEqual([small, optedOut, noteText(6)]);
    component.unload();
  });

  it('puts a pager under a cut table that shows the real rows of any page', async () => {
    const { component, postProcessor, setSpy } = setup();
    renderer().set(noteText(6));
    const cutText = setSpy.mock.calls[0]?.[0] ?? '';
    const el = sectionEl(2);
    const context = sectionContext({ lineEnd: 4, lineStart: 1, text: cutText });
    await postProcessor(el, context);
    expect(el.querySelector(`:scope .${PAGER_CLASS}`)?.textContent).toContain('Rows 1-2 of 6');
    const [child] = context.children;
    expect(child).toBeInstanceOf(MarkdownRenderChild);

    el.querySelector<HTMLButtonElement>(':scope button[aria-label="Last page"]')?.click();
    await waitForAllAsyncOperations();
    const tableEl = el.querySelector('table');
    expect(tableEl && getFirstCells(tableEl)).toStrictEqual(['5', '6']);
    component.unload();
  });

  it('adds no pager to a section that is not a cut table', async () => {
    const { component, postProcessor, setSpy } = setup();
    renderer().set(noteText(6));
    const cutText = setSpy.mock.calls[0]?.[0] ?? '';
    for (
      const [el, info] of [
        [sectionEl(1), null],
        [sectionEl(1), { lineEnd: 0, lineStart: 0, text: 'unknown' }],
        [sectionEl(1), { lineEnd: 0, lineStart: 0, text: cutText }],
        [createDiv(), { lineEnd: 4, lineStart: 1, text: cutText }]
      ] as const
    ) {
      await postProcessor(el, sectionContext(info));
      expect(el.querySelector(`:scope .${PAGER_CLASS}`)).toBeNull();
    }
    component.unload();
  });

  it('remembers only the most recent cuts', async () => {
    const { component, postProcessor, setSpy } = setup();
    for (let index = 0; index < 18; index++) {
      renderer().set(noteText(6 + index));
    }
    renderer().set(noteText(6 + 17));
    const firstCut = setSpy.mock.calls[0]?.[0] ?? '';
    const lastCut = setSpy.mock.calls[17]?.[0] ?? '';
    const firstEl = sectionEl(2);
    await postProcessor(firstEl, sectionContext({ lineEnd: 4, lineStart: 1, text: firstCut }));
    expect(firstEl.querySelector(`:scope .${PAGER_CLASS}`)).toBeNull();
    const lastEl = sectionEl(2);
    await postProcessor(lastEl, sectionContext({ lineEnd: 4, lineStart: 1, text: lastCut }));
    expect(lastEl.querySelector(`:scope .${PAGER_CLASS}`)).not.toBeNull();
    component.unload();
  });

  it('renders every open Reading view again on load, on request and on unload', () => {
    const rerender = vi.fn();
    const markdownView = castTo<MarkdownView>(Object.create(MarkdownView.prototype));
    Object.assign(markdownView, { previewMode: { rerender } });
    const leaves = castTo<WorkspaceLeaf[]>([{ view: markdownView }, { view: {} }]);
    const { app, component } = setup();
    vi.spyOn(app.workspace, 'getLeavesOfType').mockReturnValue(leaves);
    component.rerender();
    component.unload();
    expect(rerender).toHaveBeenCalledTimes(2);
    expect(rerender).toHaveBeenCalledWith(true);
  });
});

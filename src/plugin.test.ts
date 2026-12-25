import type {
  App as AppOriginal,
  PluginManifest
} from 'obsidian';

import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { Plugin as ObsidianPlugin } from 'obsidian';
import { App } from 'obsidian-test-mocks/obsidian';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { TablePaginationSettings } from './table/note-settings.ts';

import { PluginSettingsComponent } from './plugin-settings-component.ts';
import { Plugin } from './plugin.ts';
import { ReadingViewPaginationComponent } from './reading-view/reading-view-pagination-component.ts';

interface AppGlobal {
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests replace the global app before constructing the plugin.
  app: AppOriginal;
}

interface PluginWithSettings {
  readonly pluginSettingsComponent: PluginSettingsComponent;
}

interface ReadingViewPaginationComponentInternals {
  readonly getSettings: () => TablePaginationSettings;
}

const manifest = castTo<PluginManifest>({
  author: 'test',
  description: 'test',
  id: 'table-pagination',
  minAppVersion: '1.0.0',
  name: 'Table Pagination',
  version: '1.0.0'
});

let app: AppOriginal;

describe('Plugin', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    app = App.createConfigured__().asOriginalType__();
    // Expose the app as the global instance so library helpers that resolve the app without an explicit argument read this one.
    castTo<AppGlobal>(window).app = app;
  });

  it('extends the Obsidian Plugin class', () => {
    expect(Plugin.prototype).toBeInstanceOf(ObsidianPlugin);
  });

  it('registers the community commands, the open demo vault command and the Live Preview extension', async () => {
    const plugin = new Plugin(app, manifest);
    const addCommandSpy = vi.spyOn(plugin, 'addCommand');
    const registerEditorExtensionSpy = vi.spyOn(plugin, 'registerEditorExtension');
    await plugin.onload();
    const ids = addCommandSpy.mock.calls.map(([command]) => command.id);
    expect(ids.slice(ids.indexOf('report-bug'))).toStrictEqual(['report-bug', 'request-feature', 'start-discussion', 'open-demo-vault']);
    expect(registerEditorExtensionSpy).toHaveBeenCalledTimes(1);
    plugin.unload();
  });

  it('pages with the current settings, and shows a settings change in both modes until it unloads', async () => {
    const rerenderSpy = vi.spyOn(ReadingViewPaginationComponent.prototype, 'rerender');
    const getLeavesSpy = vi.spyOn(app.workspace, 'getLeavesOfType');
    const onSpy = vi.spyOn(PluginSettingsComponent.prototype, 'on');
    const offrefSpy = vi.spyOn(PluginSettingsComponent.prototype, 'offref');
    const plugin = new Plugin(app, manifest);
    const addChildSpy = vi.spyOn(plugin, 'addChild');
    const addCommandSpy = vi.spyOn(plugin, 'addCommand');
    plugin.load();
    await vi.waitFor(() => {
      expect(addCommandSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'open-demo-vault' }));
    });
    const readingView = addChildSpy.mock.results.map((result) => result.value as unknown).find((child) => child instanceof ReadingViewPaginationComponent);
    const settingsComponent = castTo<PluginWithSettings>(plugin).pluginSettingsComponent;

    rerenderSpy.mockClear();
    getLeavesSpy.mockClear();
    await settingsComponent.editAndSave((settings) => {
      settings.pageSize = 7;
    });
    expect(castTo<ReadingViewPaginationComponentInternals>(readingView).getSettings().pageSize).toBe(7);
    expect(rerenderSpy).toHaveBeenCalledTimes(1);
    // Once for the Reading views, once for the editors.
    expect(getLeavesSpy).toHaveBeenCalledTimes(2);

    // The plugin's own two listeners are the last ones added, after the settings component loaded.
    const listenerCalls = onSpy.mock.calls.slice(-2);
    expect(listenerCalls.map(([eventName]) => eventName)).toStrictEqual(['loadSettings', 'saveSettings']);
    const eventRefs = onSpy.mock.results.slice(-2).map((result): unknown => result.value);
    plugin.unload();
    expect(offrefSpy.mock.calls.map(([eventRef]) => eventRef)).toEqual(expect.arrayContaining(eventRefs));
  });
});

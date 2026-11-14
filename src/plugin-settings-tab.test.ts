import type { DataHandler } from '@mnaoumov/obsidian-lib/data-handler';
import type { PluginEventMap } from '@mnaoumov/obsidian-lib/plugin/plugin-event-source';
import type { SettingGroup } from 'obsidian';

import { SettingEx } from '@mnaoumov/obsidian-lib/setting-ex';
import { AsyncEvents } from '@mnaoumov/typescript-lib/async-events';
import { noopAsync } from '@mnaoumov/typescript-lib/function';
import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { strictProxy } from '@mnaoumov/typescript-test-toolkit/strict-proxy';
import { App } from 'obsidian-test-mocks/obsidian';
import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { Plugin } from './plugin.ts';

import { PluginSettingsComponent } from './plugin-settings-component.ts';
import { PluginSettingsTab } from './plugin-settings-tab.ts';

interface ConverterOptions {
  readonly componentToPluginSettingsValueConverter: (value: string) => unknown;
  readonly pluginSettingsToComponentValueConverter: (value: number) => string;
}

async function createTab(): Promise<PluginSettingsTab> {
  const dataHandler: DataHandler = {
    loadData(): Promise<unknown> {
      return Promise.resolve({});
    },
    saveData(): Promise<void> {
      return noopAsync();
    }
  };
  const pluginSettingsComponent = new PluginSettingsComponent({
    dataHandler,
    pluginEventSource: new AsyncEvents<PluginEventMap>()
  });
  await pluginSettingsComponent.loadWithPromises();
  const plugin = strictProxy<Plugin>({ app: App.createConfigured__().asOriginalType__() });
  return new PluginSettingsTab({ plugin, pluginSettingsComponent });
}

describe('PluginSettingsTab', () => {
  it('declares the two mode toggles and the two numbers, each bound to its setting', async () => {
    const tab = await createTab();
    const definitions = tab.getSettingDefinitions().flatMap((definition) => 'items' in definition ? definition.items ?? [] : [definition]);
    expect(definitions.map((definition) => 'name' in definition ? definition.name : '')).toStrictEqual(['Reading view', 'Live Preview', 'Row threshold', 'Page size']);

    const bindSpy = vi.spyOn(tab, 'bind');
    for (const definition of definitions) {
      if ('render' in definition) {
        definition.render(new SettingEx(tab.containerEl), castTo<SettingGroup>(null));
      }
    }
    expect(bindSpy.mock.calls.map(([params]) => params.propertyName)).toStrictEqual([
      'shouldPageInReadingView',
      'shouldPageInLivePreview',
      'rowThreshold',
      'pageSize'
    ]);

    const [rowThreshold, pageSize] = bindSpy.mock.calls.slice(2).map(([params]) => castTo<ConverterOptions>(params));
    expect(rowThreshold?.componentToPluginSettingsValueConverter('0')).toBe(0);
    expect(rowThreshold?.componentToPluginSettingsValueConverter('-1')).toStrictEqual({ validationMessage: 'Enter a whole number, 0 or more.' });
    expect(pageSize?.componentToPluginSettingsValueConverter(' 25 ')).toBe(25);
    expect(pageSize?.componentToPluginSettingsValueConverter('0')).toStrictEqual({ validationMessage: 'Enter a whole number, 1 or more.' });
    expect(pageSize?.componentToPluginSettingsValueConverter('')).toStrictEqual({ validationMessage: 'Enter a whole number, 1 or more.' });
    expect(pageSize?.componentToPluginSettingsValueConverter('2.5')).toStrictEqual({ validationMessage: 'Enter a whole number, 1 or more.' });
    expect(pageSize?.pluginSettingsToComponentValueConverter(50)).toBe('50');

    const pageSizeDefinition = definitions[3];
    const desc = pageSizeDefinition && 'desc' in pageSizeDefinition ? pageSizeDefinition.desc : null;
    expect([...castTo<DocumentFragment>(desc).querySelectorAll('code')].map((code) => code.textContent)).toStrictEqual(['tablePagination', 'shouldPageInReadingView: false']);
  });
});

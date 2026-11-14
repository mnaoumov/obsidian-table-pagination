import type { ValidationMessageHolder } from '@mnaoumov/obsidian-lib/validation';
import type { SettingDefinitionItem } from 'obsidian';

import { appendCodeBlock } from '@mnaoumov/obsidian-lib/html-element';
import { PluginSettingsTabBase } from '@mnaoumov/obsidian-lib/plugin/plugin-settings-tab';

import type { PluginSettings } from './plugin-settings.ts';

/**
 * The settings tab is declarative: return one definition per row from `getSettingDefinitionItems()` and
 * Obsidian renders them. `bind` wires a component to a settings property in both directions, so there is
 * no read/write plumbing to maintain.
 */
export class PluginSettingsTab extends PluginSettingsTabBase<PluginSettings> {
  protected override getSettingDefinitionItems(): SettingDefinitionItem[] {
    return [
      this.settingEx({
        desc: 'Page big tables in Reading view.',
        name: 'Reading view',
        render: (setting) => {
          setting.addToggle((toggle) => {
            this.bind({ propertyName: 'shouldPageInReadingView', valueComponent: toggle });
          });
        }
      }),
      this.settingEx({
        desc: 'Page big tables in Live Preview. The pager has an Edit table button that hands the table back to the table editor.',
        name: 'Live Preview',
        render: (setting) => {
          setting.addToggle((toggle) => {
            this.bind({ propertyName: 'shouldPageInLivePreview', valueComponent: toggle });
          });
        }
      }),
      this.settingEx({
        desc: 'A table is paged only when it has more body rows than this.',
        name: 'Row threshold',
        render: (setting) => {
          setting.addText((text) => {
            text.inputEl.type = 'number';
            text.inputEl.min = '0';
            this.bind({
              componentToPluginSettingsValueConverter: (value: string) => parseCount(value, 0),
              pluginSettingsToComponentValueConverter: String,
              propertyName: 'rowThreshold',
              valueComponent: text
            });
          });
        }
      }),
      this.settingEx({
        desc: createFragment((f) => {
          f.appendText('How many rows a page of a paged table shows. A note can override every setting here in its frontmatter, under ');
          appendCodeBlock(f, 'tablePagination');
          f.appendText(', for example ');
          appendCodeBlock(f, 'shouldPageInReadingView: false');
          f.appendText('.');
        }),
        name: 'Page size',
        render: (setting) => {
          setting.addText((text) => {
            text.inputEl.type = 'number';
            text.inputEl.min = '1';
            this.bind({
              componentToPluginSettingsValueConverter: (value: string) => parseCount(value, 1),
              pluginSettingsToComponentValueConverter: String,
              propertyName: 'pageSize',
              valueComponent: text
            });
          });
        }
      })
    ];
  }
}

function parseCount(value: string, min: number): number | ValidationMessageHolder {
  const count = Number(value.trim());
  return value.trim() !== '' && Number.isSafeInteger(count) && count >= min ? count : { validationMessage: `Enter a whole number, ${String(min)} or more.` };
}

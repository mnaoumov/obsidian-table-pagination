import { dispatchToAllMarkdownEditorViews } from '@mnaoumov/obsidian-lib/codemirror/markdown-editor-views';
import { OpenBugReportCommandHandler } from '@mnaoumov/obsidian-lib/command-handlers/open-bug-report-command-handler';
import { OpenDemoVaultCommandHandler } from '@mnaoumov/obsidian-lib/command-handlers/open-demo-vault-command-handler';
import { PluginSettingsTabComponent } from '@mnaoumov/obsidian-lib/components/plugin-settings-tab-component';
import { PluginDataHandler } from '@mnaoumov/obsidian-lib/data-handler';
import { PluginEditorExtensionRegistrar } from '@mnaoumov/obsidian-lib/editor-extension-registrar';
import { PluginMarkdownPostProcessorRegistrar } from '@mnaoumov/obsidian-lib/markdown-post-processor-registrar';
import { PluginBase } from '@mnaoumov/obsidian-lib/plugin/plugin';
import { PluginEventSourceImpl } from '@mnaoumov/obsidian-lib/plugin/plugin-event-source';

import type { TablePaginationSettings } from './table/note-settings.ts';

import {
  livePreviewPagination,
  refreshTablesEffect
} from './live-preview/live-preview-pagination.ts';
import { PluginSettingsComponent } from './plugin-settings-component.ts';
import { PluginSettingsTab } from './plugin-settings-tab.ts';
import { ReadingViewPaginationComponent } from './reading-view/reading-view-pagination-component.ts';

export class Plugin extends PluginBase {
  protected override async onloadImpl(): Promise<void> {
    const pluginSettingsComponent = this.addChild(
      new PluginSettingsComponent({
        dataHandler: new PluginDataHandler(this),
        pluginEventSource: new PluginEventSourceImpl(this)
      })
    );
    this.pluginSettingsComponent = pluginSettingsComponent;

    this.addChild(
      new PluginSettingsTabComponent({
        gitHubRepo: 'mnaoumov/obsidian-table-pagination',
        plugin: this,
        pluginSettingsTab: new PluginSettingsTab({
          plugin: this,
          pluginSettingsComponent
        })
      })
    );

    function getSettings(): TablePaginationSettings {
      return pluginSettingsComponent.settings;
    }

    const readingViewPaginationComponent = this.addChild(
      new ReadingViewPaginationComponent({
        app: this.app,
        getSettings,
        markdownPostProcessorRegistrar: new PluginMarkdownPostProcessorRegistrar(this)
      })
    );

    new PluginEditorExtensionRegistrar(this).registerEditorExtension(livePreviewPagination({ app: this.app, getSettings }));

    // A settings change shows at once in every open note, in both modes.
    for (const eventName of ['loadSettings', 'saveSettings'] as const) {
      const eventRef = pluginSettingsComponent.on(eventName, () => {
        readingViewPaginationComponent.rerender();
        dispatchToAllMarkdownEditorViews(this.app, { effects: refreshTablesEffect.of(null) });
      });
      this.register(() => {
        pluginSettingsComponent.offref(eventRef);
      });
    }

    await this.commandHandlerComponent.registerCommandHandlers(() => [
      // `OpenBugReportCommandHandler` opens the bug form in `.github/ISSUE_TEMPLATE/` with the plugin version, the
      // Obsidian version and the operating system already filled in, which is why it is registered only with the forms.
      new OpenBugReportCommandHandler({
        app: this.app,
        gitHubRepo: 'mnaoumov/obsidian-table-pagination',
        pluginId: this.manifest.id
      }),
      // `OpenDemoVaultCommandHandler` downloads the `<plugin-id>-demo-vault.zip` attached to the GitHub release and
      // Opens it as a vault in a new window. It hides itself on mobile, so no platform guard is needed.
      new OpenDemoVaultCommandHandler({
        app: this.app,
        pluginId: this.manifest.id,
        pluginNoticeComponent: this.pluginNoticeComponent,
        pluginVersion: this.manifest.version
      })
    ]);
  }
}

const DEFAULT_PAGE_SIZE = 50;
const DEFAULT_ROW_THRESHOLD = 200;

export class PluginSettings {
  /**
   * How many body rows a page of a paged table shows.
   */
  public pageSize = DEFAULT_PAGE_SIZE;

  /**
   * A table is paged only when it has more body rows than this.
   */
  public rowThreshold = DEFAULT_ROW_THRESHOLD;

  /**
   * Whether big tables are paged in Live Preview.
   */
  public shouldPageInLivePreview = true;

  /**
   * Whether big tables are paged in Reading view.
   */
  public shouldPageInReadingView = true;
}

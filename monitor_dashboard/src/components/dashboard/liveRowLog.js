/**
 * Every live row of a device page, in arrival order, for `useSyncExternalStore`.
 *
 * Rows are appended in place, so an arrival costs the same however long the session has been
 * running. Rows hidden by the SSID filters are kept too, so removing a filter shows them again.
 * The visible rows are worked out incrementally: an arrival only checks the new rows, and the
 * whole log is scanned again only when the filters change or the log is cleared.
 */
export function createLiveRowLog() {
  let rows = [];
  let version = 0;
  let visible = null;
  const listeners = new Set();

  function notify() {
    version += 1;
    listeners.forEach((listener) => listener());
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Changes on every append or clear, so React knows when to render again. */
    getVersion() {
      return version;
    },

    append(row) {
      rows.push(row);
      notify();
    },

    clear() {
      rows = [];
      visible = null;
      notify();
    },

    /**
     * The rows whose SSID is not in `filters`, oldest first. The same filters array must be passed
     * while the filters are unchanged (as React state is): a new array rebuilds the list.
     */
    visibleRows(filters) {
      if (visible === null || visible.filters !== filters) {
        visible = { filters, scanned: 0, rows: [] };
      }
      for (let index = visible.scanned; index < rows.length; index += 1) {
        if (!filters.includes(rows[index].ssid)) {
          visible.rows.push(rows[index]);
        }
      }
      visible.scanned = rows.length;
      return visible.rows;
    },
  };
}

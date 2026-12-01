// Unit tests of the live row log behind the device page's table.
import { describe, expect, it, vi } from 'vitest';
import { createLiveRowLog } from './liveRowLog';

const row = (ssid, timestamp = `t-${ssid}`) => ({ ssid, timestamp });

describe('live row log', () => {
  it('keeps hidden rows, in arrival order, and shows them when their filter goes', () => {
    const log = createLiveRowLog();
    const filtered = ['Noisy'];
    log.append(row('A'));
    log.append(row('Noisy'));
    log.append(row('B'));

    expect(log.visibleRows(filtered).map((r) => r.ssid)).toEqual(['A', 'B']);
    expect(log.visibleRows([]).map((r) => r.ssid)).toEqual(['A', 'Noisy', 'B']);
  });

  it('only checks the new rows on an arrival while the filters are unchanged', () => {
    const log = createLiveRowLog();
    const filters = { includes: vi.fn(() => false) };
    for (let index = 0; index < 1000; index += 1) {
      log.append(row(`S${index}`));
    }
    log.visibleRows(filters);
    filters.includes.mockClear();

    log.append(row('New'));
    const visible = log.visibleRows(filters);

    expect(filters.includes).toHaveBeenCalledTimes(1);
    expect(visible).toHaveLength(1001);
    expect(visible.at(-1).ssid).toBe('New');
  });

  it('starts over when cleared', () => {
    const log = createLiveRowLog();
    const filters = [];
    log.append(row('Old'));
    log.visibleRows(filters);

    log.clear();
    log.append(row('New'));

    expect(log.visibleRows(filters).map((r) => r.ssid)).toEqual(['New']);
  });

  it('tells its subscribers about every change, until they unsubscribe', () => {
    const log = createLiveRowLog();
    const listener = vi.fn();
    const unsubscribe = log.subscribe(listener);
    const before = log.getVersion();

    log.append(row('A'));
    log.clear();
    unsubscribe();
    log.append(row('B'));

    expect(listener).toHaveBeenCalledTimes(2);
    expect(log.getVersion()).toBe(before + 3);
  });
});

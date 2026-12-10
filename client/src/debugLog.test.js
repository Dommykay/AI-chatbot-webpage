/** @file The debug log: entries are capped, and reply origins mark the AI apart from written replies. */
import { describe, expect, it } from 'vitest';
import { LOG_LIMIT, describeOrigin, withEntry } from './debugLog.js';

describe('withEntry', () => {
  it('adds to the end without changing the old log, and keeps only the newest LOG_LIMIT', () => {
    const log = [];
    const one = withEntry(log, 'page', 'Opened Settings');
    expect(log).toEqual([]);
    expect(one).toMatchObject([{ kind: 'page', text: 'Opened Settings' }]);
    let long = [];
    for (let i = 0; i <= LOG_LIMIT; i++) long = withEntry(long, 'server', String(i));
    expect(long).toHaveLength(LOG_LIMIT);
    expect(long[0].text).toBe('1');
  });
});

describe('describeOrigin', () => {
  it('says whether the AI or a written reply answered, and which one', () => {
    expect(describeOrigin({ origin: 'ai', detail: 'Claude (Anthropic) · claude-opus-5-5' })).toBe('AI · Claude (Anthropic) · claude-opus-5-5');
    expect(describeOrigin({ origin: 'predicted', detail: 'bucephalus' })).toBe('Written · predicted · bucephalus');
    expect(describeOrigin({ origin: 'fallback', detail: '' })).toBe('Written · fallback');
    expect(describeOrigin({ origin: 'error', detail: 'Server not reached' })).toBe('Error · error · Server not reached');
  });
});

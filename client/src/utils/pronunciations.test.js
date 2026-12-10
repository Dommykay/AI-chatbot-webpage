/** @file firstMentions: each hard name is explained once, the first time Alexander says it. */
import { describe, expect, it } from 'vitest';
import { firstMentions } from './pronunciations.js';

describe('firstMentions', () => {
  it('explains each name the first time Alexander uses it, in the order it appears, and never for the visitor', () => {
    const lists = firstMentions([
      { from: 'user', text: 'Who was Hephaestion?' },
      { from: 'bot', text: "Hephaestion was my friend; Parmenion's son Philotas was not." },
      { from: 'bot', text: 'Hephaestion again, and Bucephalus.' },
    ]);
    expect(lists[0]).toEqual([]);
    expect(lists[1].map((n) => n.name)).toEqual(['Hephaestion', 'Parmenion']);
    expect(lists[1][0]).toEqual({ name: 'Hephaestion', say: 'heh-FESS-tee-on', who: 'his closest friend' });
    expect(lists[2].map((n) => n.name)).toEqual(['Bucephalus']);
  });

  it('matches whole names only', () => {
    expect(firstMentions([{ from: 'bot', text: 'Dariusz is not a Persian.' }])[0]).toEqual([]);
  });
});

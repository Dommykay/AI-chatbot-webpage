/** @file Random topic picking and counting misses in a row. */
import { describe, expect, it } from 'vitest';
import TOPICS from '../data/topics.json';
import { MISSES_BEFORE_TOPICS, TOPIC_COUNT, missStreak, pickTopics } from './suggestTopics.js';

describe('pickTopics', () => {
  it('picks the default number of different questions from topics.json', () => {
    const picked = pickTopics();
    expect(picked).toHaveLength(TOPIC_COUNT);
    expect(new Set(picked).size).toBe(TOPIC_COUNT);
    for (const question of picked) expect(TOPICS).toContain(question);
  });

  it('can pick any number, up to the whole list', () => {
    expect(pickTopics(1)).toHaveLength(1);
    expect(new Set(pickTopics(TOPICS.length)).size).toBe(TOPICS.length);
  });

  it('is random: the picks vary between calls', () => {
    const firsts = new Set(Array.from({ length: 50 }, () => pickTopics(1)[0]));
    expect(firsts.size).toBeGreaterThan(1);
  });
});

describe('missStreak', () => {
  const user = { from: 'user', text: 'q' };
  const miss = { from: 'bot', text: 'Hmm.', understood: false };
  const hit = { from: 'bot', text: 'Yes.', understood: true };

  it('counts bot misses since the last understood reply, skipping user messages', () => {
    expect(missStreak([])).toBe(0);
    expect(missStreak([user, hit])).toBe(0);
    expect(missStreak([user, hit, user, miss, user, miss])).toBe(2);
    expect(missStreak([user, miss, user, hit, user, miss])).toBe(1);
  });

  it('treats replies saved before `understood` existed as understood', () => {
    expect(missStreak([user, { from: 'bot', text: 'old' }, user, miss])).toBe(1);
  });

  it('offers topics after a few misses (the setting the page uses)', () => {
    expect(MISSES_BEFORE_TOPICS).toBe(3);
  });
});

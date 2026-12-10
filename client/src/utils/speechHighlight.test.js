/** @file Finding the word being read aloud in the text on screen. */
import { describe, expect, it } from 'vitest';
import { locateWord } from './speechHighlight.js';

describe('locateWord', () => {
  it('finds a word by its place in the spoken text, inside bold text and across split bubbles', () => {
    // On screen: "I am " + <strong>king</strong> + "." in one bubble, then "Of Asia." in the next (no space between).
    const pieces = ['I am ', 'king', '.', 'Of Asia.'];
    const spoken = 'I am king. Of Asia.';
    expect(locateWord(pieces, spoken, 5, 4)).toEqual({ startNode: 1, startOffset: 0, endNode: 1, endOffset: 4 });
    expect(locateWord(pieces, spoken, 14)).toEqual({ startNode: 3, startOffset: 3, endNode: 3, endOffset: 8 });
  });

  it('gives up on a position past the end', () => {
    expect(locateWord(['Hi.'], 'Hi.', 10, 2)).toBeNull();
  });
});

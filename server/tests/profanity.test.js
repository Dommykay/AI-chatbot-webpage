/**
 * @file Unit tests for profanity detection, stripping, and Alexander's rebukes.
 */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { isProfane, withoutProfanity, scold, onlyRebuke } = require('../profanity');
const { rebukes, onlyRebukes } = require('../data/profanity.json');

describe('isProfane', () => {
  it('detects standard swear words and common inflections', () => {
    assert.equal(isProfane('What the fuck is that?'), true);
    assert.equal(isProfane('That is fucking ridiculous'), true);
    assert.equal(isProfane('Stop talking shit'), true);
    assert.equal(isProfane('You absolute dickhead'), true);
  });

  it('catches disguised spellings with look-alike characters, repeated letters, and asterisks', () => {
    assert.equal(isProfane('What the f*ck'), true);
    assert.equal(isProfane('What the f***'), true);
    assert.equal(isProfane('This is sh1t and $hit'), true);
    assert.equal(isProfane('Fuuuck off'), true);
  });

  it('ignores normal words that contain swear substrings or markdown formatting', () => {
    assert.equal(isProfane('Tell me about the Persian assassin'), false);
    assert.equal(isProfane('Do not be so cocky, Alexander'), false);
    assert.equal(isProfane('Have you read Charles Dickens?'), false);
    assert.equal(isProfane('This is **bold** and *it* works fine'), false);
    assert.equal(isProfane('Who was your favourite horse?'), false);
  });

  it('handles empty or punctuation-only strings safely', () => {
    assert.equal(isProfane(''), false);
    assert.equal(isProfane('   !?!?   '), false);
  });
});

describe('withoutProfanity', () => {
  it('removes swear words while preserving the core question for matchers', () => {
    assert.equal(withoutProfanity('what the f*** is your horse called'), 'what the is your horse called');
    assert.equal(withoutProfanity('Tell me about fucking Bucephalus'), 'Tell me about Bucephalus');
  });

  it('returns an empty string when the message consists solely of swearing', () => {
    assert.equal(withoutProfanity('fuck shit'), '');
    assert.equal(withoutProfanity('f*ck!'), '');
  });

  it('leaves clean messages unchanged', () => {
    assert.equal(withoutProfanity('Where were you born?'), 'Where were you born?');
  });
});

describe('scold and onlyRebuke', () => {
  it('prepends a custom topic rebuke when provided', () => {
    const customRebuke = 'Mind your tongue in my court!';
    const result = scold('My horse was named Bucephalus.', customRebuke);
    assert.equal(result, 'Mind your tongue in my court! My horse was named Bucephalus.');
  });

  it('falls back to a general rebuke from profanity.json when no topic rebuke is passed', () => {
    const reply = 'I was born in Pella.';
    const result = scold(reply, null);
    assert.ok(result.endsWith(` ${reply}`));
    const usedRebuke = result.slice(0, -(reply.length + 1));
    assert.ok(rebukes.includes(usedRebuke));
  });

  it('returns a standalone rebuke from onlyRebukes', () => {
    const result = onlyRebuke();
    assert.ok(onlyRebukes.includes(result));
  });
});
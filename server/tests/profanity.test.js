/**
 * @file Unit tests for profanity detection edge cases (profanity.js) and safe fallback loading (profanityService.js).
 */
const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { isProfane } = require('../profanity');
const profanityService = require('../services/profanityService');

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

  it('ignores normal words containing swear substrings and markdown formatting', () => {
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

describe('profanityService safe fallback', () => {
  const servicePath = require.resolve('../services/profanityService');
  const profanityPath = require.resolve('../profanity');
  const originalProfanityModule = require.cache[profanityPath];

  afterEach(() => {
    // Restore module cache so subsequent tests get the real profanity module
    if (originalProfanityModule) {
      require.cache[profanityPath] = originalProfanityModule;
    } else {
      delete require.cache[profanityPath];
    }
    delete require.cache[servicePath];
  });

  it('exposes the loaded profanity helpers under normal operation', () => {
    assert.equal(profanityService.isProfane('What the fuck'), true);
    assert.equal(profanityService.isProfane('Who was Bucephalus?'), false);
  });

  it('falls back to safe no-op functions if profanity.js fails to load', () => {
    delete require.cache[servicePath];
    require.cache[profanityPath] = {
      id: profanityPath,
      filename: profanityPath,
      loaded: false,
      get exports() {
        throw new Error('Simulated load failure');
      },
    };

    const fallbackService = require('../services/profanityService');
    assert.equal(fallbackService.isProfane('fuck'), false);
    assert.equal(fallbackService.withoutProfanity('fuck shit'), 'fuck shit');
    assert.equal(fallbackService.scold('My horse was Bucephalus.', 'Mind your tongue.'), 'My horse was Bucephalus.');
    assert.equal(fallbackService.onlyRebuke(), '');
  });
});
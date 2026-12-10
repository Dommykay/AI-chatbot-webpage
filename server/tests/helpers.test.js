/**
 * @file The small helpers in services/ and profanity.js: text clean-up, bubble splitting, dialogue matching, scolding.
 */
const test = require('node:test');
const assert = require('node:assert');

delete process.env.LLM_API_KEY;
const { normalizeInput, findDialogueMatch } = require('../services/dialogueService');
const { buildBubbles } = require('../services/bubbleService');
const { isDebugKey } = require('../services/debugService');
const profanity = require('../profanity');
const { rebukes, onlyRebukes } = require('../data/profanity.json');

test('normalizeInput flattens spelling so keywords still match', () => {
  assert.strictEqual(normalizeInput('PHILOSOPHY!!'), 'filosophi', 'ph only changes at the start of a word');
  assert.strictEqual(normalizeInput('  Hellooooo,   there '), 'helloo there');
  assert.strictEqual(normalizeInput('Encyclopaedia'), 'enciclopedia', 'ae and y spellings merge');
  assert.strictEqual(normalizeInput('Ptolemy'), 'tolemi');
});

test('buildBubbles packs whole sentences into bubbles up to the size limit', () => {
  const sentence = 'This sentence is about forty characters.'; // 40
  const text = Array(8).fill(sentence).join(' ');
  const desktop = buildBubbles(text);
  const mobile = buildBubbles(text, 'mobile');
  for (const bubble of desktop) assert.ok(bubble.length <= 210);
  for (const bubble of mobile) assert.ok(bubble.length <= 130);
  assert.ok(mobile.length > desktop.length, 'mobile gets more, smaller bubbles');
  assert.strictEqual(desktop.join(' '), text, 'nothing is lost or reordered');
});

test('buildBubbles keeps a single long sentence whole, and handles text without an ending', () => {
  const long = `${'word '.repeat(60).trim()}.`;
  assert.deepStrictEqual(buildBubbles(long), [long]);
  assert.deepStrictEqual(buildBubbles('No full stop here'), ['No full stop here']);
  assert.deepStrictEqual(buildBubbles('One. Two? Three!'), ['One. Two? Three!']);
});

test('findDialogueMatch finds nodes by keyword or id, and never start or fallback', () => {
  const dialogue = {
    start: { keywords: ['hello'] },
    fallback: { keywords: ['hello'] },
    gaugamela: { keywords: ['Gaugamela', 'big battle'] },
    philosophy: {},
  };
  assert.strictEqual(findDialogueMatch(normalizeInput('Tell me about Gaugamela'), dialogue), dialogue.gaugamela);
  assert.strictEqual(findDialogueMatch(normalizeInput('your big battle?'), dialogue), dialogue.gaugamela);
  assert.strictEqual(findDialogueMatch(normalizeInput('Philosophy please'), dialogue), dialogue.philosophy, 'no keywords: matches its id');
  assert.strictEqual(findDialogueMatch(normalizeInput('hello'), dialogue), null);
});

test('scold puts the topic rebuke first, or a general one', () => {
  assert.strictEqual(profanity.scold('The answer.', 'Mind your tongue.'), 'Mind your tongue. The answer.');
  const general = profanity.scold('The answer.');
  assert.ok(rebukes.some((rebuke) => general === `${rebuke} The answer.`), general);
  assert.ok(onlyRebukes.includes(profanity.onlyRebuke()));
});

test('withoutProfanity leaves clean text alone and empties pure swearing', () => {
  assert.strictEqual(profanity.withoutProfanity('Tell me about your horse!'), 'Tell me about your horse!');
  assert.strictEqual(profanity.withoutProfanity('fuck  shit'), '');
  assert.strictEqual(profanity.withoutProfanity('sh1t, who was Darius?'), ', who was Darius?');
});

test('isDebugKey accepts only the key whose SHA-256 matches, so the key itself never sits in the code', () => {
  const hash = require('crypto').createHash('sha256').update('right key').digest('hex');
  assert.strictEqual(isDebugKey('right key', hash), true);
  assert.strictEqual(isDebugKey('wrong key', hash), false);
  assert.strictEqual(isDebugKey('right key ', hash), false); // exact match only
  assert.strictEqual(isDebugKey('', hash), false);
  assert.strictEqual(isDebugKey(undefined, hash), false);
  assert.strictEqual(isDebugKey('right key', 'abc'), false); // a malformed hash never matches
});

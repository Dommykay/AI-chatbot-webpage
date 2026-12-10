/**
 * @file Each step of the predicted-reply matcher on its own (checkData.js tests them together on the real data).
 */
const test = require('node:test');
const assert = require('node:assert');

const { isCloseMatch, containsWord } = require('../matching/typoTools');
const { isMatched } = require('../matching/decision');
const { NO_TOPIC, nextTopic } = require('../matching/topic');
const { getUserQuestions } = require('../matching/conversation');
const { pickVariant, saidBefore, squash } = require('../matching/variety');
const { forStudents, NOT_RECORDED } = require('../matching/studentMode');
const { asShortReply } = require('../matching/shortReplies');
const { getImportantWords } = require('../matching/textTools');
const { isMoreRequest, moreAbout, NOTHING_MORE } = require('../matching/moreAbout');
const { getResponse } = require('../matching/responses');
const { MIN_SCORE, MIN_GAP, KEEP_TOPIC_FOR } = require('../matching/settings');
const responses = require('../data/predictedResponses.json');

test('typos: short words must be exact, longer words allow one or two mistakes', () => {
  assert.ok(isCloseMatch('horse', 'hrose'), 'swapped letters count as one typo');
  assert.ok(isCloseMatch('alexander', 'alexnder'));
  assert.ok(isCloseMatch('bucephalus', 'bucefalus'), 'two typos allowed at 8+ letters');
  assert.ok(!isCloseMatch('cat', 'bat'), 'short words: exact only');
  assert.ok(!isCloseMatch('horse', 'house1'), 'too many changes');
  assert.ok(containsWord(['army', 'horse'], 'horsr'));
  assert.ok(!containsWord([], 'horse'));
});

test('decision: needs a good score and a clear lead', () => {
  assert.ok(!isMatched([]));
  assert.ok(!isMatched([{ id: 'a', score: MIN_SCORE - 0.01 }]));
  assert.ok(isMatched([{ id: 'a', score: MIN_SCORE }]));
  assert.ok(!isMatched([{ id: 'a', score: 0.8 }, { id: 'b', score: 0.8 - MIN_GAP / 2 }]), 'too close to call');
  assert.ok(isMatched([{ id: 'a', score: 0.8 }, { id: 'b', score: 0.8 - MIN_GAP }]));
});

test('topic: kept through a few misses, then forgotten; a match resets it', () => {
  let topic = nextTopic(NO_TOPIC, 'bucephalus');
  assert.deepStrictEqual(topic, { id: 'bucephalus', misses: 0 });
  for (let i = 1; i <= KEEP_TOPIC_FOR; i++) {
    topic = nextTopic(topic, null);
    assert.strictEqual(topic.id, 'bucephalus', `still remembered after ${i} miss(es)`);
  }
  assert.deepStrictEqual(nextTopic(topic, null), NO_TOPIC);
  assert.deepStrictEqual(nextTopic(topic, 'darius'), { id: 'darius', misses: 0 });
});

test('conversation: user questions from every history shape, newest last', () => {
  const history = [
    { from: 'user', text: 'a' },
    { from: 'bot', text: 'x' },
    { role: 'user', content: 'b' },
    { role: 'assistant', content: 'y' },
    { sender: 'user', message: 'c' },
    null,
  ];
  assert.deepStrictEqual(getUserQuestions('d', history), ['a', 'b', 'c', 'd']);
  assert.deepStrictEqual(getUserQuestions('d', 'not an array'), ['d']);
});

test('variety: prefers versions not yet said, even when said after a rebuke, and repeats only when all are used', () => {
  const knot = { reply: 'A first.', variants: ['B second.', 'C third.'] };
  const lowest = () => 0;
  assert.strictEqual(pickVariant(knot, [], lowest).reply, 'A first.');
  const afterRebuke = [{ from: 'bot', text: 'Mind your tongue. A first.' }];
  assert.strictEqual(pickVariant(knot, afterRebuke, lowest).reply, 'B second.', 'a reply said after a rebuke still counts as said');
  const allSaid = ['A first.', 'B second.', 'C third.'].map((text) => ({ role: 'assistant', text }));
  assert.ok(pickVariant(knot, allSaid, lowest).reply);
  assert.deepStrictEqual(saidBefore([{ from: 'user', text: 'q' }, { from: 'bot', text: ' a \n b ' }]), ['a b']);
  assert.strictEqual(squash('  a \n\t b  '), 'a b');
});

test('student mode: sourced version, or the polite decline when the sources say nothing', () => {
  const horse = forStudents(getResponse('bucephalus'));
  assert.strictEqual(horse.reply, responses.bucephalus.student.reply);
  assert.deepStrictEqual(horse.sources, responses.bucephalus.student.sources);
  assert.strictEqual(horse.factStatus, 'historical_record');
  const phone = forStudents(getResponse('phone'));
  assert.strictEqual(phone.reply, NOT_RECORDED.reply);
  assert.strictEqual(phone.factStatus, 'not_recorded');
});

test('short replies only count as the whole message', () => {
  assert.strictEqual(asShortReply('please do'), 'yes');
  assert.strictEqual(asShortReply('I see'), 'acknowledge');
  assert.strictEqual(asShortReply('go on'), 'more');
  assert.strictEqual(asShortReply('tell me about your horse'), 'tell me about your horse');
});

test('important words: lower case, abbreviations spelled out, filler dropped', () => {
  const words = getImportantWords('Tell me about your HORSE');
  assert.ok(words.includes('horse'));
  assert.ok(!words.includes('me') && !words.includes('about'));
  assert.deepStrictEqual(getImportantWords(''), []);
});

test('tell me more: spotted only as a whole request, and gives the topic extra once', () => {
  assert.ok(isMoreRequest('tell me more'));
  assert.ok(isMoreRequest('Keep going'));
  assert.ok(!isMoreRequest('tell me more about your horse'));
  assert.strictEqual(moreAbout('darius', [], false).reply, responses.darius.more);
  assert.strictEqual(moreAbout('darius', [], false).embed, null, 'no second player under the extra detail');
  const saidWithRebuke = [{ from: 'bot', text: `Mind your tongue. ${responses.darius.more}` }];
  assert.strictEqual(moreAbout('darius', saidWithRebuke, false), NOTHING_MORE, 'already said, even after a rebuke');
  assert.strictEqual(moreAbout(null, [], false), NOTHING_MORE);
  assert.notStrictEqual(moreAbout('darius', [], true).reply, responses.darius.more, 'Student mode never gets unsourced extra');
});

test('responses: defaults filled in, unknown ids give null', () => {
  const horse = getResponse('bucephalus');
  assert.deepStrictEqual(horse.variants, responses.bucephalus.variants);
  assert.strictEqual(horse.rebuke, responses.bucephalus.rebuke);
  const originalWarn = console.warn;
  console.warn = () => {}; // the expected "no response written" warning
  try {
    assert.strictEqual(getResponse('no-such-topic'), null);
  } finally {
    console.warn = originalWarn;
  }
});

test('answering "How are you?": well or not, only straight after it', () => {
  const { getPredictedReply } = require('../matching/predictedReply');
  const asked = [{ role: 'user', text: 'How are you?' }, { role: 'assistant', text: 'And you?' }];
  const idOf = (message, history) => getPredictedReply(message, history)?.id ?? null;
  for (const fine of ['I am fine', 'good', 'not bad', "I'm alright"]) assert.strictEqual(idOf(fine, asked), 'visitor-well', fine);
  for (const unwell of ['not good', 'not great', 'I am tired', 'rough day']) assert.strictEqual(idOf(unwell, asked), 'visitor-unwell', unwell);
  assert.strictEqual(idOf('I am fine', []), null); // out of the blue, it means nothing
});

/**
 * @file The request sent to Claude and how its answer is read, checked offline (nothing is sent).
 * To see the request or ask Claude for real: node tests/tryLlm.js "message" [--student].
 */
const test = require('node:test');
const assert = require('node:assert');
const { buildRequest, readReply, labelConversation } = require('../llmReply');

/** A short chat as the page sends it ({ from, text }). */
const HISTORY = [
  { from: 'user', text: 'Hello' },
  { from: 'bot', text: 'Greetings, traveller.' },
];

/**
 * A fake API response holding the given JSON.
 * @param {object} json What the model "answered".
 * @param {string} [stopReason='end_turn'] Why it stopped.
 * @returns {object} Shaped like client.beta.messages.create's result.
 */
const fake = (json, stopReason = 'end_turn') => ({ stop_reason: stopReason, content: [{ type: 'text', text: JSON.stringify(json) }] });
const ANSWER = { reply: 'Persia fell at Gaugamela.', sources: ['Arrian, *Anabasis* 3.15'], mood: 'composed', recognisedTopic: true };

test('the chat is sent as labelled lines in one message, newest last', () => {
  const request = buildRequest('How did you win?', HISTORY);
  assert.strictEqual(request.messages.length, 1);
  assert.strictEqual(request.messages[0].role, 'user');
  assert.strictEqual(request.messages[0].content, 'User: Hello\nAlexander: Greetings, traveller.\nUser: How did you win?');
});

test('both history shapes are labelled, and broken entries are skipped', () => {
  const transcript = labelConversation('hi', [{ role: 'assistant', text: 'Hail' }, null, { from: 'user' }]);
  assert.strictEqual(transcript, 'Alexander: Hail\nUser: hi');
  assert.strictEqual(buildRequest('hi', 'not an array').messages[0].content, 'User: hi');
});

test('the system text has the task note, the persona, and the right mode rules', () => {
  const playful = buildRequest('hi').system;
  const student = buildRequest('hi', [], true).system;
  for (const system of [playful, student]) {
    assert.ok(system.includes('Write only Alexander'), 'task note');
    assert.ok(system.includes('recognisedTopic'), 'explains recognisedTopic');
    assert.ok(system.length > 1000, 'persona file included');
  }
  assert.ok(student.includes('STUDENT MODE IS ON') && !playful.includes('STUDENT MODE IS ON'));
  assert.ok(playful.includes('Do not name ancient writers'));
});

test('swearing: scolded in playful mode, ignored in Student mode', () => {
  assert.match(buildRequest('hi').system, /If the visitor swears, start with one short, proud rebuke/);
  assert.match(buildRequest('hi', [], true).system, /If the visitor swears, ignore it/);
});

test('the answer must come back as the JSON the server expects', () => {
  const { model, output_config: config } = buildRequest('hi');
  assert.ok(model.startsWith('claude-'));
  assert.deepStrictEqual(config.format.schema.required, ['reply', 'sources', 'mood', 'recognisedTopic']);
  assert.deepStrictEqual(config.format.schema.properties.mood.enum, ['composed', 'thoughtful']);
});

test('reading the answer: sources only in Student mode, recognisedTopic passed on', () => {
  assert.deepStrictEqual(readReply(fake(ANSWER), true).sources, ANSWER.sources);
  assert.deepStrictEqual(readReply(fake(ANSWER), false).sources, []);
  assert.strictEqual(readReply(fake({ ...ANSWER, recognisedTopic: false })).recognisedTopic, false);
  assert.strictEqual(readReply(fake(ANSWER)).reply, ANSWER.reply);
});

test('bad answers are rejected, so the server falls back', () => {
  assert.throws(() => readReply(fake(ANSWER, 'max_tokens')), /stopped early/);
  assert.throws(() => readReply(fake(ANSWER, 'refusal')), /stopped early/);
  assert.throws(() => readReply(fake({ ...ANSWER, reply: '' })), /empty reply/);
  assert.throws(() => readReply({ stop_reason: 'end_turn', content: [] }), /no text/);
  assert.throws(() => readReply({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'not json' }] }), SyntaxError);
});

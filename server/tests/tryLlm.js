// Shows exactly what is sent to the AI (Claude) for a message, checks it, and sends it for real if LLM_API_KEY is set.
//
//   node tests/tryLlm.js                                   ← sample chat, offline checks only
//   node tests/tryLlm.js "How did you conquer Persia?"     ← your message after the sample chat
//   node tests/tryLlm.js "asdfgh" --student                ← Student mode
//   LLM_API_KEY=sk-ant-... node tests/tryLlm.js "..."      ← also asks Claude and shows the reply (costs a little)
//
// Without a key nothing leaves your computer. Uses the same buildRequest/readReply as the server, so what you see is what is sent.
const assert = require('assert');
const { buildRequest, readReply, getLlmReply } = require('../llmReply');
const { getPredictedReply } = require('../matching/predictedReply');

const args = process.argv.slice(2);
const learnerMode = args.includes('--student');
const message = args.find((arg) => !arg.startsWith('--')) || 'How did you conquer Persia?';

/** A short chat as the page sends it ({ from, text }), ending before the new message. */
const SAMPLE_HISTORY = [
  { from: 'user', text: 'Hello' },
  { from: 'bot', text: 'Greetings, traveller. I am Alexander, son of Philip, king of Macedon.' },
  { from: 'user', text: 'Tell me about your horse' },
  { from: 'bot', text: 'My horse, **Bucephalus**: black, huge and wild, until a twelve-year-old boy worked out his secret.' },
];

// ---- 1. Would this message even reach the AI? ----
const predicted = getPredictedReply(message, SAMPLE_HISTORY, learnerMode);
console.log(`Message: "${message}"${learnerMode ? ' (Student mode)' : ''}`);
console.log(predicted
  ? `1. NOTE: the predicted replies answer this ("${predicted.id}"), so on the site the AI is ${predicted.preferAi ? 'asked instead (preferAi)' : 'never asked'}.`
  : '1. No predicted reply matches, so on the site the AI is asked.');

// ---- 2. The request ----
const request = buildRequest(message, SAMPLE_HISTORY, learnerMode);
console.log('\n2. Request sent to Claude');
console.log(`   model: ${request.model}, max_tokens: ${request.max_tokens}, effort: ${request.output_config.effort}`);
console.log('   ---- system (task note, persona, mode rules) ----');
console.log(request.system);
console.log('   ---- message (the labelled chat) ----');
console.log(request.messages[0].content);

// ---- 3. Offline checks ----
const transcript = request.messages[0].content.split('\n');
assert.strictEqual(request.messages.length, 1, 'the chat goes in one user message');
assert.strictEqual(transcript.length, SAMPLE_HISTORY.length + 1, 'every earlier message plus the new one is sent');
assert.strictEqual(transcript[0], 'User: Hello', 'user lines are labelled "User:"');
assert.ok(transcript[1].startsWith('Alexander: '), 'bot lines are labelled "Alexander:"');
assert.strictEqual(transcript.at(-1), `User: ${message}`, 'the new message comes last');
assert.ok(request.system.includes('Write only Alexander'), 'the task note is sent');
assert.ok(request.system.includes('recognisedTopic'), 'the task note explains recognisedTopic');
assert.ok(request.system.length > 1000, 'the persona file is sent');
assert.strictEqual(request.system.includes('STUDENT MODE IS ON'), learnerMode, 'Student rules are sent only in Student mode');
assert.deepStrictEqual(request.output_config.format.schema.required, ['reply', 'sources', 'mood', 'recognisedTopic']);
assert.ok(buildRequest('hi', [{ role: 'assistant', text: 'Hail' }]).messages[0].content.startsWith('Alexander: Hail'), '{ role } history works too');

/**
 * A fake API response holding the given JSON, to check reading replies without calling the API.
 * @param {object} json What the model "answered".
 * @param {string} [stopReason='end_turn'] Why it stopped.
 * @returns {object} Shaped like client.beta.messages.create's result.
 */
const fake = (json, stopReason = 'end_turn') => ({ stop_reason: stopReason, content: [{ type: 'text', text: JSON.stringify(json) }] });
const answer = { reply: 'Persia fell at Gaugamela.', sources: ['Arrian, *Anabasis* 3.15'], mood: 'composed', recognisedTopic: true };
assert.deepStrictEqual(readReply(fake(answer), true).sources, answer.sources, 'Student mode keeps sources');
assert.deepStrictEqual(readReply(fake(answer), false).sources, [], 'playful mode drops sources');
assert.strictEqual(readReply(fake({ ...answer, recognisedTopic: false })).recognisedTopic, false, 'recognisedTopic: false is passed on');
assert.throws(() => readReply(fake(answer, 'max_tokens')), /stopped early/, 'a cut-off reply is rejected');
assert.throws(() => readReply(fake({ ...answer, reply: '' })), /empty reply/, 'an empty reply is rejected');
assert.throws(() => readReply({ stop_reason: 'end_turn', content: [] }), /no text/, 'a reply with no text is rejected');
console.log('\n3. Offline checks: All good ✓');

// ---- 4. The real thing (only with a key) ----
if (!process.env.LLM_API_KEY) {
  console.log('4. Skipped the real call: set LLM_API_KEY to send this to Claude.');
} else {
  console.log('4. Asking Claude...');
  getLlmReply(message, SAMPLE_HISTORY, learnerMode)
    .then((reply) => {
      console.log(JSON.stringify(reply, null, 2));
      if (learnerMode && reply.sources.length === 0) console.log('   (no sources: in Student mode that should be a polite decline)');
    })
    .catch((err) => {
      console.error('   FAILED:', err.message, '(on the site this falls back to the fallback text)');
      process.exitCode = 1;
    });
}

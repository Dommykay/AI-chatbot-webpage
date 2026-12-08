// Shows exactly what is sent to the AI (Claude) for a message, and sends it for real if LLM_API_KEY is set.
// The offline checks of the request and of reading the answer are in tests/llmReply.test.js (npm test).
//
//   node tests/tryLlm.js                                   ← sample chat, shows the request only
//   node tests/tryLlm.js "How did you conquer Persia?"     ← your message after the sample chat
//   node tests/tryLlm.js "asdfgh" --student                ← Student mode
//   LLM_API_KEY=sk-ant-... node tests/tryLlm.js "..."      ← also asks Claude and shows the reply (costs a little)
//
// Without a key nothing leaves your computer. Uses the same buildRequest/readReply as the server, so what you see is what is sent.
const { buildRequest, getLlmReply } = require('../llmReply');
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

// ---- 3. The real thing (only with a key). The offline checks are in tests/llmReply.test.js (npm test). ----
if (!process.env.LLM_API_KEY) {
  console.log('\n3. Skipped the real call: set LLM_API_KEY to send this to Claude.');
} else {
  console.log('\n3. Asking Claude...');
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

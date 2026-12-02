// Checks the predicted-reply data and matcher. Run before every push:
//   node tests/checkData.js
//
// It checks that:
//   1. every predicted question has a written response (and the other way round)
//   2. every example matches its OWN question
//   3. every suggestion button leads to a written response
//   4. a list of tricky questions gives the answer we expect
const predictedQuestions = require('../data/predictedQuestions.json');
const responses = require('../data/predictedResponses.json');
const { matchQuestion, getPredictedReply } = require('../matching/predictedReply');

let problems = 0;

/**
 * Reports one failed check and counts it, so the script can exit with an error at the end.
 * @param {string} message What went wrong.
 */
function fail(message) {
  console.log('  ✗ ' + message);
  problems++;
}

// ---- 1. ids match between the two files ----
console.log('1. Every question has a response');
const questionIds = predictedQuestions.map((entry) => entry.id);
for (const id of questionIds) {
  if (!responses[id]) fail(`"${id}" has no entry in predictedResponses.json`);
}
for (const id of Object.keys(responses)) {
  if (!questionIds.includes(id)) fail(`"${id}" is in predictedResponses.json but not in predictedQuestions.json`);
}

// ---- 2. examples match themselves ----
console.log('2. Every example matches its own question');
for (const entry of predictedQuestions) {
  const previousId = entry.followUpOf ? entry.followUpOf[0] : null;
  for (const example of entry.examples) {
    const matchedId = matchQuestion(example, previousId);
    if (matchedId !== entry.id) {
      fail(`"${example}" → ${matchedId || 'no match'} (expected ${entry.id})`);
    }
  }
}

// ---- 3. suggestion buttons lead somewhere ----
console.log('3. Every suggestion button has a written answer');
for (const [id, response] of Object.entries(responses)) {
  for (const followUp of response.followUps) {
    if (!matchQuestion(followUp, id)) fail(`button "${followUp}" (under ${id}) matches nothing`);
  }
}

// ---- 4. tricky questions ----
console.log('4. Tricky questions');
/**
 * Hard cases (text speak, typos, synonyms, follow-ups, questions that must not match) with the id each should give.
 * @type {[string, string | null, string | null][]}
 */
const tricky = [
  // [question, previous id, expected id or null]
  ['hey alexander!!', null, 'greeting'],
  ['how r u doing', null, 'how-are-you'],                      // text speak
  ['whats ur fav song', null, 'favourite-music'],               // slang + synonym
  ['do u know what tiktok is', null, 'social-media'],
  ['I feel so tired and lazy', null, 'advice'],
  ['what do you think about smartphones', null, 'phone'],       // synonym + plural
  ['Would you use one?', 'phone', 'would-you-use-phone'],       // follow-up in context
  ['Would you use one?', null, null],                           // same words, no context
  ['tell me a joke please', null, 'joke'],
  ['thx bye', null, 'goodbye'],
  ['did u cut the gordain knot', null, 'gordian-knot'],         // typo
  ['So which was it?', 'gordian-knot', 'which-was-it'],
  ['So which was it?', null, null],
  ['what do u think of cars', null, 'cars'],
  ['is there a movie about you', null, 'movies'],
  ['do you listen to rap', null, 'favourite-music'],
  ['How did you conquer Persia?', null, null],                  // not predicted → AI
  ['What is your favourite colour?', null, null],               // not predicted → AI
  ['What did you do?', null, null],                             // only filler words
];

for (const [question, previousId, expected] of tricky) {
  const got = matchQuestion(question, previousId);
  if (got !== expected) fail(`"${question}" → ${got} (expected ${expected})`);
}

// ---- 5. the full function with a conversation history ----
console.log('5. Works with message + history (like index.js)');
/** A short conversation, to check follow-ups are recognised from history the way index.js passes it. */
const history = [
  { role: 'user', text: 'What do you think of phones?' },
  { role: 'assistant', text: 'Ah, the glowing tablets...' },
];
const result = getPredictedReply('Would you use one?', history);
if (!result || result.id !== 'would-you-use-phone') fail('follow-up with history did not match');

/** The same conversation in the shape our frontend sends (client/src/chatApi.js: `{ from, text }`). */
const frontendHistory = [
  { from: 'user', text: 'What do you think of phones?' },
  { from: 'bot', text: 'Ah, the glowing tablets...' },
];
const frontendResult = getPredictedReply('Would you use one?', frontendHistory);
if (!frontendResult || frontendResult.id !== 'would-you-use-phone') fail('follow-up with frontend { from, text } history did not match');

console.log(problems === 0 ? '\nAll good ✓' : `\n${problems} problem(s) found`);
process.exit(problems === 0 ? 0 : 1);

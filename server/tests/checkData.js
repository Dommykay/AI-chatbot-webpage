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
  ['whats ur fav song', null, 'favourite-song'],                // slang + synonym (the sub-question, not general music)
  ['what music did you have back then', null, 'favourite-music'], // general question → general answer
  ['do u know what tiktok is', null, 'tiktok'],
  ['I feel so tired and lazy', null, 'advice'],
  ['what do you think about smartphones', null, 'phone'],       // synonym + plural
  ['Would you use one?', 'phone', 'would-you-use-phone'],       // follow-up in context
  ['Would you use one?', null, null],                           // same words, no context
  ['tell me a joke please', null, 'joke'],
  ['thx bye', null, 'goodbye'],
  ['did u cut the gordain knot', null, 'gordian-knot'],         // typo
  ['So which was it?', 'gordian-knot', 'which-was-it'],
  ['So which was it?', null, null],
  ['How did you win?', 'greatest-battle', 'gaugamela-tactics'], // teaser reply → follow-up
  ['Tell me more', 'favourite-music', 'persepolis'],
  ['Tell me more', null, null],                                 // no teaser before it
  ['What happened?', 'granicus', 'cleitus'],                    // follow-up of a follow-up
  ['Were you poisoned?', 'death', 'poisoned'],
  ['what do u think of cars', null, 'cars'],
  ['is there a movie about you', null, 'movies'],
  ['do you listen to rap', null, 'favourite-music'],
  ['How did you conquer Persia?', null, null],                  // not predicted → AI
  // questions that used to fall through to the fallback
  ['What are you best known for?', null, 'known-for'],
  ['What are you best knwon for?', null, 'known-for'],          // typo on purpose
  ['Why are you famous?', null, 'known-for'],
  ['Would you be famous today?', null, 'famous-today'],
  ['Where did you grow up?', null, 'childhood'],
  ['what were you like as a kid', null, 'childhood'],
  ['Did you have children?', null, 'children'],
  ['What inspired you?', null, 'hero'],
  ['who was your role model', null, 'hero'],
  ['What did you believe in?', null, 'beliefs'],
  ['Do you believe in the gods?', null, 'gods'],
  ['Do you believe in aliens?', null, 'aliens'],
  // social media: one topic per platform
  ['What do you think of TikTok?', null, 'tiktok'],
  ['what do you think about tik tok', null, 'tiktok'],
  ['do u have ig', null, 'instagram'],
  ['would u be a youtuber', null, 'youtube'],
  ['yes', 'youtube', 'youtube-channel'],
  ['would you tweet', null, 'twitter'],
  ['Do you like sweets?', null, 'dessert'],                     // not twitter: tweet is one letter from sweet
  ['would you keep a snap streak', null, 'snapchat'],
  ['do you use fb', null, 'facebook'],
  ['what do you think of reddit', null, 'reddit'],
  ['are you on discord', null, 'discord'],
  ['would you be a streamer', null, 'twitch'],
  ['can i dm you', null, 'messaging'],
  ['would you go viral', null, 'go-viral'],
  ['what would your username be', null, 'username'],
  ['would you be an influencer', null, 'influencer'],
  ['how would you deal with haters', null, 'haters'],
  ['am i addicted to my phone', null, 'screen-time'],
  ['how many followers would you have', null, 'social-media'],
  ['yt or tiktok', null, null],                                  // two platforms: ambiguous
  ['Can you recommend a pizza topping?', null, 'pizza-topping'],
  ['do you like pizza', null, 'pizza'],
  ['pineapple on pizza?', null, 'pineapple'],
  ['do you like mcdonalds', null, 'fast-food'],
  ['have you been to maccies', null, 'fast-food'],
  ['would you eat a big mac', null, 'fast-food'],
  ['do you like burgers', null, 'burger'],
  ['what takeaway should i get', null, 'takeaway'],
  ['what should i have for dinner', null, 'takeaway'],
  ['in what order did you conquer', null, null],
  ['do you like fries', null, 'chips'],
  ['have you had souvlaki', null, 'kebab'],
  ['do you like noodles', null, 'sushi'],
  ['do you like spicy food', null, 'curry'],
  ['do you like mexican food', null, 'tacos'],
  ['do you like energy drinks', null, 'fizzy-drinks'],
  ['are you vegan', null, 'diet'],
  ['do you like cake', null, 'dessert'],
  ['what is your favourite food', null, 'favourite-food'],
  ['do you like wine', null, 'favourite-drink'],
  ['What happened yesterday?', null, 'yesterday'],
  ['what happened last year', null, 'yesterday'],
  ['what will you do tomorrow', null, 'tomorrow'],
  ['what are your plans for next month', null, 'tomorrow'],
  ['what year is it', null, 'what-date'],
  ['What happened in the months leading up to your death?', null, 'last-months'],
  ['what happened in the month leading up to your death', null, 'last-months'],
  ['how did you die', null, 'death'],
  ['how many years did you rule', null, 'reign'],
  ['how old were you when you became king', null, 'age'],
  ['what was your last battle', null, 'greatest-battle'],
  ['what are you doing today', null, 'how-are-you'],
  ['What do you know about space travel?', null, 'space-travel'],
  ['do you know about planets', null, 'planets'],
  ['what is your favourite planet', null, 'planets'],
  ['do you like planes', null, 'planes'],
  ['is the earth flat', null, 'earth'],
  ['what is the sun', null, 'sun-stars'],
  ['whats your star sign', null, 'star-sign'],
  ['do you like the moon', null, 'space'],
  ['do aliens exist', null, 'aliens'],
  ['What is your favourite colour?', null, 'favourite-colour'],
  ['What is your favourite number?', null, null],               // not predicted → AI
  ['What did you do?', null, null],                             // only filler words
  // abbreviations (data/abbreviations.json)
  ['idk', null, 'unsure'],
  ['ikr', null, 'agree'],
  ['lol', null, 'laughing'],
  ['wyd', null, 'what-are-you-doing'],                          // stands for several words
  ['hru', null, 'how-are-you'],
  ['gtg ttyl', null, 'goodbye'],
  ['y did u shave ur beard tbh', null, 'beard'],                // y = why, tbh dropped
  ['when is ur bday', null, 'birthday'],
  ['whats ur fav song rn', null, 'favourite-song'],             // rn dropped, so "now" doesn't pull in modern-world
  ['omg', null, 'acknowledge'],                                 // "wow", not "god"
  ['bruh', null, null],                                         // filler only
  // saying yes to a reply that offers a story
  ['sure', 'bucephalus', 'tame-bucephalus'],
  ['how was he tamed', 'bucephalus', 'tame-bucephalus'],        // tamed, not tame
  ['how did you tame it', 'bucephalus', 'tame-bucephalus'],
  ['yeah go on', 'greatest-battle', 'gaugamela-tactics'],
  ['yep', 'regrets', 'cleitus'],
  ['sure', null, null],                                         // yes to nothing
  ['sure', 'phone', null],                                      // phone reply offers no story
  ['I am not sure', null, 'unsure'],                            // "sure" → yes must not break this
  ['please do', 'bucephalus', 'tame-bucephalus'],               // a phrase in abbreviations.json, all filler words otherwise
  ["I'd like that", 'bucephalus', 'tame-bucephalus'],
  ['why not', 'bucephalus', 'tame-bucephalus'],
  ['ok', 'death', 'poisoned'],
  ['please do', null, null],
  ['nope', 'bucephalus', 'decline'],
  ['no thanks', null, 'decline'],                               // not "thanks"
  ['maybe later', 'greatest-battle', 'decline'],
  ["I don't want to", null, 'decline'],
  ['do you have no regrets', null, 'regrets'],                  // "no" inside a question is not a refusal
  // short answers (data/shortReplies.json) count only as the whole message
  ['tell me', 'bucephalus', 'tame-bucephalus'],
  ['i do', 'bucephalus', 'tame-bucephalus'],
  ["Nah, I'm good", 'bucephalus', 'decline'],
  ['never mind', null, 'decline'],
  ["I don't know", null, 'unsure'],
  ['tell me about your horse', 'greatest-battle', 'bucephalus'], // contains "tell me", but the whole question wins
  ['tell me a joke', null, 'joke'],
  ['I would like to know about your horse', null, 'bucephalus'], // contains "i would"
  ['i am good', null, null],
  // acknowledgements: the reply asks "anything else?" and the page shows topic buttons
  ['I see', 'bucephalus', 'acknowledge'],
  ['That makes sense!', null, 'acknowledge'],
  ["I didn't know that", null, 'acknowledge'],
  ['interesting', null, 'acknowledge'],
  ['i see your point about the horse', null, 'bucephalus'],     // only the whole message counts                                    // not a short answer on its own: could be "how are you?"
  ['go on', 'favourite-music', 'persepolis'],                   // go / carry / continue → more
  ['carry on', 'death', 'poisoned'],
  ['go ahead', 'bucephalus', 'tame-bucephalus'],
  ['go on', null, null],
  ['why did you burn the palace', 'favourite-music', 'persepolis'],
  ['whats the secret', 'bucephalus', 'tame-bucephalus'],
  ['what were your tactics', 'greatest-battle', 'gaugamela-tactics'],
  ['was it murder', 'death', 'poisoned'],
  ['was there a mutiny', 'dreams', 'hyphasis'],
  ['why', 'dreams', 'hyphasis'],
  ['i think you cut it', 'gordian-knot', 'which-was-it'],      // "think" dropped, not read as "thank"
  ['the pin', 'gordian-knot', 'which-was-it'],
  ['would you buy one', 'phone', 'would-you-use-phone'],
  ['how old were you', 'bucephalus', 'age'],                    // a new question still wins over the follow-up
];

for (const [question, previousId, expected] of tricky) {
  const got = matchQuestion(question, previousId);
  if (got !== expected) fail(`"${question}" → ${got} (expected ${expected})`);
}

// ---- 5. the full function with a conversation history ----
console.log('5. Works with message + history (like the chat controller)');
/** A short conversation, to check follow-ups are recognised from history the way the chat controller passes it. */
const history = [
  { role: 'user', text: 'What do you think of phones?' },
  { role: 'assistant', text: 'Ah, the glowing tablets...' },
];
const result = getPredictedReply('Would you use one?', history);
if (!result || result.id !== 'would-you-use-phone') fail('follow-up with history did not match');

/** The same conversation in the shape our frontend sends (client/src/services/chatApi.js: `{ from, text }`). */
const frontendHistory = [
  { from: 'user', text: 'What do you think of phones?' },
  { from: 'bot', text: 'Ah, the glowing tablets...' },
];
const frontendResult = getPredictedReply('Would you use one?', frontendHistory);
if (!frontendResult || frontendResult.id !== 'would-you-use-phone') fail('follow-up with frontend { from, text } history did not match');

/**
 * A frontend-shaped history where the user asked these questions (each answered with a placeholder).
 * @param {...string} questions The user's earlier questions, oldest first.
 * @returns {{ from: string, text: string }[]} The history.
 */
function asked(...questions) {
  return questions.flatMap((text) => [{ from: 'user', text }, { from: 'bot', text: '...' }]);
}
/** [earlier questions, new message, expected id or null]: the topic survives a couple of unrecognised messages (matching/topic.js). */
const topicCases = [
  [['Tell me about your horse', 'hmm interesting'], 'how did you tame it', 'tame-bucephalus'],     // 1 miss
  [['Tell me about your horse', 'hmm', 'blah'], 'how did you tame it', 'tame-bucephalus'],         // 2 misses
  [['Tell me about your horse', 'hmm', 'blah', 'zzz'], 'how did you tame it', null],                // too many: forgotten
  [['Tell me about your horse', 'What is your favourite food?'], 'how did you tame it', null],     // moved on to a new topic
];
for (const [earlier, message, expected] of topicCases) {
  const got = getPredictedReply(message, asked(...earlier));
  if ((got ? got.id : null) !== expected) fail(`"${message}" after ${JSON.stringify(earlier)} → ${got ? got.id : null} (expected ${expected})`);
}

// ---- 6. student mode ----
console.log('6. Student mode: sourced replies, and buttons that lead to more of them');
const { NOT_RECORDED } = require('../matching/studentMode');
/** factStatus values a student reply may have. */
const FACT_STATUSES = ['historical_record', 'uncertain_or_disputed', 'conversation'];
/**
 * Checks that every student-mode button leads to a reply with a sourced version, so students never hit a refusal by clicking.
 * @param {string[]} followUps The buttons.
 * @param {string} id Id of the reply they appear under.
 */
function checkStudentButtons(followUps, id) {
  for (const followUp of followUps) {
    const target = matchQuestion(followUp, id);
    if (!target) fail(`student button "${followUp}" (under ${id}) matches nothing`);
    else if (!responses[target].student) fail(`student button "${followUp}" (under ${id}) leads to ${target}, which has no student version`);
  }
}
for (const [id, response] of Object.entries(responses)) {
  const student = response.student;
  if (!student) continue;
  const factStatus = student.factStatus || 'historical_record';
  if (!FACT_STATUSES.includes(factStatus)) fail(`${id}: unknown student factStatus "${factStatus}"`);
  if (factStatus !== 'conversation' && !(student.sources && student.sources.length)) fail(`${id}: student reply has no sources`);
  checkStudentButtons(student.followUps || response.followUps, id);
}
checkStudentButtons(NOT_RECORDED.followUps, 'not-recorded');
// Topic buttons on the Welcome page and after repeated misses (client/src/data/topics.json) must work in both modes.
checkStudentButtons(require('../../client/src/data/topics.json'), 'client topics.json');
const modernTopic = getPredictedReply('What do you think of phones?', [], true);
if (!modernTopic || modernTopic.factStatus !== 'not_recorded') fail('student mode answered a modern topic instead of declining');
const horseHistory = [
  { from: 'user', text: 'Tell me about your horse' },
  { from: 'bot', text: '...' },
];
const sourced = getPredictedReply('How did you tame him?', horseHistory, true);
if (!sourced || sourced.id !== 'tame-bucephalus' || sourced.sources.length === 0) fail('student follow-up did not come back with sources');

// ---- 7. rich text and embeds ----
console.log('7. Bold/italic marks are well formed, embeds are valid and never reach student mode');
/**
 * Checks **bold** / *italic* marks: every mark is closed, and none spans a sentence end
 * (the server splits replies into bubbles at . ! ?, which would cut a mark in two).
 * @param {string} text Reply or citation.
 * @param {string} where For the error message.
 */
function checkMarks(text, where) {
  const unmarked = text.replace(/\*\*[^*]+\*\*|\*[^*]+\*/g, '');
  if (unmarked.includes('*')) fail(`${where}: unclosed or nested * mark`);
  for (const [run] of text.matchAll(/\*\*[^*]+\*\*|\*[^*]+\*/g)) {
    if (/[.!?]/.test(run)) fail(`${where}: sentence punctuation inside ${run}`);
  }
}
checkMarks(NOT_RECORDED.reply, 'NOT_RECORDED');
for (const [id, response] of Object.entries(responses)) {
  checkMarks(response.reply, id);
  (response.variants || []).forEach((variant, i) => checkMarks(variant, `${id} variant ${i + 1}`));
  if (response.more) checkMarks(response.more, `${id} more`);
  if (response.rebuke) checkMarks(response.rebuke, `${id} rebuke`);
  if (response.student) {
    checkMarks(response.student.reply, `${id} (student)`);
    for (const source of response.student.sources) checkMarks(source, `${id} source`);
  }
  const embed = response.embed;
  if (!embed) continue;
  if (!embed.title) fail(`${id}: embed needs a title`);
  if (embed.kind === 'spotify') {
    if (!/^[A-Za-z0-9]{22}$/.test(embed.id)) fail(`${id}: Spotify embed needs a 22-character track id (the client plays nothing else)`);
  } else if (['audio', 'video'].includes(embed.kind)) {
    if (!String(embed.src).startsWith('https://upload.wikimedia.org/')) fail(`${id}: embed src must be on upload.wikimedia.org (the client plays nothing else)`);
    if (!embed.credit || !embed.page) fail(`${id}: embed needs credit and page (licence attribution)`);
  } else {
    fail(`${id}: embed kind must be audio, video or spotify`);
  }
}
const musicNormal = getPredictedReply('What is your favourite music?');
const musicStudent = getPredictedReply('What is your favourite music?', [], true);
if (!musicNormal || !musicNormal.embed) fail('favourite-music lost its embed');
if (!musicStudent || musicStudent.embed) fail('student mode returned an embed');

// ---- 8. variety ----
console.log('8. Every reply has several versions, and a repeated question gets a fresh one');
const { pickVariant } = require('../matching/variety');
/** Fewest versions (reply + variants) a reply may have, so the chatbot doesn't feel repetitive. */
const MIN_VERSIONS = 3;
for (const [id, response] of Object.entries(responses)) {
  const versions = [response.reply, ...(response.variants || [])];
  if (versions.length < MIN_VERSIONS) fail(`${id}: only ${versions.length} version(s), needs ${MIN_VERSIONS}`);
  if (new Set(versions).size !== versions.length) fail(`${id}: two versions are identical`);
}
/** Ancient writers that only Student mode may name: playful answers are not a source and shouldn't look like one. */
const SOURCE_NAMES = /\b(Arrian|Plutarch|Diodorus|Livy|Suetonius|Polybius|Herodotus|Strabo|Curtius)\b/;
for (const [id, response] of Object.entries(responses)) {
  for (const version of [response.reply, ...(response.variants || []), response.more || '', response.rebuke || '']) {
    if (SOURCE_NAMES.test(version)) fail(`${id}: a playful answer names a source (${version.match(SOURCE_NAMES)[0]}); citations are for Student mode only`);
  }
}
const knot = { reply: 'A', variants: ['B', 'C'] };
const first = () => 0;
if (pickVariant(knot, [], first).reply !== 'A') fail('pickVariant did not pick the first version with random() = 0');
const afterA = pickVariant(knot, [{ from: 'bot', text: 'A' }], first).reply;
if (afterA === 'A') fail('pickVariant repeated a version already said in this chat');
const allSaid = ['A', 'B', 'C'].map((text) => ({ role: 'assistant', text }));
if (!pickVariant(knot, allSaid, first).reply) fail('pickVariant gave nothing once every version was used');
const acknowledged = getPredictedReply('Got it', [], true);
if (!acknowledged || !acknowledged.offerTopics) fail('acknowledgement lost offerTopics in Student mode');
// "tell me more": a topic's extra detail, then "that's all"; a follow-up story still wins
const { NOTHING_MORE } = require('../matching/moreAbout');
const parentIds = new Set(predictedQuestions.flatMap((entry) => entry.followUpOf || []));
for (const [id, response] of Object.entries(responses)) {
  if (response.more && parentIds.has(id)) fail(`${id}: has a follow-up story, so "tell me more" goes there and its \`more\` text is never used`);
}
/** [earlier questions, new message, expected id]. */
const moreCases = [
  [['Who was Darius?'], 'tell me more', 'darius'],
  [['Who was Darius?'], 'Can you elaborate?', 'darius'],
  [['Who was Darius?'], 'go on', 'darius'],
  [['Hello'], 'tell me more', 'nothing-more'],                             // nothing more written
  [[], 'tell me more', 'nothing-more'],                                     // no topic yet
  [['Tell me about your horse'], 'tell me more', 'tame-bucephalus'],       // the story wins
];
for (const [earlier, message, expected] of moreCases) {
  const got = getPredictedReply(message, asked(...earlier));
  if (!got || got.id !== expected) fail(`"${message}" after ${JSON.stringify(earlier)} → ${got ? got.id : null} (expected ${expected})`);
}
const dariusMore = getPredictedReply('tell me more', asked('Who was Darius?'));
const afterDariusMore = [...asked('Who was Darius?'), { from: 'user', text: 'tell me more' }, { from: 'bot', text: responses.darius.more }];
const moreAgain = getPredictedReply('keep going', afterDariusMore);
if (!moreAgain || moreAgain.id !== 'nothing-more') fail('asking for more twice repeated the same extra detail');
if (!dariusMore || dariusMore.reply !== responses.darius.more) fail('"tell me more" about Darius did not give its more text');
const studentMore = getPredictedReply('tell me more', asked('Who was Darius?'), true);
if (!studentMore || studentMore.id !== 'nothing-more' || studentMore.sources.length) fail('Student mode gave unsourced extra detail');
if (!NOTHING_MORE.offerTopics) fail('NOTHING_MORE should offer topic buttons');
const greetings = new Set(Array.from({ length: 40 }, () => getPredictedReply('Hello').reply));
if (greetings.size < 2) fail('asking "Hello" 40 times always gave the same answer');

// ---- 9. swearing ----
console.log('9. Swearing is spotted (even disguised), innocent words are not, and every rebuke can go in front of a reply');
const profanity = require('../profanity');
const profanityList = require('../data/profanity.json');
const SWEARING = ['what the fuck', 'F*CK this', 'sh1t', '$hit', 'fuuuck', 'you dickhead', 'fking hell', 'a$$', 'wtf', 'bullshit', 's**t', 'f***'];
const INNOCENT = ['assassin', 'class', 'cocky', 'Dickens', 'pricked my finger', 'the battle was bloody', 'is there a hell', '**hello**', '*it*', 'Scunthorpe', 'assistant', 'cocktail', 'Tell me about Issus', 'Hephaestion', 'I passed my exam'];
for (const text of SWEARING) if (!profanity.isProfane(text)) fail(`swearing not spotted: "${text}"`);
for (const text of INNOCENT) if (profanity.isProfane(text)) fail(`innocent message counted as swearing: "${text}"`);
if (profanity.withoutProfanity('what the f*** is your horse called?') !== 'what the is your horse called?') fail('withoutProfanity did not take out the swear word');
const swornAt = getPredictedReply(profanity.withoutProfanity('what the fuck is your horse called'));
if (!swornAt || swornAt.id !== 'bucephalus') fail('a question with swearing taken out no longer found its answer');
if (!swornAt || !swornAt.rebuke) fail("getPredictedReply lost the topic's rebuke");
/** A rebuke goes in front of the reply, so it must be a finished sentence (the server splits bubbles at sentence ends). */
const ENDS_SENTENCE = /[.!?]$/;
for (const [id, response] of Object.entries(responses)) {
  if (response.rebuke && !ENDS_SENTENCE.test(response.rebuke)) fail(`${id}: rebuke must end with . ! or ?`);
}
for (const line of [...profanityList.rebukes, ...profanityList.onlyRebukes]) {
  checkMarks(line, 'profanity.json rebuke');
  if (!ENDS_SENTENCE.test(line)) fail(`profanity.json rebuke must end with . ! or ?: "${line}"`);
}
const withRebuke = Object.values(responses).filter((response) => response.rebuke).length;
console.log(`   (${withRebuke} of ${Object.keys(responses).length} topics have their own rebuke; the rest get a general one)`);

console.log(problems === 0 ? '\nAll good ✓' : `\n${problems} problem(s) found`);
process.exit(problems === 0 ? 0 : 1);

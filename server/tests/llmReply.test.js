/**
 * @file The requests sent to Claude, ChatGPT and Gemini and how their answers are read, checked offline (nothing is sent).
 * To see the request or ask Claude for real: node tests/tryLlm.js "message" [--student].
 */
const test = require('node:test');
const assert = require('node:assert');
const {
  buildRequest, readReply, labelConversation, buildOpenAiRequest, readOpenAiReply, buildGeminiRequest, readGeminiReply, getLlmReply, PROVIDERS,
} = require('../llmReply');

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
    assert.ok(system.includes('present-day politics'), 'told to stay out of modern politics');
  }
  assert.ok(student.includes('STUDENT MODE IS ON') && !playful.includes('STUDENT MODE IS ON'));
  assert.ok(playful.includes('Do not name ancient writers'));
});

test('Plain words adds its rule to every AI, and an ordinary reply has none', () => {
  assert.ok(!buildRequest('hi').system.includes('PLAIN WORDS'));
  assert.ok(buildRequest('hi', [], false, false, { plain: true }).system.includes('PLAIN WORDS ARE ON'));
  assert.ok(buildOpenAiRequest('hi', [], false, false, { plain: true }).input[0].content.includes('PLAIN WORDS ARE ON'));
  assert.ok(buildGeminiRequest('hi', [], true, false, { plain: true }).systemInstruction.parts[0].text.includes('PLAIN WORDS ARE ON'));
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

/** A good answer, as every AI should send it. */
const GOOD = { reply: 'Hail.', sources: ['Arrian, *Anabasis* 1.1'], mood: 'thoughtful', recognisedTopic: true };

test('ChatGPT and Gemini get the same prompt, chat and reply shape as Claude', () => {
  const claude = buildRequest('Who are you?', HISTORY, true);
  const openai = buildOpenAiRequest('Who are you?', HISTORY, true);
  assert.strictEqual(openai.model, PROVIDERS.chatgpt.model);
  assert.deepStrictEqual(openai.input, [
    { role: 'system', content: claude.system },
    { role: 'user', content: claude.messages[0].content },
  ]);
  assert.deepStrictEqual(openai.text.format.schema, claude.output_config.format.schema);
  assert.strictEqual(openai.text.format.strict, true);

  const gemini = buildGeminiRequest('Who are you?', HISTORY, true);
  assert.strictEqual(gemini.systemInstruction.parts[0].text, claude.system);
  assert.strictEqual(gemini.contents[0].parts[0].text, claude.messages[0].content);
  assert.strictEqual(gemini.generationConfig.responseMimeType, 'application/json');
  assert.deepStrictEqual(gemini.generationConfig.responseJsonSchema.required, ['reply', 'sources', 'mood', 'recognisedTopic']);
});

test("reading ChatGPT's answer: text found, stops and refusals rejected", () => {
  const answer = (content, status = 'completed') => ({ status, output: [{ type: 'reasoning' }, { type: 'message', content }] });
  assert.deepStrictEqual(readOpenAiReply(answer([{ type: 'output_text', text: JSON.stringify(GOOD) }]), true), GOOD);
  assert.deepStrictEqual(readOpenAiReply(answer([{ type: 'output_text', text: JSON.stringify(GOOD) }]), false).sources, []);
  assert.throws(() => readOpenAiReply({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }), /max_output_tokens/);
  assert.throws(() => readOpenAiReply(answer([{ type: 'refusal', refusal: 'No.' }])), /refused/);
  assert.throws(() => readOpenAiReply(answer([])), /no text/);
});

test("reading Gemini's answer: thoughts skipped, stops rejected", () => {
  const answer = (parts, finishReason = 'STOP') => ({ candidates: [{ finishReason, content: { parts } }] });
  const parts = [{ text: 'Thinking about Macedon...', thought: true }, { text: JSON.stringify(GOOD) }];
  assert.deepStrictEqual(readGeminiReply(answer(parts), true), GOOD);
  assert.throws(() => readGeminiReply(answer(parts, 'SAFETY')), /SAFETY/);
  assert.throws(() => readGeminiReply({ candidates: [] }), /no answer/);
  assert.throws(() => readGeminiReply(answer([{ text: '{"reply": ""}' }])), /empty reply/);
});

test('an odd mood or non-text sources from any AI are tidied, not passed to the page', () => {
  const odd = { reply: 'Hail.', sources: ['Arrian', 5, null], mood: 'furious', recognisedTopic: true };
  const read = readGeminiReply({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(odd) }] } }] }, true);
  assert.deepStrictEqual(read.sources, ['Arrian']);
  assert.strictEqual(read.mood, 'composed');
});

test('ChatGPT and Gemini are called with the visitor key in the right header, and API errors keep their status', async () => {
  const realFetch = global.fetch;
  const sent = [];
  global.fetch = async (url, options) => {
    sent.push({ url, headers: options.headers });
    return { ok: false, status: 401, json: async () => ({}) };
  };
  try {
    await assert.rejects(getLlmReply('hi', [], false, { provider: 'chatgpt', apiKey: 'sk-test' }), (err) => err.status === 401);
    await assert.rejects(getLlmReply('hi', [], false, { provider: 'gemini', apiKey: 'g-test' }), (err) => err.status === 401);
  } finally {
    global.fetch = realFetch;
  }
  assert.strictEqual(sent[0].url, 'https://api.openai.com/v1/responses');
  assert.strictEqual(sent[0].headers.Authorization, 'Bearer sk-test');
  assert.match(sent[1].url, new RegExp(`/models/${PROVIDERS.gemini.model}:generateContent$`));
  assert.strictEqual(sent[1].headers['x-goog-api-key'], 'g-test');
  assert.ok(!sent[1].url.includes('g-test')); // the key stays out of the URL (and so out of logs)
});

test("Gemini's 400 API_KEY_INVALID counts as a rejected key (401), other 400s don't", async () => {
  const realFetch = global.fetch;
  let body = '';
  global.fetch = async () => ({ ok: false, status: 400, text: async () => body });
  try {
    body = '{"error":{"code":400,"details":[{"reason":"API_KEY_INVALID"}]}}';
    await assert.rejects(getLlmReply('hi', [], false, { provider: 'gemini', apiKey: 'bad' }), (err) => err.status === 401);
    body = '{"error":{"code":400,"message":"Invalid JSON payload"}}';
    await assert.rejects(getLlmReply('hi', [], false, { provider: 'gemini', apiKey: 'k' }), (err) => err.status === 400);
  } finally {
    global.fetch = realFetch;
  }
});

test('with no visitor key and no server key, there is no AI to ask', async () => {
  const saved = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  try {
    await assert.rejects(getLlmReply('hi'), /No AI key/);
  } finally {
    if (saved !== undefined) process.env.LLM_API_KEY = saved;
  }
});

test('Lite mode: each AI asks its smaller model and sends only the latest messages', () => {
  const long = Array.from({ length: 10 }, (_, i) => ({ from: i % 2 ? 'bot' : 'user', text: `Line ${i}` }));
  const claude = buildRequest('Who are you?', long, false, true);
  assert.strictEqual(claude.model, PROVIDERS.claude.liteModel);
  assert.strictEqual(claude.model, 'claude-haiku-5-5');
  assert.ok(!('fallbacks' in claude) && !('betas' in claude)); // Haiku has no server-side fallback
  assert.deepStrictEqual(claude.output_config, buildRequest('Who are you?').output_config);
  const lines = claude.messages[0].content.split('\n');
  assert.deepStrictEqual(lines, ['User: Line 4', 'Alexander: Line 5', 'User: Line 6', 'Alexander: Line 7', 'User: Line 8', 'Alexander: Line 9', 'User: Who are you?']);

  assert.strictEqual(buildOpenAiRequest('hi', long, false, true).model, PROVIDERS.chatgpt.liteModel);
  assert.strictEqual(buildOpenAiRequest('hi', long, false, true).input[1].content, claude.messages[0].content.replace('Who are you?', 'hi'));
  assert.ok(buildGeminiRequest('hi', long, false, true).contents[0].parts[0].text.startsWith('User: Line 4'));

  // Off: the full model, the fallback, and the whole chat.
  const full = buildRequest('Who are you?', long);
  assert.strictEqual(full.model, PROVIDERS.claude.model);
  assert.strictEqual(full.fallbacks, 'default');
  assert.ok(full.messages[0].content.startsWith('User: Line 0'));
});

test('Lite mode picks the smaller Gemini model in the URL', async () => {
  const realFetch = global.fetch;
  const urls = [];
  global.fetch = async (url) => {
    urls.push(url);
    return { ok: false, status: 500, text: async () => '' };
  };
  try {
    await assert.rejects(getLlmReply('hi', [], false, { provider: 'gemini', apiKey: 'k' }, true));
    await assert.rejects(getLlmReply('hi', [], false, { provider: 'chatgpt', apiKey: 'k' }, true));
  } finally {
    global.fetch = realFetch;
  }
  assert.match(urls[0], new RegExp(`/models/${PROVIDERS.gemini.liteModel}:generateContent$`));
});

test('Debate mode tells every AI to challenge the visitor, and only when on', () => {
  assert.ok(!buildRequest('hi').system.includes('DEBATE MODE'));
  assert.ok(buildRequest('hi', [], false, false, { debate: true }).system.includes('DEBATE MODE IS ON'));
  assert.ok(buildGeminiRequest('hi', [], true, false, { debate: true }).systemInstruction.parts[0].text.includes('DEBATE MODE IS ON'));
});

test('a moment in his life is given to the AI, with the rule not to know what came later', () => {
  const system = buildRequest('hi', [], false, false, { moment: 'It is 343 BC at Mieza.' }).system;
  assert.ok(system.includes('It is 343 BC at Mieza.'));
  assert.ok(system.includes('Anything that happened later you do not know'));
  assert.ok(!buildRequest('hi').system.includes('ONE MOMENT IN YOUR LIFE'));
});

/**
 * Stands in for fetch: answers each Gemini model with the given status (200 = a good reply), and notes which were asked.
 * @param {Record<string, number>} statusByModel Status per model id; any other model answers 503.
 * @returns {string[]} The models asked, in order (filled in as getLlmReply runs).
 */
function geminiAnswers(statusByModel) {
  const asked = [];
  global.fetch = async (url) => {
    const model = url.match(/models\/(.+):generateContent$/)[1];
    asked.push(model);
    const status = statusByModel[model] ?? 503;
    if (status !== 200) return { ok: false, status, text: async () => '' };
    return { ok: true, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(ANSWER) }] } }] }) };
  };
  return asked;
}

test('a busy model is skipped: the same tier is tried first, then the nearest tiers, and the debug log learns why', async () => {
  const realFetch = global.fetch;
  try {
    const asked = geminiAnswers({ 'gemini-3.8-flash': 200 });
    const reply = await getLlmReply('hi', [], false, { provider: 'gemini', apiKey: 'k' }, true);
    assert.deepStrictEqual(asked, ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-3.8-flash']);
    assert.strictEqual(reply.model, 'gemini-3.8-flash');
    assert.strictEqual(reply.reply, ANSWER.reply);
    assert.strictEqual(reply.failed.length, 3);
    assert.match(reply.failed[0], /^gemini-3\.5-flash-lite: .*503/);
  } finally {
    global.fetch = realFetch;
  }
});

test('every model of each AI is tried once, in its tier order, before giving up with the first error', async () => {
  for (const lite of [false, true]) {
    const order = lite ? PROVIDERS.gemini.liteModels : PROVIDERS.gemini.models;
    assert.strictEqual(new Set(order).size, order.length);
    assert.deepStrictEqual([...order].sort(), [...PROVIDERS.gemini.models].sort()); // both orders hold every model
  }
  const realFetch = global.fetch;
  try {
    const asked = geminiAnswers({ 'gemini-3.5-flash-lite': 429 });
    await assert.rejects(getLlmReply('hi', [], false, { provider: 'gemini', apiKey: 'k' }, true), (err) => err.status === 429 && /backup models failed/.test(err.message));
    assert.deepStrictEqual(asked, PROVIDERS.gemini.liteModels);
  } finally {
    global.fetch = realFetch;
  }
});

test('a rejected key stops at the first model: the others would reject it too', async () => {
  const realFetch = global.fetch;
  try {
    const asked = geminiAnswers({ 'gemini-4-hydrogen': 403 });
    await assert.rejects(getLlmReply('hi', [], false, { provider: 'gemini', apiKey: 'k' }), (err) => err.status === 403);
    assert.deepStrictEqual(asked, ['gemini-4-hydrogen']);
  } finally {
    global.fetch = realFetch;
  }
});

test('backup models are asked by name, and only the main Claude model asks for the server-side fallback', () => {
  assert.strictEqual(buildOpenAiRequest('hi', [], false, false, {}, 'gpt-6.1-terra').model, 'gpt-6.1-terra');
  const backup = buildRequest('hi', [], false, false, {}, 'claude-sonnet-5-5');
  assert.strictEqual(backup.model, 'claude-sonnet-5-5');
  assert.ok(!('fallbacks' in backup));
  assert.strictEqual(buildRequest('hi').fallbacks, 'default');
});

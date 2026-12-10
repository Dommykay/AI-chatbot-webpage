/**
 * @file POST /api/chat with the server's defaults: predicted replies off and no AI key. Its own file, because the
 * switches are read once when index.js loads (node --test runs each file in its own process).
 */
const test = require('node:test');
const assert = require('node:assert');

delete process.env.USE_PREDICTED_REPLIES;
delete process.env.LLM_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.DEBUG_KEY;
delete process.env.DEBUG_KEY_HASH;
const { app } = require('../index');
const { onlyRebukes } = require('../data/profanity.json');

let server;
let base;
test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});
test.after(() => server.close());

/**
 * Sends a chat message like the page does.
 * @param {object} body Request body.
 * @returns {Promise<object>} The JSON reply.
 */
async function chat(body) {
  const res = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.json();
}

test('with no keys in the environment, the site offers no built-in AI and no Debug mode', async () => {
  const res = await fetch(`${base}/api/ai`);
  assert.deepStrictEqual(await res.json(), { builtIn: [], serverAi: false, debug: false });
});

test('without DEBUG_KEY in .env, debug details are never sent, and health only says the server is up', async () => {
  const data = await chat({ message: 'Hello', debug: true });
  assert.ok(!('debug' in data));
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.deepStrictEqual(Object.keys(health), ['status', 'message']);
});

test('with predicted replies off, even a known question gets the fallback', async () => {
  const data = await chat({ message: 'Tell me about your horse' });
  assert.strictEqual(data.understood, false);
  assert.ok(!data.messages.join(' ').includes('Bucephalus'));
});

test('the fallback never names sources and has no embed', async () => {
  const data = await chat({ message: 'blorp', learnerMode: true });
  assert.deepStrictEqual(data.sources, []);
  assert.strictEqual(data.embed, undefined);
});

test('only swearing gets a rebuke on its own instead of the fallback', async () => {
  const data = await chat({ message: 'f*** this' });
  assert.ok(onlyRebukes.includes(data.messages.join(' ')));
});

test('in Student mode swearing gets the plain fallback, no rebuke', async () => {
  const data = await chat({ message: 'f*** this', learnerMode: true });
  assert.ok(!onlyRebukes.includes(data.messages.join(' ')));
});

test('Simpler with no AI says it needs one, rather than the fallback', async () => {
  const data = await chat({ message: 'Say that more simply, please.', simpler: true });
  assert.match(data.messages.join(' '), /needs the AI/);
  assert.strictEqual(data.understood, true); // not a miss, so no topic buttons
});

test('Debate mode with no AI: the written replies answer as usual', async () => {
  const data = await chat({ message: 'Hello', debate: true });
  assert.ok(!data.messages.join(' ').includes('needs the AI'));
});

/**
 * @file POST /api/chat with the server's defaults: predicted replies off and no AI key. Its own file, because the
 * switches are read once when index.js loads (node --test runs each file in its own process).
 */
const test = require('node:test');
const assert = require('node:assert');

delete process.env.USE_PREDICTED_REPLIES;
delete process.env.LLM_API_KEY;
delete process.env.GEMINI_API_KEY;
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

test('with no keys in the environment, the site offers no built-in AI', async () => {
  const res = await fetch(`${base}/api/ai`);
  assert.deepStrictEqual(await res.json(), { builtIn: [] });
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

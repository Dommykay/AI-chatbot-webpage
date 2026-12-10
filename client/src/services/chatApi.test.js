/** @file getReply: what it sends to the server, what it returns, and that it never throws. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPLY_TIMEOUT_MS, getReply, getServerStatus, getSiteFeatures } from './chatApi.js';

/**
 * A fake fetch answering with the given JSON.
 * @param {object} json The body.
 * @param {boolean} [ok=true] Whether the status is 2xx.
 * @returns {import('vitest').Mock} The fake, to inspect its calls.
 */
const answerWith = (json, ok = true) => vi.fn(async () => ({ ok, status: ok ? 200 : 400, json: async () => json }));

const conversation = [
  { from: 'user', text: 'Hello', sentAt: 1 },
  { from: 'bot', text: 'Greetings.', sentAt: 2 },
  { from: 'user', text: 'Tell me about your horse', sentAt: 3 },
];

describe('getServerStatus', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reports the server online with what it has switched on, or offline when it cannot be reached', async () => {
    vi.stubGlobal('fetch', answerWith({ status: 'ok', predictedReplies: true, builtIn: ['gemini'] }));
    expect(await getServerStatus()).toMatchObject({ online: true, predictedReplies: true, builtIn: ['gemini'], ms: expect.any(Number) });
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));
    expect(await getServerStatus()).toEqual({ online: false });
  });
});

describe('getSiteFeatures', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists the AIs the site has a key for, and whether Debug mode is allowed', async () => {
    const fetch = answerWith({ builtIn: ['gemini'], serverAi: true, debug: true });
    vi.stubGlobal('fetch', fetch);
    expect(await getSiteFeatures()).toEqual({ builtIn: ['gemini'], serverAi: true, debug: true });
    expect(fetch.mock.calls[0][0]).toBe('/api/ai');
  });

  it('offers nothing on an error or an odd answer, and never throws', async () => {
    const none = { builtIn: [], serverAi: false, debug: false };
    vi.stubGlobal('fetch', answerWith({ builtIn: 'gemini', serverAi: 'yes', debug: 'yes' }));
    expect(await getSiteFeatures()).toEqual(none);
    vi.stubGlobal('fetch', answerWith({}, false));
    expect(await getSiteFeatures()).toEqual(none);
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));
    expect(await getSiteFeatures()).toEqual(none);
  });
});

describe('getReply', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /**
   * Calls getReply and runs the clock past its 1-second minimum wait.
   * @param {...any} args getReply's arguments.
   * @returns {Promise<object>} The reply.
   */
  async function ask(...args) {
    const pending = getReply(...args);
    await vi.advanceTimersByTimeAsync(1000);
    return pending;
  }

  it('sends Plain words only when it is on', async () => {
    const fetch = answerWith({ messages: ['I won.'] });
    vi.stubGlobal('fetch', fetch);
    await ask(conversation, false, null, false, false, { plain: true });
    expect(JSON.parse(fetch.mock.calls[0][1].body).plain).toBe(true);
    await ask(conversation);
    expect(JSON.parse(fetch.mock.calls[1][1].body).plain).toBeUndefined();
  });

  it('sends Debate mode and a chosen moment, and no moment for "any"', async () => {
    const fetch = answerWith({ messages: ['Hm.'] });
    vi.stubGlobal('fetch', fetch);
    await ask(conversation, false, null, false, false, { debate: true, moment: 'babylon' });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ debate: true, moment: 'babylon' });
    await ask(conversation, false, null, false, false, { debate: false, moment: 'any' });
    const plain = JSON.parse(fetch.mock.calls[1][1].body);
    expect('debate' in plain || 'moment' in plain).toBe(false);
  });

  it('says whether the screen is phone-sized, so the server keeps bubbles short there', async () => {
    const fetch = answerWith({ messages: ['Hi.'] });
    vi.stubGlobal('fetch', fetch);
    await ask(conversation);
    expect(JSON.parse(fetch.mock.calls[0][1].body).device).toBe('desktop');
    const deviceSetting = window.matchMedia;
    window.matchMedia = (query) => ({ matches: query === '(max-width: 699px)', media: query });
    await ask(conversation);
    window.matchMedia = deviceSetting;
    expect(JSON.parse(fetch.mock.calls[1][1].body).device).toBe('mobile');
  });

  it('keeps how well the sources back a reply only in Student mode, where it is checked', async () => {
    vi.stubGlobal('fetch', answerWith({ messages: ['Some say I cut it.'], factStatus: 'uncertain_or_disputed' }));
    expect((await ask(conversation, true)).factStatus).toBe('uncertain_or_disputed');
    expect((await ask(conversation, false)).factStatus).toBeUndefined();
  });

  it('keeps the bubbles of a split reply, and the whole text', async () => {
    vi.stubGlobal('fetch', answerWith({ messages: ['One.', 'Two.'] }));
    expect(await ask(conversation)).toMatchObject({ text: 'One. Two.', parts: ['One.', 'Two.'] });
    vi.stubGlobal('fetch', answerWith({ messages: ['Only one.'] }));
    expect((await ask(conversation)).parts).toBeUndefined();
  });

  it('keeps the ancient accounts of a disputed event only in Student mode', async () => {
    const accounts = { event: 'The Gordian knot', accounts: [{ source: 'Arrian', says: 'Two versions.' }] };
    vi.stubGlobal('fetch', answerWith({ messages: ['Some say I cut it.'], accounts }));
    expect((await ask(conversation, true)).accounts).toEqual(accounts);
    expect((await ask(conversation, false)).accounts).toBeUndefined();
  });

  it('Debug mode: asks the server where the reply came from and times it; otherwise neither', async () => {
    const fetch = answerWith({ messages: ['Hi.'], debug: { origin: 'predicted', detail: 'greeting', steps: ['dialogue.json: no match'], serverMs: 3 } });
    vi.stubGlobal('fetch', fetch);
    const reply = await ask(conversation, false, null, false, true);
    expect(JSON.parse(fetch.mock.calls[0][1].body).debug).toBe(true);
    expect(reply.debug).toMatchObject({ origin: 'predicted', detail: 'greeting', serverMs: 3, status: 200, totalMs: expect.any(Number) });

    const plain = await ask(conversation);
    expect('debug' in JSON.parse(fetch.mock.calls[1][1].body)).toBe(false);
    expect('debug' in plain).toBe(false);
  });

  it('Debug mode: a server that cannot be reached is logged as an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));
    const reply = await ask(conversation, false, null, false, true);
    expect(reply.debug).toMatchObject({ origin: 'error', detail: 'Server not reached: Failed to fetch' });
  });

  it('sends the newest message, the earlier ones as history, and the Student mode switch', async () => {
    const fetch = answerWith({ messages: ['Hi.'] });
    vi.stubGlobal('fetch', fetch);
    await ask(conversation, true);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('/api/chat');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ message: 'Tell me about your horse', history: conversation.slice(0, 2), device: 'desktop', learnerMode: true });
  });

  it('sends the AI and key chosen in Settings, and leaves them out when there is none', async () => {
    const fetch = answerWith({ messages: ['Hi.'] });
    vi.stubGlobal('fetch', fetch);
    await ask(conversation, false, { provider: 'gemini', apiKey: 'my-key' });
    await ask(conversation, false);
    expect(JSON.parse(fetch.mock.calls[0][1].body).ai).toEqual({ provider: 'gemini', apiKey: 'my-key' });
    expect('ai' in JSON.parse(fetch.mock.calls[1][1].body)).toBe(false);
  });

  it('asks for Lite mode only when it is on', async () => {
    const fetch = answerWith({ messages: ['Hi.'] });
    vi.stubGlobal('fetch', fetch);
    await ask(conversation, false, null, true);
    await ask(conversation, false, null, false);
    expect(JSON.parse(fetch.mock.calls[0][1].body).aiLite).toBe(true);
    expect('aiLite' in JSON.parse(fetch.mock.calls[1][1].body)).toBe(false);
  });

  it('joins the bubbles (keeping them too) and turns sources into their titles', async () => {
    vi.stubGlobal('fetch', answerWith({
      messages: ['One.', 'Two.'],
      sources: [{ title: 'Arrian, *Anabasis* 5.19' }],
      embed: { kind: 'spotify', id: 'x', title: 't' },
      offerTopics: true,
    }));
    expect(await ask(conversation)).toEqual({
      text: 'One. Two.',
      parts: ['One.', 'Two.'],
      sources: ['Arrian, *Anabasis* 5.19'],
      embed: { kind: 'spotify', id: 'x', title: 't' },
      understood: true,
      offerTopics: true,
    });
  });

  it('reports a reply that did not understand the question', async () => {
    vi.stubGlobal('fetch', answerWith({ messages: ['Hmm.'], understood: false }));
    const reply = await ask(conversation);
    expect(reply.understood).toBe(false);
    expect(reply.offerTopics).toBe(false);
    expect(reply.embed).toBeNull();
  });

  it('turns a server error into a readable reply', async () => {
    vi.stubGlobal('fetch', answerWith({ error: 'Please enter a message before sending.' }, false));
    expect((await ask(conversation)).text).toBe('Please enter a message before sending.');
  });

  it('gives up after REPLY_TIMEOUT_MS when the server never answers, and says it took too long', async () => {
    const fetch = vi.fn((url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    }));
    vi.stubGlobal('fetch', fetch);
    const pending = getReply(conversation);
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS - 1);
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const reply = await pending;
    expect(reply.text).toMatch(/took too long/);
  });

  it('never throws when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));
    const reply = await ask(conversation);
    expect(reply.text).toMatch(/cannot be reached/);
    expect(reply.understood).toBe(true); // a network error is not Alexander failing to understand
  });

  it('waits at least 1 second even when the server is instant', async () => {
    vi.stubGlobal('fetch', answerWith({ messages: ['Fast.'] }));
    let done = false;
    getReply(conversation).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });
});

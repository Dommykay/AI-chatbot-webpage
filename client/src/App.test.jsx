/**
 * @file The whole app, used like a visitor would: Welcome → chat → replies, topic buttons, Settings, and reloads.
 * The server is replaced by a stand-in getReply, so no backend is needed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import TOPICS from './data/topics.json';
import App from './App.jsx';
import { getReply, getServerStatus, getSiteFeatures } from './services/chatApi.js';

vi.mock('./services/chatApi.js', () => ({ getReply: vi.fn(), getSiteFeatures: vi.fn(), getServerStatus: vi.fn() }));

/**
 * A reply as getReply returns it.
 * @param {object} [overrides] Fields to change.
 * @returns {object} The reply.
 */
const reply = (overrides = {}) => ({ text: 'A royal answer.', sources: [], embed: null, understood: true, offerTopics: false, ...overrides });

/**
 * Renders the app at a page address.
 * @param {string} [path='/'] Where to start.
 */
function openApp(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

/**
 * Types a message and presses Send.
 * @param {string} text The message.
 */
function send(text) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
}

/**
 * Opens Settings, flips a switch, and goes back.
 * @param {string} label The switch's label.
 */
function flipSetting(label) {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByRole('switch', { name: label }));
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
}

/** Waits until Alexander has answered and sending is unlocked again. */
const replyLanded = () => waitFor(() => expect(screen.getByRole('button', { name: 'Send message' }).disabled).toBe(false));

beforeEach(() => {
  getReply.mockReset();
  getReply.mockResolvedValue(reply());
  getSiteFeatures.mockReset();
  getSiteFeatures.mockResolvedValue({ builtIn: [], serverAi: false, debug: false });
  getServerStatus.mockReset();
  getServerStatus.mockResolvedValue({ online: true, ms: 12, predictedReplies: true, serverAi: false, builtIn: ['gemini'], uptimeSeconds: 90 });
});

describe('Welcome', () => {
  it('offers three different topics from topics.json, and asking one starts the chat', async () => {
    openApp();
    const topicButtons = screen.getAllByRole('button').filter((button) => TOPICS.some((topic) => button.textContent.includes(topic)));
    expect(topicButtons).toHaveLength(3);
    fireEvent.click(topicButtons[0]);
    await replyLanded();
    expect(getReply.mock.calls[0][0][0].text).toBe(topicButtons[0].textContent.replace(/^\d/, ''));
  });

  it('asking a question shows it with its time, then the reply', async () => {
    openApp();
    send('Who are you?');
    expect(screen.getByText('Who are you?')).toBeTruthy();
    expect(screen.getByRole('status', { name: 'Alexander is typing' })).toBeTruthy();
    await replyLanded();
    expect(screen.getByText('A royal answer.')).toBeTruthy();
    expect(document.querySelectorAll('time')).toHaveLength(2);
    const [messages, studentMode] = getReply.mock.calls[0];
    expect(messages).toEqual([{ from: 'user', text: 'Who are you?', sentAt: expect.any(Number) }]);
    expect(studentMode).toBe(false);
  });
});

describe('Phone keyboard', () => {
  it('tapping Send while the keyboard covers the screen closes it before the page changes', async () => {
    const listeners = new Set();
    window.visualViewport = {
      height: window.innerHeight - 300, // the keyboard
      scale: 1,
      addEventListener: (type, fn) => listeners.add(fn),
      removeEventListener: (type, fn) => listeners.delete(fn),
    };
    document.startViewTransition = vi.fn((change) => change());
    try {
      openApp();
      send('Hello'); // the button, not Enter: focus isn't in the box
      expect(document.startViewTransition).not.toHaveBeenCalled();
      window.visualViewport.height = window.innerHeight; // keyboard gone
      listeners.forEach((fn) => fn());
      await waitFor(() => expect(document.startViewTransition).toHaveBeenCalledTimes(1));
      expect(listeners.size).toBe(0);
    } finally {
      delete window.visualViewport;
      delete document.startViewTransition;
    }
  });

  it('pressing Enter in the box on a touch screen closes the keyboard before the page changes', async () => {
    const coarse = window.matchMedia;
    window.matchMedia = vi.fn((query) => ({ ...coarse(query), matches: query === '(pointer: coarse)' }));
    document.startViewTransition = vi.fn((change) => change());
    try {
      openApp();
      const box = screen.getByRole('textbox', { name: 'Message' });
      box.focus();
      send('Hello');
      expect(document.activeElement).not.toBe(box); // keyboard told to close
      expect(document.startViewTransition).not.toHaveBeenCalled(); // and the page waits for it
      await waitFor(() => expect(document.startViewTransition).toHaveBeenCalledTimes(1));
      expect(await screen.findByText('Hello')).toBeTruthy();
    } finally {
      window.matchMedia = coarse;
      delete document.startViewTransition;
    }
  });
});

describe('Chat', () => {
  it('sends the whole conversation with each new question', async () => {
    openApp();
    send('Hello');
    await replyLanded();
    send('Tell me about your horse');
    await replyLanded();
    const sent = getReply.mock.calls[1][0].map((message) => [message.from, message.text]);
    expect(sent).toEqual([['user', 'Hello'], ['bot', 'A royal answer.'], ['user', 'Tell me about your horse']]);
  });

  it('offers topic buttons on the third reply in a row that did not understand, and they ask the topic', async () => {
    getReply.mockResolvedValue(reply({ text: 'I do not follow.', understood: false }));
    openApp();
    send('blorp');
    await replyLanded();
    send('glorp');
    await replyLanded();
    expect(document.querySelector('.chat-message__topics')).toBeNull();
    send('zorp');
    await replyLanded();
    const offered = within(document.querySelector('.chat-message__topics')).getAllByRole('button');
    expect(offered).toHaveLength(3);
    getReply.mockResolvedValue(reply());
    fireEvent.click(offered[1]);
    await replyLanded();
    expect(getReply.mock.calls.at(-1)[0].at(-1).text).toBe(offered[1].textContent.replace(/^\d/, ''));
  });

  it('offers topic buttons when the reply asks for them', async () => {
    getReply.mockResolvedValue(reply({ text: 'Anything else?', offerTopics: true }));
    openApp();
    send('I see');
    await replyLanded();
    expect(within(document.querySelector('.chat-message__topics')).getAllByRole('button')).toHaveLength(3);
  });

  it('locks sending and the back button while Alexander is typing', async () => {
    let answer;
    getReply.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    openApp();
    send('Hello');
    expect(screen.getByRole('button', { name: 'Send message' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Hello')).toBeTruthy(); // still in the chat
    await act(async () => answer(reply()));
    await replyLanded();
  });

  it('Edit takes the last question back into the box, dropping a reply still coming', async () => {
    openApp();
    send('Hello');
    await replyLanded();
    let answer;
    getReply.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    send('Tell me aboot your hrose');
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.queryByText('Tell me aboot your hrose')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Message' }).value).toBe('Tell me aboot your hrose');
    expect(screen.getByRole('button', { name: 'Send message' }).disabled).toBe(false);
    await act(async () => answer(reply({ text: 'Too late.' })));
    expect(screen.queryByText('Too late.')).toBeNull();
    // Only the newest question has Edit; taking back an answered one takes its reply too.
    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByText(/The oracle called him/)).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Message' }).value).toBe('Hello');
  });

  it('Read replies aloud reads each new reply as it arrives, not ones already shown', async () => {
    const spoken = [];
    window.SpeechSynthesisUtterance = function (words) {
      this.text = words;
    };
    window.speechSynthesis = { speak: (u) => spoken.push(u.text), cancel: () => {} };
    openApp();
    send('Hello');
    await replyLanded();
    expect(spoken).toEqual([]); // off to start

    flipSetting('Read replies aloud');
    expect(spoken).toEqual([]); // back from Settings: the reply already shown isn't read again
    getReply.mockResolvedValueOnce(reply({ text: 'I am **king**.' }));
    send('Who are you?');
    await replyLanded();
    await waitFor(() => expect(spoken).toEqual(['I am king.']));
    cleanup(); // while the fake voice is still there: leaving stops the reading
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  });

  it('Plain words is sent with each question, says when it needs an AI, and is remembered; no Simpler button on replies', async () => {
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Plain words' }));
    expect(screen.getByText(/Plain words needs an AI/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'sk-test' } });
    expect(screen.queryByText(/Plain words needs an AI/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    send('Hello');
    await replyLanded();
    expect(getReply.mock.calls.at(-1)[5]).toMatchObject({ plain: true });
    expect(sessionStorage.getItem('plainWords')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Simpler' })).toBeNull();
  });

  it('Debate mode is sent with each question, says when it needs an AI, and is remembered', async () => {
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Debate mode' }));
    expect(screen.getByText(/Debate mode needs an AI/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'sk-test' } });
    expect(screen.queryByText(/Debate mode needs an AI/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    send('Darius was the better king');
    await replyLanded();
    expect(getReply.mock.calls.at(-1)[5]).toEqual({ debate: true, plain: false, moment: 'any' });
    expect(sessionStorage.getItem('debateMode')).toBe('true');
  });

  it('a moment in his life is sent with each question when an AI can answer, and named above the chat', async () => {
    getSiteFeatures.mockResolvedValue({ builtIn: [], serverAi: true, debug: false });
    openApp();
    await waitFor(() => expect(getSiteFeatures).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: /Moment in his life/ }));
    fireEvent.click(screen.getByRole('option', { name: 'The night before Gaugamela, 331 BC' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    send('Are you afraid?');
    await replyLanded();
    expect(getReply.mock.calls.at(-1)[5]).toEqual({ debate: false, plain: false, moment: 'gaugamela' });
    expect(screen.getByText(/Speaking to Alexander at: The night before Gaugamela/)).toBeTruthy();
  });

  it('back starts a new chat once the reply is in', async () => {
    openApp();
    send('Hello');
    await replyLanded();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText(/The oracle called him/)).toBeTruthy();
    expect(JSON.parse(sessionStorage.getItem('chat'))).toEqual([]);
  });

  it('/chat with no chat goes back to Welcome', () => {
    openApp('/chat');
    expect(screen.getByText(/The oracle called him/)).toBeTruthy();
  });

  it('a reload keeps the chat, and a question left unanswered is answered', async () => {
    sessionStorage.setItem('chat', JSON.stringify([{ from: 'user', text: 'Still waiting?', sentAt: 1 }]));
    openApp('/chat');
    expect(screen.getByText('Still waiting?')).toBeTruthy();
    await replyLanded();
    expect(getReply).toHaveBeenCalledTimes(1);
    expect(screen.getByText('A royal answer.')).toBeTruthy();
  });
});

describe('Settings', () => {
  it('Student mode: asks for sourced replies, shows citations, and changes the disclaimer', async () => {
    getReply.mockResolvedValue(reply({ sources: ['Arrian, *Anabasis* 5.19'] }));
    openApp();
    flipSetting('Student mode');
    expect(screen.getByText(/only what the ancient sources record/)).toBeTruthy();
    send('Tell me about your horse');
    await replyLanded();
    expect(getReply.mock.calls[0][1]).toBe(true);
    expect(screen.getByText(/^Sources:/)).toBeTruthy();
    flipSetting('Student mode');
    expect(screen.queryByText(/^Sources:/)).toBeNull(); // citations only show while Student mode is on
  });

  it('message times can be hidden and shown again', async () => {
    openApp();
    send('Hello');
    await replyLanded();
    flipSetting('Show message times');
    expect(document.querySelector('time')).toBeNull();
    flipSetting('Show message times');
    expect(document.querySelectorAll('time')).toHaveLength(2);
  });

  it('pronunciation notes start off, and can be turned on and off again', async () => {
    getReply.mockResolvedValue(reply({ text: 'Hephaestion was my dearest friend.' }));
    openApp();
    send('Who was your best friend?');
    await replyLanded();
    expect(screen.queryByRole('list', { name: 'How to say the names' })).toBeNull();
    flipSetting('Pronunciation notes');
    expect(screen.getByRole('list', { name: 'How to say the names' })).toBeTruthy();
    flipSetting('Pronunciation notes');
    expect(screen.queryByRole('list', { name: 'How to say the names' })).toBeNull();
  });

  it('the display switches change the page and are remembered for the tab', () => {
    openApp();
    flipSetting('Dark mode');
    expect(document.documentElement.dataset.theme).toBe('dark');
    flipSetting('Reduce animations');
    flipSetting('Low detail');
    flipSetting('Reading-friendly font');
    flipSetting('High contrast');
    for (const name of ['reduce-motion', 'low-detail', 'readable-font', 'high-contrast']) expect(document.documentElement.classList.contains(name)).toBe(true);
    for (const key of ['darkMode', 'reduceMotion', 'lowDetail', 'readableFont', 'highContrast']) expect(sessionStorage.getItem(key)).toBe('true');
  });

  it('Text size makes the page bigger and is remembered for the tab', () => {
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: /Text size/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Larger' }));
    expect(document.documentElement.classList.contains('text-larger')).toBe(true);
    expect(sessionStorage.getItem('textSize')).toBe('larger');
    fireEvent.click(screen.getByRole('button', { name: /Text size/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Normal' }));
    expect(document.documentElement.className).not.toMatch(/text-large/);
  });

  it('starts from the device settings for dark mode and reduce motion', () => {
    window.matchMedia.mockImplementation((query) => ({ matches: true, media: query }));
    openApp();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
  });

  it('AI model and API key: sent with each question, remembered for the tab, and a blank key sends neither', async () => {
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: /AI model/ }));
    fireEvent.click(screen.getByRole('option', { name: 'ChatGPT (OpenAI)' }));
    const keyField = screen.getByLabelText('API key');
    expect(keyField.type).toBe('password');
    expect(keyField.placeholder).toBe('sk-…');
    fireEvent.change(keyField, { target: { value: '  sk-test  ' } });
    expect(screen.getByText(/only passed on to ChatGPT/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    send('Hello');
    await replyLanded();
    expect(getReply.mock.calls[0][2]).toEqual({ provider: 'chatgpt', apiKey: 'sk-test' });
    expect(sessionStorage.getItem('aiModel')).toBe('chatgpt');
    expect(sessionStorage.getItem('apiKey')).toBe('  sk-test  ');

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.change(screen.getByLabelText('API key'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    send('Again');
    await replyLanded();
    expect(getReply.mock.calls[1][2]).toBeNull();
  });

  it('Lite mode: names the smaller model of the AI that will answer, is sent with each question, and is remembered', async () => {
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByText(/to use Claude Haiku/)).toBeTruthy(); // no key yet: the site's own Claude answers
    fireEvent.click(screen.getByRole('button', { name: /AI model/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Gemini (Google)' }));
    expect(screen.getByText(/to use Claude Haiku/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'g-key' } });
    expect(screen.getByText(/to use Gemini Flash-Lite/)).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Lite mode' }));
    expect(screen.getByText(/Uses Gemini Flash-Lite and only the last few messages/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    send('Hello');
    await replyLanded();
    expect(getReply.mock.calls[0].slice(2, 4)).toEqual([{ provider: 'gemini', apiKey: 'g-key' }, true]);
    expect(sessionStorage.getItem('aiLite')).toBe('true');
  });

  it("the site's key: on to start with Gemini and Lite mode locked on, remembered, and off when another AI is picked", async () => {
    getSiteFeatures.mockResolvedValue({ builtIn: ['gemini'], debug: false });
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect((await screen.findByRole('switch', { name: "Use the site's key" })).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('button', { name: /AI model/ }).textContent).toContain('Gemini (Google)');
    expect(screen.queryByLabelText('API key')).toBeNull();
    const lite = screen.getByRole('switch', { name: 'Lite mode' });
    expect(lite.getAttribute('aria-checked')).toBe('true');
    expect(lite.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    send('Hello');
    await replyLanded();
    expect(getReply.mock.calls[0].slice(2, 4)).toEqual([{ provider: 'gemini', builtIn: true }, true]);
    expect(sessionStorage.getItem('useSiteKey')).toBe('true');
    expect(sessionStorage.getItem('aiLite')).toBe('false'); // the visitor's own Lite choice is kept for later

    // Another AI can't use the site's key, so picking one turns it off and frees Lite mode again.
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: /AI model/ }));
    fireEvent.click(screen.getByRole('option', { name: 'ChatGPT (OpenAI)' }));
    expect(screen.getByRole('switch', { name: "Use the site's key" }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('switch', { name: 'Lite mode' }).disabled).toBe(false);
    expect(screen.getByLabelText('API key')).toBeTruthy();

    // Turning it back on switches the AI to Gemini again.
    fireEvent.click(screen.getByRole('switch', { name: "Use the site's key" }));
    expect(screen.getByRole('button', { name: /AI model/ }).textContent).toContain('Gemini (Google)');
  });

  it("hides the site's key when the site has none", async () => {
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await waitFor(() => expect(getSiteFeatures).toHaveBeenCalled());
    expect(screen.queryByRole('switch', { name: "Use the site's key" })).toBeNull();
  });

  it('Debug mode is hidden when the server has no key in .env, and stays off even if it was left on', async () => {
    sessionStorage.setItem('debugMode', 'true');
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await waitFor(() => expect(getSiteFeatures).toHaveBeenCalled());
    expect(screen.queryByRole('region', { name: 'Debug' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    send('Hello');
    await replyLanded();
    expect(getReply.mock.calls[0][4]).toBe(false);
    expect(getServerStatus).not.toHaveBeenCalled();
  });

  it('Debug mode is off to start: nothing is checked, logged or asked for', async () => {
    getSiteFeatures.mockResolvedValue({ builtIn: [], debug: true });
    openApp();
    send('Hello');
    await replyLanded();
    expect(getReply.mock.calls[0][4]).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect((await screen.findByRole('switch', { name: 'Debug mode' })).getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByText('Log')).toBeNull();
    expect(getServerStatus).not.toHaveBeenCalled();
  });

  it('Debug mode: shows the server status, logs questions, replies and settings, and labels where each reply came from', async () => {
    getReply.mockResolvedValue(reply({
      debug: { origin: 'predicted', detail: 'greeting', steps: ['dialogue.json: no match'], serverMs: 4, totalMs: 1004 },
    }));
    getSiteFeatures.mockResolvedValue({ builtIn: ['gemini'], debug: true });
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(await screen.findByRole('switch', { name: 'Debug mode' }));
    expect(await screen.findByText('Online · 12 ms')).toBeTruthy();
    expect(screen.getByText('gemini')).toBeTruthy(); // the site's keys
    expect(screen.getByText('Server online (12 ms)')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(screen.getByText(/^darkMode: (true → false|false → true)$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    send('Hello');
    await replyLanded();
    expect(getReply.mock.calls[0][4]).toBe(true);
    expect(screen.getByText('Written · predicted · greeting')).toBeTruthy(); // under the bubble

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const log = screen.getByRole('list', { name: /Debug log/ });
    expect(within(log).getByText(/^Asked "Hello"/)).toBeTruthy();
    expect(within(log).getByText('dialogue.json: no match')).toBeTruthy();
    expect(within(log).getByText('Written · predicted · greeting (1004 ms, server 4 ms)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('list', { name: /Debug log/ })).toBeNull();
  });

  it('groups the settings under titled sections', () => {
    openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const groups = { Appearance: ['Dark mode', 'Low detail'], Accessibility: ['Reduce animations', 'Reading-friendly font', 'High contrast', 'Pronunciation notes'], Chat: ['Student mode', 'Plain words', 'Debate mode', 'Show message times'], AI: ['Lite mode'] };
    for (const [title, switches] of Object.entries(groups)) {
      const region = screen.getByRole('region', { name: title });
      expect(within(region).getAllByRole('switch').map((el) => el.closest('label').textContent)).toEqual(switches);
    }
    expect(within(screen.getByRole('region', { name: 'AI' })).getByLabelText('API key')).toBeTruthy();
  });

  it('closing Settings keeps the chat', async () => {
    openApp();
    send('Hello');
    await replyLanded();
    flipSetting('Dark mode');
    expect(screen.getByText('Hello')).toBeTruthy();
    expect(screen.getByText('A royal answer.')).toBeTruthy();
  });
});

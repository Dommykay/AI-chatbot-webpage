/** @file ChatPage: new replies are announced to screen readers once, as plain text. */
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ChatPage, { IDLE_MS } from './ChatPage.jsx';

const chat = [
  { from: 'user', text: 'Hello', sentAt: 1 },
  { from: 'bot', text: 'Greetings, I am **Alexander**.', sentAt: 2 },
];

/**
 * Renders the chat page and returns its screen-reader announcement area.
 * @param {object} props ChatPage props to use.
 * @returns {HTMLElement} The polite live region.
 */
function announcer(props) {
  const { container } = render(
    <MemoryRouter>
      <ChatPage messages={chat} isTyping={false} onSend={vi.fn()} onBack={vi.fn()} onSettings={vi.fn()} {...props} />
    </MemoryRouter>,
  );
  return container.querySelector('[aria-live="polite"]');
}

describe('ChatPage', () => {
  it("reads out Alexander's new reply, without the formatting marks", () => {
    expect(announcer().textContent).toBe('Alexander says: Greetings, I am Alexander.');
  });

  it('stays quiet about replies already shown before opening Settings', () => {
    expect(announcer({ animateFrom: 2 }).textContent).toBe('');
  });

  it('says nothing while the newest message is the question', () => {
    expect(announcer({ messages: chat.slice(0, 1), isTyping: true }).textContent).toBe('');
  });

  it('shows a split reply as one bubble per part, with the name on the first and Copy (of the whole reply) on the last', () => {
    const split = [chat[0], { from: 'bot', text: 'First part. Second part.', parts: ['First part.', 'Second part.'], sentAt: 2 }];
    announcer({ messages: split });
    const bubbles = document.querySelectorAll('.chat-message--bot');
    expect([...bubbles].map((b) => b.querySelector('p').textContent)).toEqual(['First part.', 'Second part.']);
    expect(bubbles[0].textContent).toContain('Alexander');
    expect(bubbles[1].querySelector('.chat-message__author')).toBeNull();
    expect(bubbles[0].querySelector('[aria-label="Copy"]')).toBeNull();
    expect(bubbles[1].querySelector('[aria-label="Copy"]')).not.toBeNull();
  });

  it('offers one topic by the box after a quiet spell, sent only when pressed', () => {
    vi.useFakeTimers();
    const onSend = vi.fn();
    render(
      <MemoryRouter>
        <ChatPage messages={chat} isTyping={false} onSend={onSend} onBack={vi.fn()} onSettings={vi.fn()} />
      </MemoryRouter>,
    );
    act(() => vi.advanceTimersByTime(IDLE_MS - 1000));
    expect(document.querySelector('.chat__nudge')).toBeNull();
    act(() => vi.advanceTimersByTime(1000));
    expect(onSend).not.toHaveBeenCalled();
    const button = document.querySelector('.chat__nudge button');
    fireEvent.click(button);
    expect(onSend).toHaveBeenCalledWith(expect.stringMatching(/\S/));
    vi.useRealTimers();
  });
});

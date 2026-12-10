/** @file ChatPage: new replies are announced to screen readers once, as plain text. */
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ChatPage from './ChatPage.jsx';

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
});

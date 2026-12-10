/** @file One chat bubble: author, formatting, typing dots, sources, topic buttons and the sent time. */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ChatMessage from './ChatMessage.jsx';

describe('ChatMessage', () => {
  it('shows Alexander as the author of bot replies, with formatting', () => {
    const { container } = render(<ChatMessage from="bot">I am **king**.</ChatMessage>);
    expect(screen.getByText('Alexander')).toBeTruthy();
    expect(container.querySelector('strong').textContent).toBe('king');
  });

  it("shows the user's text exactly as typed, with no author", () => {
    const { container } = render(<ChatMessage from="user">I am **bold**</ChatMessage>);
    expect(container.querySelector('strong')).toBeNull();
    expect(screen.getByText('I am **bold**')).toBeTruthy();
    expect(screen.queryByText('Alexander')).toBeNull();
  });

  it('shows typing dots with a label for screen readers', () => {
    render(<ChatMessage from="bot" typing />);
    expect(screen.getByRole('status', { name: 'Alexander is typing' })).toBeTruthy();
  });

  it('lists sources under the reply', () => {
    render(<ChatMessage from="bot" sources={['Arrian, *Anabasis* 5.19', 'Plutarch, *Life* 6']}>Text.</ChatMessage>);
    expect(screen.getByText(/^Sources: Arrian,/).textContent).toBe('Sources: Arrian, Anabasis 5.19; Plutarch, Life 6');
  });

  it('shows topic buttons that ask the topic when clicked', () => {
    const onTopic = vi.fn();
    render(<ChatMessage from="bot" topics={['Who was Darius?', 'Tell me about your horse']} onTopic={onTopic}>Anything else?</ChatMessage>);
    fireEvent.click(screen.getByRole('button', { name: /Who was Darius/ }));
    expect(onTopic).toHaveBeenCalledWith('Who was Darius?');
  });

  it('shows no topic buttons without a handler for them', () => {
    render(<ChatMessage from="bot" topics={['Who was Darius?']}>Hi.</ChatMessage>);
    expect(screen.queryByRole('button', { name: /Who was Darius/ })).toBeNull();
  });

  it('copies bot replies without formatting markers and announces success', async () => {
    const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    try {
      render(<ChatMessage from="bot">I am **king** and *wise*.</ChatMessage>);
      fireEvent.click(screen.getByRole('button', { name: 'Copy reply' }));
      expect(await screen.findByText('Copied')).toBeTruthy();
      expect(writeText).toHaveBeenCalledWith('I am king and wise.');
    } finally {
      if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
      else delete navigator.clipboard;
    }
  });

  it('does not show a copy button on user messages', () => {
    render(<ChatMessage from="user">Hello.</ChatMessage>);
    expect(screen.queryByRole('button', { name: 'Copy reply' })).toBeNull();
  });

  it('shows when it was sent, as a machine-readable time', () => {
    const sentAt = new Date(2026, 11, 8, 14, 5).getTime();
    const { container } = render(<ChatMessage from="user" sentAt={sentAt}>Hi</ChatMessage>);
    const time = container.querySelector('time');
    expect(time.getAttribute('datetime')).toBe(new Date(sentAt).toISOString());
    expect(time.textContent).toMatch(/2:05|14:05/);
  });

  it('shows no time when there is none', () => {
    const { container } = render(<ChatMessage from="user">Hi</ChatMessage>);
    expect(container.querySelector('time')).toBeNull();
  });

  it('grows from the typing dots into the reply', () => {
    const { rerender, container } = render(<ChatMessage from="bot" typing />);
    rerender(<ChatMessage from="bot">Here I am.</ChatMessage>);
    expect(container.firstChild.animate).toHaveBeenCalled();
  });

  it('does not grow when Reduce animations is on', () => {
    document.documentElement.classList.add('reduce-motion');
    Element.prototype.animate.mockClear();
    const { rerender } = render(<ChatMessage from="bot" typing />);
    rerender(<ChatMessage from="bot">Here I am.</ChatMessage>);
    expect(Element.prototype.animate).not.toHaveBeenCalled();
  });
});

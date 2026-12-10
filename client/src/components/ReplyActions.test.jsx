/** @file The buttons under a reply: Copy puts the plain text on the clipboard and says so. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ReplyActions from './ReplyActions.jsx';
import { plainText } from '../utils/plainText.js';

describe('plainText', () => {
  it('drops the bold and italic marks', () => {
    expect(plainText('I am **king** of *Asia*.')).toBe('I am king of Asia.');
  });
});

describe('ReplyActions', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete navigator.clipboard;
  });

  it('copies the reply without its marks, shows "Copied", then goes back to "Copy"', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ReplyActions text="I am **king**." />);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy' })));
    expect(writeText).toHaveBeenCalledWith('I am king.');
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Reply copied');

    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
  });

  it('reads the reply aloud without its marks, and stops when pressed again', () => {
    const spoken = [];
    window.SpeechSynthesisUtterance = function (words) {
      this.text = words;
    };
    window.speechSynthesis = {
      speak: (u) => spoken.push(u),
      cancel: () => spoken.forEach((u) => u.onend?.()),
    };
    render(<ReplyActions text="I am **king**." />);
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    expect(spoken[0].text).toBe('I am king.');
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.getByRole('button', { name: 'Listen' })).toBeTruthy();
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  });

  it('with autoListen, starts reading by itself once it appears (Read replies aloud)', () => {
    const spoken = [];
    window.SpeechSynthesisUtterance = function (words) {
      this.text = words;
    };
    window.speechSynthesis = { speak: (u) => spoken.push(u), cancel: () => {} };
    const { unmount } = render(<ReplyActions text="I am **king**." autoListen />);
    expect(spoken.map((u) => u.text)).toEqual(['I am king.']);
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    unmount(); // while the fake voice is still there: leaving stops the reading
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  });

  it('offers no Listen button where the browser cannot speak', () => {
    render(<ReplyActions text="Hi." />);
    expect(screen.queryByRole('button', { name: 'Listen' })).toBeNull();
  });
});

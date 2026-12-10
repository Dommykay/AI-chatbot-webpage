/** @file The buttons under a reply: Copy puts the plain text on the clipboard and says so. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ReplyActions from './ReplyActions.jsx';
import { plainText } from './plainText.js';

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
});

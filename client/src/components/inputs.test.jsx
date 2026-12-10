/** @file The small controls: message box, switch, buttons and the disclaimer line. */
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import MessageInput from './MessageInput.jsx';
import Switch from './Switch.jsx';
import SuggestionButton from './SuggestionButton.jsx';
import BackButton from './BackButton.jsx';
import SettingsButton from './SettingsButton.jsx';
import Disclaimer from './Disclaimer.jsx';

/**
 * Types into the message box and presses Send.
 * @param {string} text What to type.
 */
function send(text) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
}

describe('MessageInput', () => {
  it('sends the trimmed text and clears the box', () => {
    const onSend = vi.fn();
    render(<MessageInput onSend={onSend} />);
    send('  Hello there  ');
    expect(onSend).toHaveBeenCalledWith('Hello there');
    expect(screen.getByRole('textbox', { name: 'Message' }).value).toBe('');
  });

  it('says Send in words on the button, not only with the pigeon', () => {
    render(<MessageInput />);
    expect(screen.getByRole('button', { name: 'Send message' }).textContent).toBe('Send');
  });

  it('Speak fills the box from the microphone, after anything typed, and does not send it', () => {
    let session;
    window.SpeechRecognition = function () {
      session = this;
      this.start = vi.fn();
      this.stop = () => this.onend();
      this.abort = vi.fn();
    };
    const onSend = vi.fn();
    render(<MessageInput onSend={onSend} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), { target: { value: 'Tell me' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speak' }));
    act(() => session.onresult({ results: [[{ transcript: 'about your horse' }]] }));
    expect(screen.getByRole('textbox', { name: 'Message' }).value).toBe('Tell me about your horse');
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.getByRole('button', { name: 'Speak' })).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
    delete window.SpeechRecognition;
  });

  it('offers no Speak button where the browser cannot listen', () => {
    render(<MessageInput />);
    expect(screen.queryByRole('button', { name: 'Speak' })).toBeNull();
  });

  it('does not send an empty message', () => {
    const onSend = vi.fn();
    render(<MessageInput onSend={onSend} />);
    send('   ');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('does not send while locked, and keeps the text', () => {
    const onSend = vi.fn();
    render(<MessageInput onSend={onSend} disabled />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Wait' } });
    fireEvent.submit(screen.getByRole('textbox').closest('form'));
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox').value).toBe('Wait');
    expect(screen.getByRole('button', { name: 'Send message' }).disabled).toBe(true);
  });
});

describe('Switch', () => {
  it('shows its state and reports the opposite when clicked', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Switch label="Dark mode" checked={false} onChange={onChange} />);
    const toggle = screen.getByRole('switch', { name: 'Dark mode' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
    rerender(<Switch label="Dark mode" checked onChange={onChange} />);
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });
});

describe('buttons', () => {
  it('suggestion, back and settings buttons report clicks', () => {
    const onClick = vi.fn();
    render(
      <>
        <SuggestionButton number={1} onClick={onClick}>Who was Darius?</SuggestionButton>
        <BackButton onClick={onClick} />
        <SettingsButton onClick={onClick} />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Who was Darius/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(onClick).toHaveBeenCalledTimes(3);
  });
});

describe('Disclaimer', () => {
  it('says how far to trust the answers in each mode', () => {
    const { rerender } = render(<Disclaimer studentMode={false} />);
    expect(screen.getByText(/Not a historical source/)).toBeTruthy();
    rerender(<Disclaimer studentMode />);
    expect(screen.getByText(/only what the ancient sources record/)).toBeTruthy();
  });
});

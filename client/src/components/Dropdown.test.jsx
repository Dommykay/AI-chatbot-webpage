/** @file Dropdown: the Settings AI picker, used by mouse and by keyboard like a <select>. */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Dropdown from './Dropdown.jsx';

const OPTIONS = [
  { value: 'claude', label: 'Claude' },
  { value: 'chatgpt', label: 'ChatGPT' },
  { value: 'gemini', label: 'Gemini' },
];

/**
 * Renders a dropdown with Claude chosen.
 * @returns {import('vitest').Mock} The onChange spy.
 */
function renderDropdown() {
  const onChange = vi.fn();
  render(<Dropdown label="AI model" value="claude" options={OPTIONS} onChange={onChange} />);
  return onChange;
}

/** @returns {HTMLElement} The button that opens the list. */
const button = () => screen.getByRole('button', { name: /AI model/ });

describe('Dropdown', () => {
  it('shows the chosen option, closed to start', () => {
    renderDropdown();
    expect(button().textContent).toBe('Claude');
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('opens on click, marks the chosen option, and reports a clicked one', () => {
    const onChange = renderDropdown();
    fireEvent.click(button());
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('option', { name: 'Claude' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('option', { name: 'Gemini' }));
    expect(onChange).toHaveBeenCalledWith('gemini');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('works from the keyboard: arrows to open and move, Enter to choose, focus back on the button', () => {
    const onChange = renderDropdown();
    fireEvent.keyDown(button(), { key: 'ArrowDown' });
    const list = screen.getByRole('listbox');
    expect(document.activeElement).toBe(list);
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'ArrowDown' }); // stops at the last option
    expect(document.getElementById(list.getAttribute('aria-activedescendant')).textContent).toBe('Gemini');
    fireEvent.keyDown(list, { key: 'Home' });
    fireEvent.keyDown(list, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('claude');
    expect(document.activeElement).toBe(button());
  });

  it('Escape or a click elsewhere closes it without choosing', () => {
    const onChange = renderDropdown();
    fireEvent.click(button());
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(button());
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});

/** @file useOverflow: the edge fades of the chat list and the Settings groups switch on only while the area overflows. */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import SettingsPage from '../pages/SettingsPage.jsx';

/**
 * Makes an element report a content height and a visible height, as a browser would.
 * @param {HTMLElement} el The scrolling area.
 * @param {number} scrollHeight Height of everything inside it.
 * @param {number} clientHeight Height that fits on screen.
 */
function setHeights(el, scrollHeight, clientHeight) {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: scrollHeight });
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: clientHeight });
}

describe('useOverflow (Settings groups)', () => {
  it('shows the fades while the groups are taller than their area, and hides them once they fit', () => {
    const noop = () => {};
    render(
      <MemoryRouter>
        <SettingsPage aiModel="claude" apiKey="" onAiModelChange={noop} onApiKeyChange={noop} onAiLiteChange={noop} onBack={noop} />
      </MemoryRouter>,
    );
    const groups = document.querySelector('.settings__groups');
    const viewport = () => document.querySelector('.settings__viewport');
    expect(viewport().classList.contains('settings__viewport--overflowing')).toBe(false);

    setHeights(groups, 900, 600);
    fireEvent.scroll(groups);
    expect(viewport().classList.contains('settings__viewport--overflowing')).toBe(true);

    setHeights(groups, 600, 600);
    fireEvent.scroll(groups);
    expect(viewport().classList.contains('settings__viewport--overflowing')).toBe(false);
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy();
  });
});

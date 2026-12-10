/** @file Welcome: has a short bio and can start from a museum object (?object=id). */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import WelcomePage from './WelcomePage.jsx';
import { MUSEUM_OBJECTS } from '../museumObjects.js';

/**
 * Renders Welcome at an address.
 * @param {string} [path='/'] The address, e.g. with ?object=coin.
 * @returns {import('vitest').Mock} The onAsk stand-in.
 */
function openWelcome(path = '/') {
  const onAsk = vi.fn();
  render(
    <MemoryRouter initialEntries={[path]}>
      <WelcomePage onAsk={onAsk} onSettings={vi.fn()} />
    </MemoryRouter>,
  );
  return onAsk;
}

describe('WelcomePage', () => {
  it('has a bio of Alexander to open', () => {
    openWelcome();
    expect(screen.queryByText(/356–323 BC/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Who was Alexander?', expanded: false }));
    expect(screen.getByText(/356–323 BC/)).toBeTruthy();
  });

  it('an object link shows the object with its credit, and Ask about this starts the chat from it', () => {
    const onAsk = openWelcome('/?object=coin');
    const coin = MUSEUM_OBJECTS.find((object) => object.id === 'coin');
    expect(screen.getByRole('img', { name: coin.alt })).toBeTruthy();
    expect(screen.getByRole('link', { name: coin.credit }).href).toBe(coin.page);
    fireEvent.click(screen.getByRole('button', { name: /Ask about this/ }));
    expect(onAsk).toHaveBeenCalledWith(coin.question, 'coin');
  });

  it('objects can be picked from the list (fading in), and an unknown object shows the usual questions', async () => {
    openWelcome('/?object=nonsense');
    expect(screen.queryByRole('button', { name: /Ask about this/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Who was Alexander?' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start from a museum object' }));
    expect(screen.queryByText(/356–323 BC/)).toBeNull(); // one panel at a time
    fireEvent.click(screen.getByRole('button', { name: 'The Azara herm' }));
    expect(await screen.findByRole('button', { name: /Ask about this: What did you look like/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to questions' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Ask about this/ })).toBeNull());
  });
});

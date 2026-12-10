/** @file The side-by-side ancient accounts: closed to start, then one card per source. */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AccountsPanel from './AccountsPanel.jsx';

const accounts = {
  event: 'The Gordian knot',
  accounts: [
    { source: 'Arrian, *Anabasis* 2.3', says: 'Two versions.' },
    { source: 'Curtius, *Histories* 3.1', says: 'He cut it.' },
  ],
};

describe('AccountsPanel', () => {
  it('opens to show each source and what it says, and closes again', () => {
    render(<AccountsPanel accounts={accounts} />);
    const button = screen.getByRole('button', { name: 'Compare the ancient accounts' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    const panel = screen.getByRole('region', { name: /The Gordian knot/ });
    expect([...panel.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Arrian, Anabasis 2.3', 'Curtius, Histories 3.1']);
    expect(panel.querySelector('em').textContent).toBe('Anabasis');
    fireEvent.click(screen.getByRole('button', { name: 'Hide the ancient accounts' }));
    expect(screen.queryByRole('region')).toBeNull();
  });
});

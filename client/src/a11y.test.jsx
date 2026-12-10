/**
 * @file Automated accessibility check (axe-core, WCAG 2.2 A and AA rules) on Welcome, a chat with a sourced reply, and
 * Settings. jsdom can't measure colour, so contrast is checked in a real browser instead (see issue #36).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import axe from 'axe-core';
import App from './App.jsx';
import { getReply, getSiteFeatures } from './services/chatApi.js';

vi.mock('./services/chatApi.js', () => ({ getReply: vi.fn(), getSiteFeatures: vi.fn(), getServerStatus: vi.fn() }));

/**
 * Runs axe on the page and lists what fails, one line per rule.
 * @returns {Promise<string[]>} Failing rules with the elements they failed on; empty when all pass.
 */
async function violations() {
  const result = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

beforeEach(() => {
  getSiteFeatures.mockResolvedValue({ builtIn: [], serverAi: false, debug: false });
  getReply.mockResolvedValue({
    text: 'Most writers say I **cut** it.',
    sources: [{ title: 'Arrian, *Anabasis* 2.3' }],
    factStatus: 'uncertain_or_disputed',
    accounts: { event: 'The Gordian knot', accounts: [{ source: 'Arrian', says: 'Two versions.' }, { source: 'Plutarch', says: 'Cut.' }] },
    understood: true,
  });
});

describe('accessibility', () => {
  it('Welcome (on a museum object), a chat and Settings pass the WCAG A/AA rules axe can check', async () => {
    sessionStorage.setItem('studentMode', 'true'); // so the reply shows its sources, label and accounts panel
    render(
      <MemoryRouter initialEntries={['/?object=coin']}>
        <App />
      </MemoryRouter>,
    );
    expect(await violations()).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: /Ask about this/ }));
    await waitFor(() => screen.getByRole('button', { name: 'Compare the ancient accounts' }), { timeout: 3000 });
    fireEvent.click(screen.getByRole('button', { name: 'Compare the ancient accounts' }));
    expect(await violations()).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(await violations()).toEqual([]);
  });
});

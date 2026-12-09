/** @file The Settings screen's own wiring: which switches explain themselves on hover. */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import SettingsPage from './SettingsPage.jsx';

/** Stands in for the handlers App passes; these tests never flip anything. */
function ignore() {}

/** Shows Settings with everything off and no AI key. */
function renderSettings() {
  render(
    <SettingsPage
      reduceMotion={false}
      onReduceMotionChange={ignore}
      darkMode={false}
      onDarkModeChange={ignore}
      lowDetail={false}
      onLowDetailChange={ignore}
      readableFont={false}
      onReadableFontChange={ignore}
      studentMode={false}
      onStudentModeChange={ignore}
      showTimestamps
      onShowTimestampsChange={ignore}
      aiModel="claude"
      onAiModelChange={ignore}
      apiKey=""
      onApiKeyChange={ignore}
      aiLite={false}
      onAiLiteChange={ignore}
      onBack={ignore}
    />,
  );
}

describe('SettingsPage hover text', () => {
  it.each([
    ['Low detail', /runs faster on older devices/],
    ['Reading-friendly font', /easy to read/],
    ['Student mode', /ancient writers recorded/],
  ])('%s says what it does, to the mouse and to screen readers', (label, hint) => {
    renderSettings();
    const toggle = screen.getByRole('switch', { name: label });
    expect(toggle.closest('label').title).toMatch(hint);
    expect(toggle.getAttribute('aria-description')).toMatch(hint);
  });

  it('leaves switches whose names are clear without any', () => {
    renderSettings();
    for (const label of ['Dark mode', 'Reduce animations']) {
      expect(screen.getByRole('switch', { name: label }).closest('label').hasAttribute('title')).toBe(false);
    }
  });
});

import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';

/**
 * Colour contrast in a real browser (jsdom has no colours, so a11y.test.jsx can't check it).
 * Requirement Q17: text at least 4.5:1 (3:1 if large) in light and dark mode, 7:1 (4.5:1 if large) in High contrast.
 */

/** axe-core's browser build, injected into each page. */
const AXE_PATH = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** Every colour scheme a visitor can pick. */
const THEMES = [
  { name: 'light', dark: false, highContrast: false },
  { name: 'dark', dark: true, highContrast: false },
  { name: 'light high contrast', dark: false, highContrast: true },
  { name: 'dark high contrast', dark: true, highContrast: true },
];

/**
 * A Student mode chat with every kind of text a reply can show: sources, a reliability label, topic buttons, times.
 * @param {{ dark: boolean, highContrast: boolean }} theme
 */
function seedChat({ dark, highContrast }) {
  const now = Date.now();
  sessionStorage.setItem('chat', JSON.stringify([
    { from: 'user', text: 'Did you cut the Gordian knot?', sentAt: now - 60000 },
    { from: 'bot', text: 'Some say I **cut** it with my sword; others that I pulled out the pin.', sources: ['Arrian, *Anabasis* 2.3', 'Plutarch, *Life of Alexander* 18'], factStatus: 'uncertain_or_disputed', sentAt: now - 50000 },
    { from: 'user', text: 'asdfgh', sentAt: now - 40000 },
    { from: 'bot', text: 'My scribes kept orders and marches, not that.', understood: false, topics: ['How did you die?', 'Did you fight elephants?', 'Do you have any regrets?'], sentAt: now - 30000 },
  ]));
  for (const [key, value] of [['studentMode', true], ['darkMode', dark], ['highContrast', highContrast], ['reduceMotion', true]]) {
    sessionStorage.setItem(key, String(value));
  }
}

/**
 * Runs axe's contrast rules on the page. Text axe can't judge (it sits near the edge-fade overlays) is measured
 * here instead, from its colour and the backgrounds behind it.
 * @param {boolean} highContrast Whether to hold text to the High contrast target.
 * @returns {Promise<{ violations: string[], lowest: number }>} What failed, and the lowest contrast measured by hand.
 */
function checkContrast(highContrast) {
  /** @param {string} css An rgb()/rgba() colour. */
  const parse = (css) => { const n = css.match(/[\d.]+/g).map(Number); return { rgb: n.slice(0, 3), alpha: n[3] ?? 1 }; };
  /** @param {number[]} rgb Relative luminance, as WCAG defines it. */
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** @param {Element} el Contrast of an element's text against the backgrounds behind it. */
  const ratio = (el) => {
    const layers = [];
    for (let node = el; node; node = node.parentElement) {
      const bg = parse(getComputedStyle(node).backgroundColor);
      if (bg.alpha > 0) layers.unshift(bg);
      if (bg.alpha >= 1) break;
    }
    let behind = [255, 255, 255];
    for (const layer of layers) behind = behind.map((v, i) => v * (1 - layer.alpha) + layer.rgb[i] * layer.alpha);
    const text = parse(getComputedStyle(el).color);
    const front = text.rgb.map((v, i) => v * text.alpha + behind[i] * (1 - text.alpha));
    const [light, dark] = [luminance(front), luminance(behind)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
  };
  /** @param {Element} el Large text (24px, or 18.66px bold) has a lower target. */
  const isLarge = (el) => {
    const style = getComputedStyle(el);
    return parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
  };

  const rules = highContrast ? ['color-contrast', 'color-contrast-enhanced'] : ['color-contrast'];
  return window.axe.run(document, { runOnly: rules }).then((result) => {
    const violations = result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
    let lowest = Infinity;
    for (const node of result.incomplete.flatMap((v) => v.nodes)) {
      const el = document.querySelector(node.target[0]);
      const measured = ratio(el);
      const target = highContrast ? (isLarge(el) ? 4.5 : 7) : (isLarge(el) ? 3 : 4.5);
      lowest = Math.min(lowest, measured);
      if (measured < target) violations.push(`measured ${measured.toFixed(2)}:1 < ${target}:1: ${node.target.join(' ')}`);
    }
    return { violations, lowest };
  });
}

for (const theme of THEMES) {
  test(`text contrast passes on every page in ${theme.name} mode`, async ({ page }) => {
    await page.addInitScript(seedChat, theme);
    const pages = [
      { name: 'Welcome', open: () => page.goto('/') },
      { name: 'Chat', open: () => page.goto('/chat') },
      { name: 'Settings', open: () => page.getByRole('button', { name: 'Settings' }).click() },
    ];
    for (const { name, open } of pages) {
      await open();
      await page.getByRole('main').waitFor();
      await page.waitForTimeout(300);
      if (!(await page.evaluate(() => Boolean(window.axe)))) await page.addScriptTag({ path: AXE_PATH });
      const { violations } = await page.evaluate(checkContrast, theme.highContrast);
      expect(violations, `${name} (${theme.name})`).toEqual([]);
    }
  });
}

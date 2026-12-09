/**
 * @file Runs before every test file: fills in browser features jsdom doesn't have, and resets the page between tests.
 */
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// Device settings (reduce motion, dark mode): "no preference" unless a test says otherwise.
window.matchMedia = vi.fn((query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));

// jsdom doesn't lay pages out, so animation, scrolling and resize watching do nothing here.
Element.prototype.animate = vi.fn(() => ({ onfinish: null, oncancel: null, cancel() {} }));
Element.prototype.scrollIntoView = vi.fn();
Element.prototype.scrollTo = vi.fn();
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  document.documentElement.className = '';
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

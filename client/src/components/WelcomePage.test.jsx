/** @file Welcome: says plainly what to do and that it's free, and has a short bio of Alexander. */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import WelcomePage from './WelcomePage.jsx';

describe('WelcomePage', () => {
  it("tells first-time visitors what to do and that it's free, with a bio of Alexander to open", () => {
    render(<WelcomePage onAsk={vi.fn()} onSettings={vi.fn()} />);
    expect(screen.getByText(/Free, no sign-up/).textContent).toContain('press Send');
    expect(screen.getByText('Who was Alexander?').tagName).toBe('SUMMARY');
    expect(screen.getByText(/356–323 BC/)).toBeTruthy();
  });
});

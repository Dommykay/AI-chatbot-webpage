/** @file **bold** and *italic* become real elements, and text can never become HTML. */
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import RichText from './RichText.jsx';

/**
 * The HTML RichText produces for some text.
 * @param {string} text Text with ** and * marks.
 * @returns {string} innerHTML of a wrapper.
 */
const html = (text) => render(<p><RichText text={text} /></p>).container.firstChild.innerHTML;

describe('RichText', () => {
  it('makes **bold** and *italic*, hiding the marks', () => {
    expect(html('I am **Alexander** of *Macedon*.')).toBe('I am <strong>Alexander</strong> of <em>Macedon</em>.');
  });

  it('leaves plain text alone', () => {
    expect(html('Just words.')).toBe('Just words.');
  });

  it('shows unclosed or empty marks as typed', () => {
    expect(html('5 * 3 = 15')).toBe('5 * 3 = 15');
    expect(html('a ** b')).toBe('a ** b');
  });

  it('never turns text into HTML, even inside marks', () => {
    expect(html('<img src=x onerror=alert(1)> **<b>hi</b>**')).toBe('&lt;img src=x onerror=alert(1)&gt; <strong>&lt;b&gt;hi&lt;/b&gt;</strong>');
  });
});

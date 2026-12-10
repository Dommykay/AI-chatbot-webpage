/**
 * @file Highlights the word being read aloud (Listen / Read replies aloud). The browser reports where it is in the spoken
 * text (a character position); this finds that word in the reply's bubbles on screen and marks it with the CSS Custom
 * Highlight API, so nothing in the page is re-rendered or wrapped. Where the browser lacks that API, or its voice doesn't
 * report word positions (some online voices), reading works as before, just without the highlight.
 */

/** The highlight's name, styled by ::highlight(spoken-word) in components.css. */
const HIGHLIGHT_NAME = 'spoken-word';

/**
 * Where a word in a reply sits on screen.
 * @typedef {object} WordSpot
 * @property {number} startNode Which text piece the word starts in.
 * @property {number} startOffset Where in that piece.
 * @property {number} endNode Which text piece it ends in.
 * @property {number} endOffset Where in that piece (just after the word).
 */

/**
 * Finds a spoken word in the text shown on screen. The two can differ in spacing (a reply split into bubbles loses the
 * space between them) but not in letters (the spoken text is the reply with its ** and * marks left out, which is what
 * the bubbles show), so this counts only the non-space characters.
 * @param {string[]} pieces The text shown, in order, in pieces (the page's text nodes).
 * @param {string} spoken The text being read aloud.
 * @param {number} charIndex Where the word starts in `spoken` (from the browser's boundary event).
 * @param {number} [charLength] How long it is; some browsers don't say, so then it runs to the next space.
 * @returns {WordSpot | null} Where it is, or null if it can't be found.
 */
export function locateWord(pieces, spoken, charIndex, charLength) {
  const length = charLength || spoken.slice(charIndex).match(/^\S*/)[0].length;
  const before = spoken.slice(0, charIndex).replace(/\s/g, '').length;
  const letters = spoken.slice(charIndex, charIndex + length).replace(/\s/g, '').length;
  if (letters === 0) return null;
  let seen = 0;
  let start = null;
  for (let node = 0; node < pieces.length; node += 1) {
    const piece = pieces[node];
    for (let offset = 0; offset < piece.length; offset += 1) {
      if (/\s/.test(piece[offset])) continue;
      if (seen === before) start = { startNode: node, startOffset: offset };
      seen += 1;
      if (start && seen === before + letters) return { ...start, endNode: node, endOffset: offset + 1 };
    }
  }
  return null;
}

/**
 * Whether this browser can highlight text without changing the page.
 * @returns {boolean}
 */
function canHighlight() {
  return typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
}

/**
 * Marks the word being read in a reply's bubbles.
 * @param {Element[]} textElements The reply's text paragraphs, one per bubble, in order.
 * @param {string} spoken The text being read aloud.
 * @param {number} charIndex Where the word starts in it.
 * @param {number} [charLength] Its length, if the browser says.
 */
export function highlightWord(textElements, spoken, charIndex, charLength) {
  if (!canHighlight()) return;
  const nodes = textElements.flatMap((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walker.nextNode()) found.push(walker.currentNode);
    return found;
  });
  const spot = locateWord(nodes.map((node) => node.data), spoken, charIndex, charLength);
  if (!spot) return;
  const range = new Range();
  range.setStart(nodes[spot.startNode], spot.startOffset);
  range.setEnd(nodes[spot.endNode], spot.endOffset);
  CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(range));
}

/** Removes the highlight (reading finished or stopped). */
export function clearHighlight() {
  if (canHighlight()) CSS.highlights.delete(HIGHLIGHT_NAME);
}

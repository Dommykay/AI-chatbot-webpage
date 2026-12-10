/**
 * @file Splitting a reply into chat bubbles, so long answers arrive as several short messages (shorter on phones).
 */

/**
 * Splits a reply into chat bubbles at sentence boundaries, packing sentences together while they fit.
 * A single sentence longer than the limit still gets its own bubble.
 * @param {string} text The full reply.
 * @param {'desktop' | 'mobile'} [device='desktop'] Bubbles are at most 130 characters on mobile, 210 on desktop.
 * @returns {string[]} The bubbles, in order.
 */
function buildBubbles(text, device = 'desktop') {
  const maxBubbleLength = device === 'mobile' ? 130 : 210;
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
  const bubbles = [];
  let currentBubble = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    let candidate;

    if (currentBubble) {
      candidate = currentBubble + ' ' + sentence;
    } else {
      candidate = sentence;
    }

    if (candidate.length <= maxBubbleLength) {
      currentBubble = candidate;
    } else {
      if (currentBubble) bubbles.push(currentBubble);
      currentBubble = sentence;
    }
  }

  if (currentBubble) {
    bubbles.push(currentBubble);
  }

  return bubbles;
}

module.exports = { buildBubbles };

/**
 * One message in the conversation.
 * @typedef {object} Message
 * @property {'user' | 'bot'} from Who sent it.
 * @property {string} text What it says.
 */

/**
 * Get Alexander's reply to the conversation so far from the backend (POST /api/chat).
 * Waits at least 1 second, and never rejects: errors come back as a reply the user can read.
 * @param {Message[]} messages The conversation, with the new question last.
 * @returns {Promise<string>} The reply text.
 */
export async function getReply(messages) {
  const history = messages.slice(0, -1);
  const message = messages[messages.length - 1].text;
  // Wait at least this long so a fast reply still feels considered, not instant.
  const minDelay = new Promise((resolve) => setTimeout(resolve, 1000));
  try {
    const [res] = await Promise.all([fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history }),
    }), minDelay]);
    const data = await res.json();
    if (!res.ok) return data.error || 'Something went wrong. Please try again.';
    // shortcut: the server splits the reply into several bubbles; we show them as one until the UI supports multiple.
    return data.messages.join(' ');
  } catch {
    await minDelay;
    return 'The oracle cannot be reached right now. Please try again in a moment.';
  }
}

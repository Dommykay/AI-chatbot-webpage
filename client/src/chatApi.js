/**
 * One message in the conversation.
 * @typedef {object} Message
 * @property {'user' | 'bot'} from Who sent it.
 * @property {string} text What it says. Bot text may use **bold** and *italic*.
 * @property {string[]} [sources] Citations for a bot reply (Student mode only).
 * @property {Embed | null} [embed] Audio or video shown under a bot reply (never in Student mode).
 */

/**
 * Media shown under a bot reply.
 * @typedef {object} Embed
 * @property {'audio' | 'video' | 'spotify'} kind Which player to show.
 * @property {string} [src] Audio/video file URL (only upload.wikimedia.org is played).
 * @property {string} [id] Spotify track id (22 letters and digits), for kind 'spotify'.
 * @property {string} title What it is, shown under the player.
 * @property {string} [credit] Author and licence, as the licence requires (audio/video).
 * @property {string} [page] Where the file and its licence are described (audio/video).
 */

/**
 * Get Alexander's reply to the conversation so far from the backend (POST /api/chat).
 * Waits at least 1 second, and never rejects: errors come back as a reply the user can read.
 * @param {Message[]} messages The conversation, with the new question last.
 * @param {boolean} [studentMode=false] Ask for sourced replies only, with citations (sent as `learnerMode`).
 * @returns {Promise<{ text: string, sources: string[], embed: Embed | null }>} The reply text, its citations (empty outside Student mode) and any media.
 */
export async function getReply(messages, studentMode = false) {
  const history = messages.slice(0, -1);
  const message = messages[messages.length - 1].text;
  // Wait at least this long so a fast reply still feels considered, not instant.
  const minDelay = new Promise((resolve) => setTimeout(resolve, 1000));
  try {
    const [res] = await Promise.all([fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, learnerMode: studentMode }),
    }), minDelay]);
    const data = await res.json();
    if (!res.ok) return { text: data.error || 'Something went wrong. Please try again.', sources: [], embed: null };
    // shortcut: the server splits the reply into several bubbles; we show them as one until the UI supports multiple.
    const text = data.messages.join(' ');
    const sources = (data.sources || []).map((source) => source.title);
    return { text, sources, embed: data.embed || null };
  } catch {
    await minDelay;
    return { text: 'The oracle cannot be reached right now. Please try again in a moment.', sources: [], embed: null };
  }
}

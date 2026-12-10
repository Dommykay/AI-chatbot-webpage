/** @file Whether the browser can read text aloud by itself, shared by Listen (ReplyActions) and Settings. */

/**
 * Whether this browser can read text aloud by itself (no outside service), so Listen is only offered where it works.
 * @returns {boolean}
 */
export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

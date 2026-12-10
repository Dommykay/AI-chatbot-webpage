/**
 * @file The AIs a visitor can pick in Settings to answer questions the written replies don't cover.
 * Ids must match server/llmReply.js PROVIDERS, which picks the exact model for each.
 */

/**
 * One AI in the Settings dropdown.
 * @typedef {object} AiModel
 * @property {'claude' | 'chatgpt' | 'gemini'} value Id sent to the server as `ai.provider`.
 * @property {string} label Name shown in the dropdown.
 * @property {string} keyHint How that company's keys start, shown as the key field's placeholder.
 * @property {string} liteLabel The smaller, cheaper model Lite mode uses instead (server/llmReply.js `liteModel`).
 */

/** @type {AiModel[]} Claude first: it's the default, and the AI the site uses with its own key. */
export const AI_MODELS = [
  { value: 'claude', label: 'Claude (Anthropic)', keyHint: 'sk-ant-…', liteLabel: 'Claude Haiku' },
  { value: 'chatgpt', label: 'ChatGPT (OpenAI)', keyHint: 'sk-…', liteLabel: 'GPT-6 Luna' },
  { value: 'gemini', label: 'Gemini (Google)', keyHint: 'AIza…', liteLabel: 'Gemini Flash-Lite' },
];

/** The AI the site's own key is for: "Use the site's key" in Settings switches to it, with Lite mode forced on. */
export const SITE_KEY_AI = 'gemini';

/**
 * Finds an AI by id, falling back to the default (e.g. for an id saved by an older version of the page).
 * @param {string} value An AiModel value.
 * @returns {AiModel}
 */
export function findAiModel(value) {
  return AI_MODELS.find((model) => model.value === value) || AI_MODELS[0];
}

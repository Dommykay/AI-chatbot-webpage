/**
 * @file Alexander's reply to a chat message: the scripted dialogue first, then a predicted reply, then the AI, then the
 * fallback. Debug mode notes each step it tried.
 */
const profanity = require('../services/profanityService');
const { loadJSON, ACCOUNTS, MOMENTS } = require('../services/dataService');
const { USE_PREDICTED_REPLIES, getPredictedReply } = require('../services/predictedService');
const {
  getLlmReply,
  aiProviders,
  SERVER_HAS_AI_KEY,
  SITE_KEY_WAIT,
  siteKeyTooSoon,
  readVisitorAi,
  visitorKeyProblem,
} = require('../services/aiService');
const { DEBUG_ALLOWED } = require('../services/debugService');
const { normalizeInput, findDialogueMatch } = require('../services/dialogueService');
const { buildBubbles } = require('../services/bubbleService');

/**
 * POST /api/chat: Alexander's reply to a message.
 * Body: `{ message, history?, device?, learnerMode?, ai?, aiLite?, plain?, debate?, scenario?, moment? }`; only `message` is required. `ai` is the
 * visitor's own `{ provider, apiKey }` from Settings (see readVisitorAi), `aiLite: true` asks for its smaller model; `plain: true` (Settings'
 * Plain words) and `debate: true` (Debate mode) send everything to the AI, told to answer in simple words or to challenge the visitor, when there is one (otherwise the written replies answer as usual);
 * `moment` (an id from client/src/data/moments.json) does the same, with the AI speaking from that point in his life; a key that AI turns down gets an explanation (`keyProblem: true`).
 * `debug: true` (the page's Debug mode, only on a server with the right DEBUG_KEY in .env) adds `debug: { origin, detail, steps, serverMs }`: where the reply came from and what was tried first.
 * Responds with `{ messages: string[], timestamp, portraitMood, factStatus, sources, suggestedReplies, ... }`,
 * from the matching dialogue node, a predicted reply or the fallback.
 * In Student mode a disputed predicted topic adds `accounts: { event, accounts: [{ source, says }] }` (data/accounts.json).
 * Text may contain **bold** and *italic*; a predicted reply may add `embed` (`{ kind: 'audio' | 'video', src, title, credit, page }` or `{ kind: 'spotify', id, title }`, never with learnerMode). 400 if the message is empty, 500 if the data can't be read.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function postChat(req, res) {
  const started = Date.now();
  // Debug mode: notes on each step, sent back with the reply. Off by default, so normal replies do no extra work.
  const debugOn = DEBUG_ALLOWED && req.body?.debug === true;
  const steps = [];
  /**
   * Notes a step for the debug log (only in Debug mode).
   * @param {string} text What happened.
   */
  const note = (text) => {
    if (debugOn) steps.push(text);
  };
  /**
   * Sends a reply, with where it came from when Debug mode asked.
   * @param {object} body The reply.
   * @param {'dialogue' | 'predicted' | 'ai' | 'notice' | 'fallback'} origin Which step answered: 'ai' is the AI, the rest are written replies.
   * @param {string} [detail] Which node, topic or model.
   */
  const reply = (body, origin, detail = '') =>
    res.json(debugOn ? { ...body, debug: { origin, detail, steps, serverMs: Date.now() - started } } : body);
  try {
    const {
      message,
      history = [],
      device = 'desktop',
      learnerMode: learnerModeSent,
      scenario = null,
      moment = null
    } = req.body;
    const learnerMode = learnerModeSent === true; // only a real true, so "yes" or "false" can't switch Student mode on
    const visitorAi = readVisitorAi(req.body.ai);
    // Settings' Lite mode: a smaller, cheaper model. Always on with the site's key, to keep its cost down.
    const aiLite = req.body.aiLite === true || Boolean(visitorAi?.builtIn);
    const aiOn = Boolean(getLlmReply) && (SERVER_HAS_AI_KEY || Boolean(visitorAi));
    // What the page asked of this reply (llmReply.js ReplyOptions); these need the AI, so the written replies are skipped.
    const plain = req.body.plain === true;
    const debate = req.body.debate === true;
    // A moment in his life: only an id from moments.json counts, so the page can't put its own words in the AI's instructions.
    const momentPrompt = MOMENTS.find((entry) => entry.id === moment)?.prompt || '';
    const aiOptions = { ...(plain && { plain }), ...(debate && { debate }), ...(momentPrompt && { moment: momentPrompt }) };
    // Plain words, Debate mode and a moment need the AI (written replies are fixed, can't argue, and speak as the older
    // Alexander), so they skip the written replies when there is one; without, those answer as usual.
    const onlyAi = (plain || debate || Boolean(momentPrompt)) && aiOn;
    const aiOnlyBecause = [plain && 'Plain words', debate && 'Debate mode', momentPrompt && 'A moment in his life'].filter(Boolean).join(', ');
  if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Please enter a message before sending.' });
    }

    // Swearing is scolded in playful mode, and left out of the matching so the question underneath is still found.
    const swore = profanity.isProfane(message);
    const scolding = swore && !learnerMode;
    const matchMessage = profanity.withoutProfanity(message);
    const matchHistory = Array.isArray(history)
      ? history.map((entry) => (entry && typeof entry.text === 'string' ? { ...entry, text: profanity.withoutProfanity(entry.text) } : entry))
      : [];
    const onlySwearing = !matchMessage; // nothing left to answer, so skip straight to the fallback

    const cleanedMessage = normalizeInput(matchMessage);
    const dialogue = loadJSON('dialogue.json');
    const sources = loadJSON('sources.json');
    const timestamp = new Date().toISOString();

    if (onlyAi) note(`${aiOnlyBecause}: straight to the AI`);

    const matchedNode = onlySwearing || onlyAi ? null : findDialogueMatch(cleanedMessage, dialogue);
    note(swore ? `Swearing found${learnerMode ? ' (ignored in Student mode)' : ', so Alexander scolds'}` : 'No swearing');
    if (!onlyAi) note(matchedNode ? 'dialogue.json: matched' : 'dialogue.json: no match');

    if (matchedNode) {
      const baseText = Array.isArray(matchedNode.messages)
        ? matchedNode.messages.join(' ')
        : matchedNode.text || '';

      const followUp = matchedNode.followUpQuestion || 'Would you like to hear more?';
      const answerText = `${baseText} ${followUp}`.trim();
      const combinedText = scolding ? profanity.scold(answerText) : answerText;

      const nodeSources = Array.isArray(matchedNode.sourceIds)
        ? matchedNode.sourceIds.map((id) => sources[id]).filter(Boolean)
        : [];

      return reply({
        messages: buildBubbles(combinedText, device),
        timestamp,
        portraitMood: matchedNode.portraitMood || 'composed',
        factStatus: matchedNode.factStatus || 'historical_record',
        sourceTraditions: matchedNode.sourceTraditions || [],
        pronunciations: matchedNode.pronunciations || [],
        artifact: matchedNode.artifact || null,
        sources: learnerMode ? nodeSources : [],
        suggestedReplies: matchedNode.suggestedReplies || [],
        context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
      }, 'dialogue', Object.keys(dialogue).find((id) => dialogue[id] === matchedNode));
    }
    // ---- Predicted replies: only used when dialogue.json had no match ----
    let predicted = null;
    if (USE_PREDICTED_REPLIES && getPredictedReply && !onlySwearing && !onlyAi) {
      try {
        predicted = getPredictedReply(matchMessage, matchHistory, learnerMode); // learnerMode = the Student mode switch
      } catch (err) {
        console.error('Predicted replies failed:', err.message); // carry on to the fallback
        note(`Predicted replies failed: ${err.message}`);
      }
    }
    if (onlyAi) note('Written replies skipped');
    else if (!USE_PREDICTED_REPLIES) note('Predicted replies: switched off');
    else note(predicted ? `Predicted replies: matched "${predicted.id}"` : 'Predicted replies: no match');
    // A stand-in like "that's all I'll say on that" gives way to the AI when it's on, since the AI can say more.
    if (predicted && predicted.preferAi && aiOn) {
      note('Predicted reply gives way to the AI');
      predicted = null;
    }

    if (predicted) {
      return reply({
        messages: buildBubbles(scolding ? profanity.scold(predicted.reply, predicted.rebuke) : predicted.reply, device),
        timestamp,
        portraitMood: predicted.mood,
        factStatus: predicted.factStatus || 'uncertain_or_disputed',
        sourceTraditions: [],
        pronunciations: [],
        artifact: null,
        sources: (predicted.sources || []).map((title) => ({ title })), // same { title } shape as sources.json
        embed: learnerMode ? null : predicted.embed || null, // media is for fun, so Student mode never gets it
        offerTopics: Boolean(predicted.offerTopics), // e.g. after "I see": the page adds random topic buttons
        // Student mode, on a disputed topic: each ancient writer's version, for the side-by-side panel.
        ...(learnerMode && ACCOUNTS[predicted.id] && { accounts: ACCOUNTS[predicted.id] }),
        suggestedReplies: predicted.followUps,
        context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
      }, 'predicted', predicted.id);
    }

    // Nothing matched: ask the AI. In Student mode it cites sources and declines anything they don't record.
    // It gets the message as written, swearing included, and scolds it itself (llmReply.js PLAY_RULES).
    // Any failure (no network, refusal, bad output) falls through to the fallback below.
    // Which AI answers and on whose key, for the debug log: the visitor's choice, or the server's own Claude.
    const aiProvider = visitorAi ? visitorAi.provider : 'claude';
    const aiModel = aiProviders[aiProvider]?.[aiLite ? 'liteModel' : 'model'] || aiProvider;
    const aiKeySource = visitorAi ? (visitorAi.builtIn ? "site's key" : 'own key') : "server's key";
    const aiDetail = `${aiProviders[aiProvider]?.label || aiProvider} · ${aiModel} · ${aiKeySource}${aiLite ? ' · lite' : ''}`;
    if (!aiOn) note('AI: not available (no key)');
    if (aiOn) {
      // A notice in place of the AI's answer: asking the site's AI too soon, or a key the AI turned down.
      let notice = null;
      let isKeyProblem = false;
      if (visitorAi?.builtIn && siteKeyTooSoon(req.ip)) notice = SITE_KEY_WAIT;
      else try {
        const aiStarted = Date.now();
        const ai = await getLlmReply(message, history, learnerMode, visitorAi, aiLite, aiOptions);
        for (const failure of ai.failed || []) note(`AI model failed, trying the next: ${failure}`);
        note(`AI answered in ${Date.now() - aiStarted} ms${ai.model ? ` with ${ai.model}` : ''}${ai.recognisedTopic ? '' : " (didn't recognise the topic)"}`);
        return reply({
          messages: buildBubbles(ai.reply, device),
          timestamp,
          portraitMood: ai.mood,
          factStatus: ai.sources.length ? 'historical_record' : 'uncertain_or_disputed',
          sourceTraditions: [],
          pronunciations: [],
          artifact: null,
          sources: ai.sources.map((title) => ({ title })),
          embed: null,
          understood: ai.recognisedTopic, // false counts towards the topic buttons, like the fallback
          suggestedReplies: [],
          context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
        }, 'ai', ai.model ? aiDetail.replace(aiModel, ai.model) : aiDetail); // the model that actually answered
      } catch (err) {
        console.error('AI reply failed:', err.message); // the message never contains the key
        note(`AI failed: ${err.message}`);
        // The visitor's own key was turned down: say so, rather than the usual "I don't know" fallback.
        notice = visitorAi && visitorKeyProblem(err, visitorAi);
        isKeyProblem = Boolean(notice);
      }
      if (notice) {
        if (!isKeyProblem) note("Site's key asked again within 5 seconds");
        return reply({
          messages: buildBubbles(notice, device),
          timestamp,
          portraitMood: 'thoughtful',
          factStatus: 'uncertain_or_disputed',
          sourceTraditions: [],
          pronunciations: [],
          artifact: null,
          sources: [],
          embed: null,
          understood: true, // not the visitor's question at fault, so no topic buttons
          ...(isKeyProblem && { keyProblem: true }),
          suggestedReplies: [],
          context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
        }, 'notice', isKeyProblem ? `key problem · ${aiDetail}` : "site's key rate limit");
      }
    }
    const fallbackNode = dialogue.fallback || {};
    const fallbackText = Array.isArray(fallbackNode.messages)
      ? fallbackNode.messages.join(' ')
      : fallbackNode.text ||
        "My scribes kept orders and marches, not every rumor—and I won't guess where the ink runs dry.";
    const fallbackBody = scolding ? profanity.onlyRebuke() : fallbackText;
    return reply({
      messages: buildBubbles(fallbackBody, device),
      timestamp,
      portraitMood: fallbackNode.portraitMood || 'thoughtful',
      factStatus: fallbackNode.factStatus || 'uncertain_or_disputed',
      sourceTraditions: fallbackNode.sourceTraditions || [],
      pronunciations: fallbackNode.pronunciations || [],
      artifact: null,
      sources: [],
      understood: false, // the client offers topic buttons after several of these in a row
      suggestedReplies: fallbackNode.suggestedReplies || [
        'Ask about Gaugamela',
        'Compare Arrian and Plutarch',
        'View a historical object'
      ],
      context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
    }, 'fallback', scolding ? 'rebuke only' : '');
  } catch (err) {
    console.error('Chat request failed:', err.message);
    return res.status(500).json({ error: 'Unable to process chat request right now.', ...(debugOn && { debug: { origin: 'error', detail: err.message, steps, serverMs: Date.now() - started } }) });
  }
}

module.exports = { postChat };

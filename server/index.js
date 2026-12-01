const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3002;
app.use(cors());
app.use(express.json());
function loadJSON(filename) {
  const filePath = path.join(__dirname, 'data', filename);
  const rawData = fs.readFileSync(filePath, 'utf-8'); 
  return JSON.parse(rawData);
}
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Alexander chatbot backend is up and running' });
});

app.get('/api/dialogue/start', (req, res) => {
  try {
    const dialogue = loadJSON('dialogue.json');
    res.json(dialogue.start);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load starting dialogue' });
  }
});
app.get('/api/sources', (req, res) => {
  try {
    const sources = loadJSON('sources.json');
    res.json(sources);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load sources' });
  }
});

function normalizeInput(text) {
  return text
    .toLowerCase()
    .replace(/([a-z])\1{2,}/g, '$1$1') 
    .replace(/\bph/g, 'f') 
    .replace(/ae|oe/g, 'e')              
    .replace(/y/g, 'i')                  
    .replace(/\bpt/g, 't')
    .replace(/[^a-z0-9\s]/g, ' ') 
    .replace(/\s+/g, ' ')
    .trim();
}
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
function findDialogueMatch(normalizedMessage, dialogue) {
  for (const [nodeId, node] of Object.entries(dialogue)) {
    if (nodeId === 'start' || nodeId === 'fallback') continue;
    const keywords = Array.isArray(node.keywords) ? node.keywords : [nodeId];
    const matched = keywords.some((keyword) => {
      const cleanKeyword = normalizeInput(String(keyword));
      return cleanKeyword && normalizedMessage.includes(cleanKeyword);
    });
    if (matched) return node;
  }
  return null;
}
app.post('/api/chat', async (req, res) => {
  try {
    const {
      message,
      history = [],
      device = 'desktop',
      learnerMode = false,
      scenario = null,
      moment = null
    } = req.body;
  if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Please enter a message before sending.' });
    }

    const cleanedMessage = normalizeInput(message);
    const dialogue = loadJSON('dialogue.json');
    const sources = loadJSON('sources.json');
    const timestamp = new Date().toISOString();

    const matchedNode = findDialogueMatch(cleanedMessage, dialogue);

    if (matchedNode) {
      const baseText = Array.isArray(matchedNode.messages)
        ? matchedNode.messages.join(' ')
        : matchedNode.text || '';

      const followUp = matchedNode.followUpQuestion || 'Would you like to hear more?';
      const combinedText = `${baseText} ${followUp}`.trim();

      const nodeSources = Array.isArray(matchedNode.sourceIds)
        ? matchedNode.sourceIds.map((id) => sources[id]).filter(Boolean)
        : [];

      return res.json({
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
      });
    }
    if (process.env.LLM_API_KEY) {
    }
    const fallbackNode = dialogue.fallback || {};
    const fallbackBody = Array.isArray(fallbackNode.messages)
      ? fallbackNode.messages.join(' ')
      : fallbackNode.text ||
        "My scribes kept orders and marches, not every rumor—and I won't guess where the ink runs dry. Would you like to hear more?"
    return res.json({
      messages: buildBubbles(fallbackBody, device),
      timestamp,
      portraitMood: fallbackNode.portraitMood || 'thoughtful',
      factStatus: fallbackNode.factStatus || 'uncertain_or_disputed',
      sourceTraditions: fallbackNode.sourceTraditions || [],
      pronunciations: fallbackNode.pronunciations || [],
      artifact: null,
      sources: [],
      suggestedReplies: fallbackNode.suggestedReplies || [
        'Ask about Gaugamela',
        'Compare Arrian and Plutarch',
        'View a historical object'
      ],
      context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Unable to process chat request right now.' });
  }
});

// The two pages Express serves, each its own HTML file. Settings is a sub-page inside each.
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.get('/', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
app.get('/chat', (req, res) => res.sendFile(path.join(clientDist, 'chat.html')));
app.use(express.static(clientDist)); // the pages' JS, CSS and images

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

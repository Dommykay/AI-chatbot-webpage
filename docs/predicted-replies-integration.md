# Adding predicted replies to the backend, one piece at a time

Two rules:
- **One small pull request per step.** Each step leaves the chatbot working exactly as before, until step 5.
- **Before every push**, run `node tests/checkData.js` and check that the server still starts.

Nothing here needs a new npm package.

## Where the files go

Copy them next to `index.js`, keeping the folders:

```
index.js                       ← the team's file (only changed in steps 4 and 5)
data/
  dialogue.json                ← the team's (don't touch)
  sources.json                 ← the team's (don't touch)
  predictedQuestions.json      ← NEW
  predictedResponses.json      ← NEW
  synonyms.json                ← NEW
  stopWords.json               ← NEW
matching/                      ← NEW folder
tests/                         ← NEW folder
```

## The same git commands for every step

```bash
git checkout main
git pull                                    # get everyone's latest work first
git checkout -b predicted/step-1-data       # new branch, named after the step

# ... copy in ONLY that step's files ...

node tests/checkData.js                     # (from step 3 onwards)
node index.js                               # does the server still start? Ctrl+C to stop

git add <only that step's files>
git commit -m "Add predicted replies data files"
git push -u origin predicted/step-1-data
```

Then open a pull request on GitHub, get a teammate to look at it, and merge it. Start the next step from an updated `main`.

---

## Step 1: data files (nothing uses them yet)

```bash
git add data/predictedQuestions.json data/predictedResponses.json data/synonyms.json data/stopWords.json
git commit -m "Add predicted replies data files"
```

**Risk: none.** No code reads these files yet.

## Step 2: helper tools (still not used)

```bash
git add matching/textTools.js matching/typoTools.js matching/settings.js
git commit -m "Add text and typo helpers for predicted replies"
```

**Risk: none.** `index.js` doesn't load them yet.

## Step 3: matching logic and tests

```bash
git add matching/ tests/
git commit -m "Add predicted reply matching and tests"
```

Before pushing, run `node tests/checkData.js`. It must say **All good ✓**.

**Risk: none.** `index.js` still doesn't load anything from `matching/`.

## Step 4: connect it to index.js, switched OFF

This is the only step that touches `index.js`, and the switch starts off, so behaviour doesn't change.

**4a. Near the top of `index.js`**, under the other `require` lines, add:

```js
// ---- Predicted replies ----
// OFF unless you start the server with USE_PREDICTED_REPLIES=true
const USE_PREDICTED_REPLIES = process.env.USE_PREDICTED_REPLIES === 'true';

// Loaded safely: if anything in matching/ is broken, the chatbot keeps working without it
let getPredictedReply = null;
try {
  ({ getPredictedReply } = require('./matching/predictedReply'));
} catch (err) {
  console.error('Predicted replies not loaded:', err.message);
}
```

**4b. In `app.post('/api/chat', ...)`**, find the end of the `if (matchedNode) { ... }` block and this line just after it:

```js
    if (process.env.LLM_API_KEY) {
```

Paste this **just before** that line:

```js
    // ---- Predicted replies: only used when dialogue.json had no match ----
    let predicted = null;
    if (USE_PREDICTED_REPLIES && getPredictedReply) {
      try {
        predicted = getPredictedReply(message, history);
      } catch (err) {
        console.error('Predicted replies failed:', err.message); // carry on to the fallback
      }
    }

    if (predicted) {
      return res.json({
        messages: buildBubbles(predicted.reply, device),
        timestamp,
        portraitMood: predicted.mood,
        factStatus: 'uncertain_or_disputed',
        sourceTraditions: [],
        pronunciations: [],
        artifact: null,
        sources: [],
        suggestedReplies: predicted.followUps,
        context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
      });
    }
```

The response has exactly the same shape as the team's other replies, so the frontend doesn't need to change.

**Test it.** First check that nothing changed with the switch OFF:

```bash
node index.js
curl -X POST http://localhost:3002/api/chat -H "Content-Type: application/json" -d '{"message":"how r u doing"}'
```

You should get the usual fallback reply. Then stop the server and turn the switch ON:

```bash
USE_PREDICTED_REPLIES=true node index.js
curl -X POST http://localhost:3002/api/chat -H "Content-Type: application/json" -d '{"message":"how r u doing"}'
```

Now you should get "Dead for over two thousand years…".

```bash
git add index.js
git commit -m "Connect predicted replies behind a switch (off by default)"
```

## Step 5: turn it on for everyone

Once the team has tried it, change one line in `index.js`:

```js
const USE_PREDICTED_REPLIES = process.env.USE_PREDICTED_REPLIES !== 'false';
```

It's now ON by default. If something goes wrong, anyone can switch it off with
`USE_PREDICTED_REPLIES=false node index.js`, without undoing any code.

---

## Things to check with the team

- **History format.** `matching/conversation.js` expects `history` items like `{ role: 'user', text: '...' }`. It also accepts `sender` instead of `role`, and `content` or `message` instead of `text`. If the frontend sends something else, change the two small functions in that file.
- **Order.** Right now `dialogue.json` gets the first chance to answer and predicted replies get the second, so they only replace what used to be the fallback answer. If the team prefers it the other way round, move the block from step 4b above `findDialogueMatch`.
- **`portraitMood` and `factStatus`.** Every predicted reply uses `composed` or `thoughtful`, which are the moods `index.js` already uses. `factStatus` is set to `uncertain_or_disputed` because these answers are character voice, not history. Ask the frontend person whether they'd like a new status such as `character_voice`.

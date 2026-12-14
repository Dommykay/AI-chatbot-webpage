# Demo video script (6 minutes, 16:9, two presenters)

Brief: a 6-minute video of the completed application and its key interactions. It must not run over 6:00, and a much shorter video may not give enough evidence, so aim for close to 6:00.

- **Part 1, 0:00–3:00: Dom.** Windows laptop, ultrawide monitor, Galaxy Fold 5. Covers chatting and the responsive layout.
- **Part 2, 3:00–6:00: Daniel.** MacBook, iPhone. Covers Student mode, accessibility, the AI and the museum objects.

Each presenter records their own part, and the two are joined in editing.

## Before recording (both)

- Use the same site for both parts: the deployed address, or the server running with `server/.env` loaded (`npm --prefix server start`) so the Gemini site key works. Restart it if it has been running since before 12 Dec, 15:33.
- `server/.env` must contain `USE_PREDICTED_REPLIES=true`, or the written replies are off: the scripted questions, music, video, sources and side-by-side accounts won't appear.
- Make sure the phones can reach that address.
- Export both parts at 1920×1080 so they join cleanly.
- Clear the chat between sections: go back to the Welcome page and ask again.
- Record each section on its own, so a slow AI reply only costs one take.

### Dom

- Windows scaling 100%, Chrome zoom 100%, Chrome in full screen (F11). This gives a 1920×1080 page, so the full temple shows. At 125% or more the page is under 900 px tall and the roof is hidden.
- Fold 5: use Samsung's built-in screen recorder. In editing, place the clip as a portrait video beside or over the laptop footage.
- Ultrawide: film it with a phone for about 8 seconds. A screen recording would show as a thin letterboxed strip.
- iPad 2: test it first. Its browser (Safari 9) is probably too old to run the site and will show a blank page. If so, leave it out.

### Daniel

- Use Chrome in full screen, with zoom at 100%.
- MacBook screens are 16:10, so a full-screen recording gets thin black bars at the sides in a 16:9 video. That's fine. Don't crop it to 16:9, because cropping cuts off the roof and steps.
- Check how many pillars show. A 14-inch MacBook Pro (1512 px wide) shows three per side. A 13- or 15-inch MacBook Air (1470 px) shows one per side, because the full temple needs more than 1475 px. Either is fine, but know which one you will get.
- Check that the Mac has a voice for "Read replies aloud".
- iPhone: use the built-in screen recording (Control Centre). Place it beside or over the Mac footage in editing, like the Fold.
- Have `<site address>/?object=mosaic` ready to open on the iPhone (for example, as a bookmark).
- Try the AI section once beforehand. Its replies change each time and its speed depends on the Gemini quota.

## Part 1: Dom (0:00–3:00)

| Time      | Shown                   | What happens                                                                                                                                                                                                        | Say                                                                                                                            |
| --------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 0:00–0:25 | Laptop                  | Welcome page with the full temple: roof, sun, three pillars per side, steps. Ask **"What was your horse called?"**                                                                                                  | "This is Alexander the Great, as a chatbot inside a Greek temple."                                                             |
| 0:25–1:20 | Laptop                  | The typing dots turn into the reply, split into bubbles. Ask **"What music do you like?"**: a music player appears under the reply. Ask **"What do you think of phones?"** Then show **Edit** on the last question. | "Modern topics are played for laughs: phones are glowing tablets." "Visitors can take their last question back and change it." |
| 1:20–1:35 | Laptop                  | Say **"I see"**: topic buttons appear in the reply. Tap one.                                                                                                                                                        | "When the conversation stalls, he offers something new to talk about."                                                         |
| 1:35–2:15 | Laptop                  | Press F11 to leave full screen. Drag the window narrower, slowly: one pillar per side at 1475 px, then the phone layout at 699 px. Drag it shorter than 900 px: the roof and steps go and the pillars stay.         | "The layout adapts to any screen size."                                                                                        |
| 2:15–2:35 | Ultrawide clip          | Phone footage of the full temple stretched across the ultrawide monitor.                                                                                                                                            | "…and on a 3440-pixel-wide monitor."                                                                                           |
| 2:35–3:00 | Fold clip beside laptop | Start a chat on the cover screen, then unfold. The layout changes live and the chat stays.                                                                                                                          | "On a folding phone it changes as you unfold it, without losing the chat. Over to Daniel."                                     |

## Part 2: Daniel (3:00–6:00)

| Time      | Shown                      | What happens                                                                                                                                                                                                         | Say                                                                                                                                                    |
| --------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 3:00–3:55 | MacBook                    | Click the gear: Settings slides in. Turn on **Student mode** and ask **"Did you really cut the Gordian knot?"** Point out the "Disputed or uncertain" label, the sources, and open **Compare the ancient accounts**. | "For learning, Student mode only says what the ancient sources record, or declines. It allows me to view every account and compare them."              |
| 3:55–4:45 | MacBook                    | Turn on **Dark mode**, then **High contrast**. Set **Text size** to Larger and turn on the **reading-friendly font**. Turn on **Read replies aloud** and ask something: each word is highlighted as it is spoken.    | "Accessibility settings for different needs."                                                                                                          |
| 4:45–5:25 | MacBook                    | Open **Settings → AI**. Ask something that isn't in the written replies: **"What would you make of the Roman Empire?"** Then turn on **Moment in his life**, pick Gaugamela, and ask **"How do you feel?"**          | "Visitors can choose Claude, ChatGPT or Gemini with their own key." If the AI is slow, keep talking: after 30 seconds the page shows a fallback reply. |
| 5:25–5:50 | iPhone clip beside MacBook | Open `/?object=mosaic` on the iPhone. The page opens on the Alexander Mosaic. Tap **Ask about this**.                                                                                                                | "A link on a museum label starts a conversation about the object."                                                                                     |
| 5:50–6:00 | MacBook                    | Turn on **Debate mode** and say **"You were a tyrant."** End on his reply.                                                                                                                                           | "And he'll argue with you, too."                                                                                                                       |

For a written-reply alternative to the last row, ask **"What is your favourite food?"**, then **"tell me more"**. That gives the same reply every time.

If either part runs short, add one more interaction rather than stopping early. A good one is **Pronunciation notes** (Settings → Accessibility): Alexander's first use of a hard name gets an explanation under the reply.

The scripted written-reply questions (horse, music, phones, "I see", Gordian knot, favourite food) were checked against the matcher, so they give the same answer each time. The AI sections (4:45 and 5:50) can vary.

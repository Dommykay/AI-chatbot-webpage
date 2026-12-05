// STUDENT MODE: swaps a reply for its sourced version.
//
// Each response in predictedResponses.json may have a `student` block:
//   { reply, sources: ["Arrian, Anabasis 1.15", ...], factStatus?, followUps?, mood? }
// Its reply only says what those sources record. Replies without one (phones, cars, advice...)
// are things the sources never recorded, so student mode answers with NOT_RECORDED instead.

/**
 * Said in student mode when the sources record nothing on the topic, so Alexander declines instead of inventing.
 * @type {{ reply: string, followUps: string[], mood: string, factStatus: string, sources: string[] }}
 */
const NOT_RECORDED = {
  reply:
    'That lies beyond my time, and beyond anything the ancient writers recorded about me, so I *will not invent an answer*. Ask me about my life, my companions or my campaigns instead.',
  followUps: ['What was your greatest battle?', 'Tell me about your horse'],
  mood: 'thoughtful',
  factStatus: 'not_recorded',
  sources: [],
};

/**
 * The student-mode version of a reply: the sourced `student` block, or NOT_RECORDED when there is none.
 * Missing followUps and mood are taken from the normal reply.
 * @param {{ id: string, reply: string, followUps: string[], mood: string, student: object | null }} response From getResponse.
 * @returns {{ id: string, reply: string, followUps: string[], mood: string, factStatus: string, sources: string[] }}
 */
function forStudents(response) {
  if (!response.student) return { id: response.id, ...NOT_RECORDED };
  const student = response.student;
  return {
    id: response.id,
    reply: student.reply,
    followUps: student.followUps || response.followUps,
    mood: student.mood || response.mood,
    factStatus: student.factStatus || 'historical_record',
    sources: student.sources,
    offerTopics: response.offerTopics,
  };
}

module.exports = { forStudents, NOT_RECORDED };

const ReviewResult = require('../models/reviewResult');
const Deck = require('../models/deck');

async function saveReviewResult({ userId, deckId, cardId, result, sessionId })
{
    return ReviewResult.create({ userId, deckId, cardId, result, sessionId });
}

async function getProgressSummary(userId)
{
    const rows = await ReviewResult.aggregate([
        { $match: { userId } },
        { $group: { _id: { deckId: '$deckId', result: '$result' }, count: { $sum: 1 } } }
    ]);

    const perDeck = new Map();
    for (const row of rows)
    {
        const key = row._id.deckId.toString();
        if (!perDeck.has(key))
            perDeck.set(key, { deckId: row._id.deckId, correct: 0, incorrect: 0 });
        perDeck.get(key)[row._id.result] = row.count;
    }

    const decks = await Deck.find({ _id: { $in: [...perDeck.values()].map(d => d.deckId) } });
    const titles = new Map(decks.map(d => [d._id.toString(), d.title]));

    const byDeck = [...perDeck.entries()].map(([key, d]) => (
    {
        title: titles.get(key) ?? 'Deleted deck',
        correct: d.correct,
        incorrect: d.incorrect
    }));

    const correct = byDeck.reduce((sum, d) => sum + d.correct, 0);
    const incorrect = byDeck.reduce((sum, d) => sum + d.incorrect, 0);

    return { correct, incorrect, byDeck };
}

async function getRecentSessions(userId, limit = 5)
{
    const sessions = await ReviewResult.aggregate([
        { $match: { userId, sessionId: { $exists: true } } },
        { $group: {
            _id: '$sessionId',
            deckId: { $first: '$deckId' },
            correct: { $sum: { $cond: [{ $eq: ['$result', 'correct'] }, 1, 0] } },
            incorrect: { $sum: { $cond: [{ $eq: ['$result', 'incorrect'] }, 1, 0] } },
            lastAnswered: { $max: '$createdAt' }
        } },
        { $sort: { lastAnswered: -1 } },
        { $limit: limit }
    ]);

    const decks = await Deck.find({ _id: { $in: sessions.map(s => s.deckId) } });
    const titles = new Map(decks.map(d => [d._id.toString(), d.title]));

    return sessions.map(s => (
    {
        title: titles.get(s.deckId.toString()) ?? 'Deleted deck',
        correct: s.correct,
        incorrect: s.incorrect,
        date: s.lastAnswered
    }));
}

module.exports = { saveReviewResult, getProgressSummary, getRecentSessions };
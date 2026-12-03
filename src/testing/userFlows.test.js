const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const { createDeck, listAvailableDecks, shareDeck, deleteDeck } = require('../services/deckService');
const { addFlashcard, listFlashcardsByDeck, updateFlashcard, deleteFlashcard } = require('../services/flashcardService');
const { saveReviewResult, getProgressSummary, getRecentSessions } = require('../services/reviewService');
const { startTestDatabase, clearTestDatabase, stopTestDatabase } = require('./helpers/db');

describe('user flows', () =>
{
    before(startTestDatabase);
    after(stopTestDatabase);
    beforeEach(clearTestDatabase);

    it('lets a classmate see and review a shared deck but not change it', async () =>
    {
        // The owner builds a deck with a card and shares it with the server
        const deck = await createDeck({ title: 'Chemistry', ownerId: 'owner' });
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'owner', question: 'Symbol for gold?', answer: 'Au' });
        await shareDeck({ deckId: deck._id, ownerId: 'owner', guildId: 'guild1' });

        // The classmate sees the deck in the same server and can read its cards
        const visible = await listAvailableDecks('classmate', 'guild1');
        assert.deepEqual(visible.map(d => d.title), ['Chemistry']);
        assert.equal((await listFlashcardsByDeck(deck._id)).length, 1);

        // The classmate cannot change anything
        await assert.rejects(addFlashcard({ deckId: deck._id, ownerId: 'classmate', question: 'Q', answer: 'A' }), /only add cards/);
        await assert.rejects(updateFlashcard({ cardId: card._id.toString(), ownerId: 'classmate', answer: 'Ag' }), /only edit cards/);
        await assert.rejects(deleteFlashcard({ cardId: card._id.toString(), ownerId: 'classmate' }), /only delete cards/);
        await assert.rejects(deleteDeck({ deckId: deck._id, ownerId: 'classmate' }), /only delete your own/);

        // Nothing was changed by those attempts
        const cards = await listFlashcardsByDeck(deck._id);
        assert.equal(cards.length, 1);
        assert.equal(cards[0].answer, 'Au');
    });

    it('hides a deck from other servers and from people when it is not shared', async () =>
    {
        const deck = await createDeck({ title: 'Private', ownerId: 'owner' });
        await createDeck({ title: 'Public', ownerId: 'owner' }).then(d =>
            shareDeck({ deckId: d._id, ownerId: 'owner', guildId: 'guild1' }));

        const sameServer = await listAvailableDecks('classmate', 'guild1');
        const otherServer = await listAvailableDecks('classmate', 'guild2');

        assert.deepEqual(sameServer.map(d => d.title), ['Public']);
        assert.equal(otherServer.length, 0);
        assert.equal(deck.isShared, false);
    });

    it('records review answers and totals them for a user', async () =>
    {
        const deck = await createDeck({ title: 'Maths', ownerId: 'student' });
        const c1 = await addFlashcard({ deckId: deck._id, ownerId: 'student', question: 'Q1', answer: 'A1' });
        const c2 = await addFlashcard({ deckId: deck._id, ownerId: 'student', question: 'Q2', answer: 'A2' });
        const c3 = await addFlashcard({ deckId: deck._id, ownerId: 'student', question: 'Q3', answer: 'A3' });

        await saveReviewResult({ userId: 'student', deckId: deck._id, cardId: c1._id, result: 'correct', sessionId: 's1' });
        await saveReviewResult({ userId: 'student', deckId: deck._id, cardId: c2._id, result: 'correct', sessionId: 's1' });
        await saveReviewResult({ userId: 'student', deckId: deck._id, cardId: c3._id, result: 'incorrect', sessionId: 's1' });

        const summary = await getProgressSummary('student');

        assert.equal(summary.correct, 2);
        assert.equal(summary.incorrect, 1);
        assert.equal(summary.byDeck.length, 1);
        assert.equal(summary.byDeck[0].title, 'Maths');
    });

    it('keeps each quiz session separate', async () =>
    {
        const deck = await createDeck({ title: 'Maths', ownerId: 'student' });
        const c1 = await addFlashcard({ deckId: deck._id, ownerId: 'student', question: 'Q1', answer: 'A1' });
        const c2 = await addFlashcard({ deckId: deck._id, ownerId: 'student', question: 'Q2', answer: 'A2' });

        await saveReviewResult({ userId: 'student', deckId: deck._id, cardId: c1._id, result: 'correct', sessionId: 's1' });
        await saveReviewResult({ userId: 'student', deckId: deck._id, cardId: c2._id, result: 'incorrect', sessionId: 's1' });
        await saveReviewResult({ userId: 'student', deckId: deck._id, cardId: c1._id, result: 'correct', sessionId: 's2' });

        const sessions = await getRecentSessions('student');

        assert.equal(sessions.length, 2);
        assert.deepEqual(sessions.map(s => s.correct + s.incorrect).sort(), [1, 2]);
    });

    it('does not mix one user\'s results with another\'s', async () =>
    {
        const deck = await createDeck({ title: 'Maths', ownerId: 'student' });
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'student', question: 'Q1', answer: 'A1' });

        await saveReviewResult({ userId: 'student', deckId: deck._id, cardId: card._id, result: 'correct', sessionId: 's1' });

        const other = await getProgressSummary('someone-else');

        assert.equal(other.correct, 0);
        assert.equal(other.incorrect, 0);
        assert.deepEqual(other.byDeck, []);
    });

    it('rejects a review result with an invalid outcome', async () =>
    {
        const deck = await createDeck({ title: 'Maths', ownerId: 'student' });
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'student', question: 'Q1', answer: 'A1' });

        await assert.rejects(
            saveReviewResult({ userId: 'student', deckId: deck._id, cardId: card._id, result: 'maybe', sessionId: 's1' }),
            { name: 'ValidationError' });
    });

    it('still shows progress after a reviewed deck is deleted', async () =>
    {
        const deck = await createDeck({ title: 'Temporary', ownerId: 'student' });
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'student', question: 'Q1', answer: 'A1' });
        await saveReviewResult({ userId: 'student', deckId: deck._id, cardId: card._id, result: 'correct', sessionId: 's1' });

        await deleteDeck({ deckId: deck._id, ownerId: 'student' });
        const summary = await getProgressSummary('student');

        assert.equal(summary.correct, 1);
        assert.equal(summary.byDeck[0].title, 'Deleted deck');
    });
});
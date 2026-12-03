const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { createDeck } = require('../services/deckService');
const { addFlashcard, listFlashcardsByDeck, updateFlashcard, deleteFlashcard } = require('../services/flashcardService');
const { startTestDatabase, clearTestDatabase, stopTestDatabase } = require('./helpers/db');

describe('flashcardService', () =>
{
    let deck;

    before(startTestDatabase);
    after(stopTestDatabase);
    beforeEach(async () =>
    {
        await clearTestDatabase();
        deck = await createDeck({ title: 'Test Deck', ownerId: 'userA' });
    });

    it('adds a flashcard to the owner\'s deck', async () =>
    {
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'What is 2+2?', answer: '4' });

        assert.equal(card.question, 'What is 2+2?');
        assert.equal(card.answer, '4');
        assert.equal(card.deckId.toString(), deck._id.toString());
    });

    it('rejects an empty or spaces-only question', async () =>
    {
        await assert.rejects(addFlashcard({ deckId: deck._id, ownerId: 'userA', question: '   ', answer: 'A' }), { name: 'ValidationError' });
    });

    it('rejects an empty answer', async () =>
    {
        await assert.rejects(addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Q', answer: '' }), { name: 'ValidationError' });
    });

    it('rejects a question longer than 500 characters', async () =>
    {
        await assert.rejects(addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'x'.repeat(501), answer: 'A' }), { name: 'ValidationError' });
    });

    it('rejects a card for a deck that does not exist', async () =>
    {
        await assert.rejects(
            addFlashcard({ deckId: new mongoose.Types.ObjectId(), ownerId: 'userA', question: 'Q', answer: 'A' }),
            /does not exist/);
    });

    it('refuses to let someone else add cards to a deck', async () =>
    {
        await assert.rejects(addFlashcard({ deckId: deck._id, ownerId: 'userB', question: 'Q', answer: 'A' }), /only add cards to your own/);
    });

    it('rejects a duplicate question in the same deck, ignoring capitals', async () =>
    {
        await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Capital of France?', answer: 'Paris' });

        await assert.rejects(
            addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'capital of france?', answer: 'Paris' }),
            /already has a flashcard/);
    });

    it('allows the same question in two different decks', async () =>
    {
        const otherDeck = await createDeck({ title: 'Other Deck', ownerId: 'userA' });
        await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Same question', answer: 'A' });

        const card = await addFlashcard({ deckId: otherDeck._id, ownerId: 'userA', question: 'Same question', answer: 'A' });

        assert.equal(card.deckId.toString(), otherDeck._id.toString());
    });

    it('lists only the cards in the requested deck', async () =>
    {
        const otherDeck = await createDeck({ title: 'Other Deck', ownerId: 'userA' });
        await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Q1', answer: 'A1' });
        await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Q2', answer: 'A2' });
        await addFlashcard({ deckId: otherDeck._id, ownerId: 'userA', question: 'Q3', answer: 'A3' });

        const cards = await listFlashcardsByDeck(deck._id);

        assert.deepEqual(cards.map(c => c.question).sort(), ['Q1', 'Q2']);
    });

    it('returns an empty list for an invalid deck ID', async () =>
    {
        assert.deepEqual(await listFlashcardsByDeck('not-a-real-id'), []);
    });

    it('updates the question and answer of a card', async () =>
    {
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Old Q', answer: 'Old A' });

        const updated = await updateFlashcard({ cardId: card._id.toString(), ownerId: 'userA', question: 'New Q', answer: 'New A' });

        assert.equal(updated.question, 'New Q');
        assert.equal(updated.answer, 'New A');
    });

    it('keeps the question when only the answer is changed', async () =>
    {
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Keep me', answer: 'Old A' });

        const updated = await updateFlashcard({ cardId: card._id.toString(), ownerId: 'userA', answer: 'New A' });

        assert.equal(updated.question, 'Keep me');
        assert.equal(updated.answer, 'New A');
    });

    it('rejects changing a question to match another card in the deck', async () =>
    {
        await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'First', answer: 'A' });
        const second = await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Second', answer: 'A' });

        await assert.rejects(
            updateFlashcard({ cardId: second._id.toString(), ownerId: 'userA', question: 'first' }),
            /another flashcard/);
    });

    it('refuses to let someone else edit a card', async () =>
    {
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Q', answer: 'A' });

        await assert.rejects(
            updateFlashcard({ cardId: card._id.toString(), ownerId: 'userB', question: 'Hacked' }),
            /only edit cards in your own decks/);
    });

    it('shows a not-found message when editing an unknown card', async () =>
    {
        await assert.rejects(
            updateFlashcard({ cardId: new mongoose.Types.ObjectId().toString(), ownerId: 'userA', question: 'Q' }),
            /could not be found/);
        await assert.rejects(
            updateFlashcard({ cardId: 'not-a-real-id', ownerId: 'userA', question: 'Q' }),
            /could not be found/);
    });

    it('deletes a card so it no longer appears in the deck', async () =>
    {
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Q', answer: 'A' });

        await deleteFlashcard({ cardId: card._id.toString(), ownerId: 'userA' });

        assert.equal((await listFlashcardsByDeck(deck._id)).length, 0);
    });

    it('refuses to let someone else delete a card', async () =>
    {
        const card = await addFlashcard({ deckId: deck._id, ownerId: 'userA', question: 'Q', answer: 'A' });

        await assert.rejects(deleteFlashcard({ cardId: card._id.toString(), ownerId: 'userB' }), /only delete cards from your own decks/);
        assert.equal((await listFlashcardsByDeck(deck._id)).length, 1);
    });

    it('shows a not-found message when deleting an unknown card', async () =>
    {
        await assert.rejects(
            deleteFlashcard({ cardId: new mongoose.Types.ObjectId().toString(), ownerId: 'userA' }),
            /could not be found/);
    });
});
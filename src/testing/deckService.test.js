const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const { createDeck, getDeckById, listDecksByOwner, listAvailableDecks, shareDeck, deleteDeck } = require('../services/deckService');
const Flashcard = require('../models/flashcard');
const { startTestDatabase, clearTestDatabase, stopTestDatabase } = require('./helpers/db');

describe('deckService', () =>
{
    before(startTestDatabase);
    after(stopTestDatabase);
    beforeEach(clearTestDatabase);

    it('creates a deck with a title and an owner', async () =>
    {
        const deck = await createDeck({ title: 'Biology', ownerId: 'userA' });

        assert.equal(deck.title, 'Biology');
        assert.equal(deck.ownerId, 'userA');
        assert.equal(deck.isShared, false);
    });

    it('rejects a deck without a title', async () =>
    {
        await assert.rejects(createDeck({ ownerId: 'userA' }), { name: 'ValidationError' });
    });

    it('rejects a deck without an owner', async () =>
    {
        await assert.rejects(createDeck({ title: 'Biology' }), { name: 'ValidationError' });
    });

    it('rejects a title longer than 100 characters', async () =>
    {
        await assert.rejects(createDeck({ title: 'x'.repeat(101), ownerId: 'userA' }), { name: 'ValidationError' });
    });

    it('rejects a duplicate title for the same owner, ignoring capitals', async () =>
    {
        await createDeck({ title: 'Biology', ownerId: 'userA' });

        await assert.rejects(createDeck({ title: 'biology', ownerId: 'userA' }), /already have a deck/);
    });

    it('allows two different owners to use the same title', async () =>
    {
        await createDeck({ title: 'Biology', ownerId: 'userA' });
        const other = await createDeck({ title: 'Biology', ownerId: 'userB' });

        assert.equal(other.ownerId, 'userB');
    });

    it('finds a deck by ID and returns null for a bad or unknown ID', async () =>
    {
        const deck = await createDeck({ title: 'Biology', ownerId: 'userA' });

        const found = await getDeckById(deck._id);
        assert.equal(found.title, 'Biology');
        assert.equal(await getDeckById('not-a-real-id'), null);
        assert.equal(await getDeckById('64b7f0f0f0f0f0f0f0f0f0f0'), null);
    });

    it('lists only the decks owned by the user', async () =>
    {
        await createDeck({ title: 'Mine', ownerId: 'userA' });
        await createDeck({ title: 'Not mine', ownerId: 'userB' });

        const decks = await listDecksByOwner('userA');

        assert.deepEqual(decks.map(d => d.title), ['Mine']);
    });

    it('lists own decks plus decks shared in the same server', async () =>
    {
        await createDeck({ title: 'Mine', ownerId: 'userA' });
        const shared = await createDeck({ title: 'Shared', ownerId: 'userB' });
        await createDeck({ title: 'Private', ownerId: 'userB' });
        await shareDeck({ deckId: shared._id, ownerId: 'userB', guildId: 'guild1' });

        const decks = await listAvailableDecks('userA', 'guild1');

        assert.deepEqual(decks.map(d => d.title).sort(), ['Mine', 'Shared']);
    });

    it('does not list a deck shared in a different server', async () =>
    {
        const shared = await createDeck({ title: 'Shared', ownerId: 'userB' });
        await shareDeck({ deckId: shared._id, ownerId: 'userB', guildId: 'guild1' });

        const decks = await listAvailableDecks('userA', 'guild2');

        assert.equal(decks.length, 0);
    });

    it('lets the owner share a deck and marks it as shared', async () =>
    {
        const deck = await createDeck({ title: 'Biology', ownerId: 'userA' });

        const shared = await shareDeck({ deckId: deck._id, ownerId: 'userA', guildId: 'guild1' });

        assert.equal(shared.isShared, true);
        assert.equal(shared.guildId, 'guild1');
    });

    it('refuses to let someone else share a deck', async () =>
    {
        const deck = await createDeck({ title: 'Biology', ownerId: 'userA' });

        await assert.rejects(shareDeck({ deckId: deck._id, ownerId: 'userB', guildId: 'guild1' }), /Only the deck creator/);
    });

    it('refuses to share a deck outside a server', async () =>
    {
        const deck = await createDeck({ title: 'Biology', ownerId: 'userA' });

        await assert.rejects(shareDeck({ deckId: deck._id, ownerId: 'userA', guildId: null }), /inside a Discord server/);
    });

    it('refuses to let someone else delete a deck', async () =>
    {
        const deck = await createDeck({ title: 'Biology', ownerId: 'userA' });

        await assert.rejects(deleteDeck({ deckId: deck._id, ownerId: 'userB' }), /only delete your own/);
        assert.notEqual(await getDeckById(deck._id), null);
    });

    it('deletes a deck together with its flashcards', async () =>
    {
        const deck = await createDeck({ title: 'Biology', ownerId: 'userA' });
        await Flashcard.create({ deckId: deck._id, question: 'Q', answer: 'A' });

        await deleteDeck({ deckId: deck._id, ownerId: 'userA' });

        assert.equal(await getDeckById(deck._id), null);
        assert.equal(await Flashcard.countDocuments({ deckId: deck._id }), 0);
    });
});
const mongoose = require('mongoose');

const reviewResultSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: [true, 'A review result needs a user.'],
            index: true,
        },
        deckId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Deck',
            required: [true, 'A review result needs a deck.'],
            index: true,
        },
        cardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'flashcard',
            required: [true, 'A review result needs a flashcard.'],
        },
        result: {
            type: String,
            enum: ['correct', 'incorrect'],
            required: [true, 'A review result needs a result.'],
        },
        sessionId: {
            type: String,
            required: [true, 'A review result needs a session.'],
            index: true,
        },        
    },
    { timestamps: true }
);

module.exports = mongoose.model('reviewResult', reviewResultSchema);
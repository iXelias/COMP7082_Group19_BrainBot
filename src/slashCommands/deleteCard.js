const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, MessageFlags } = require('discord.js');
const { listDecksByOwner } = require('../services/deckService');
const { listFlashcardsByDeck, deleteFlashcard } = require('../services/flashcardService');

module.exports =
{
    data: new SlashCommandBuilder()
        .setName('delete-card')
        .setDescription('Delete a specific flashcard from one of your decks')
        .addStringOption(option => option.setName('deck')
            .setDescription('Select the deck containing the card')
            .setRequired(true)
            .setAutocomplete(true))
        .addStringOption(option => option.setName('card')
            .setDescription('Select the flashcard to delete')
            .setRequired(true)
            .setAutocomplete(true)),

    async autocomplete(interaction)
    {
        const focusedOption = interaction.options.getFocused(true);

        if (focusedOption.name === 'deck')
        {
            const decks = await listDecksByOwner(interaction.user.id);
            const filtered = decks.filter(deck => deck.title.toLowerCase().includes(focusedOption.value.toLowerCase())).slice(0, 25);

            return await interaction.respond(filtered.map(deck =>
            ({
                name: deck.title,
                value: deck._id.toString()
            })));
        }

        if (focusedOption.name === 'card')
        {
            const selectedDeckId = interaction.options.getString('deck');
            if (!selectedDeckId)
                return await interaction.respond([]);

            const cards = await listFlashcardsByDeck(selectedDeckId);
            const filtered = cards.filter(card => card.question.toLowerCase().includes(focusedOption.value.toLowerCase())).slice(0, 25);

            return await interaction.respond(filtered.map(card =>
            ({
                name: card.question.substring(0, 100),
                value: card._id.toString()
            })));
        }
    },

    async execute(interaction)
    {
        const cardId = interaction.options.getString('card').trim();
        const ownerId = interaction.user.id;

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('delete_confirm')
                .setLabel('Delete')
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('delete_cancel')
                .setLabel('Cancel')
                .setStyle(ButtonStyle.Secondary)
        );

        const response = await interaction.reply({
            content: 'Are you sure you want to delete this flashcard? This cannot be undone.',
            components: [row],
            flags: MessageFlags.Ephemeral,
            fetchReply: true
        });

        const collector = response.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 30 * 1000,
            max: 1
        });

        collector.on('collect', async buttonInteraction =>
        {
            if (buttonInteraction.customId === 'delete_cancel')
                return await buttonInteraction.update({ content: 'Deletion cancelled. The flashcard was not changed.', components: [] });

            try
            {
                const deletedCard = await deleteFlashcard({ cardId, ownerId });
                await buttonInteraction.update({ content: `Deleted flashcard:\n**Q:** ${ deletedCard.question }`, components: [] });
            }
            catch (error)
            {
                await buttonInteraction.update({ content: `Error: ${ error.message }`, components: [] });
            }
        });

        collector.on('end', async (collected, reason) =>
        {
            if (reason === 'time')
                await interaction.editReply({ content: 'Confirmation timed out. The flashcard was not deleted.', components: [] });
        });
    }
};

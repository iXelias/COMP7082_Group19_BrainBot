const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { getProgressSummary, getRecentSessions } = require('../services/reviewService');

module.exports =
{
    data: new SlashCommandBuilder()
        .setName('progress')
        .setDescription('See how many flashcards you have reviewed and how many you knew'),

    async execute(interaction)
    {
        try
        {
            const { correct, incorrect, byDeck } = await getProgressSummary(interaction.user.id);
            const sessions = await getRecentSessions(interaction.user.id);            
            const total = correct + incorrect;

            if (total === 0)
            {
                return await interaction.reply(
                {
                    content: 'You have not reviewed any flashcards yet. Use `/quiz` to start.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const accuracy = Math.round((correct / total) * 100);

            const deckLines = byDeck
                .sort((a, b) => (b.correct + b.incorrect) - (a.correct + a.incorrect))
                .slice(0, 10)
                .map(d =>
                {
                    const deckTotal = d.correct + d.incorrect;
                    const pct = Math.round((d.correct / deckTotal) * 100);
                    return `**${ d.title }**: ${ d.correct }/${ deckTotal } correct (${ pct }%)`;
                })
                .join('\n');

            const embed = new EmbedBuilder()
                .setColor(0x00CC66)
                .setTitle('Your Review Progress')
                .addFields(
                    { name: 'Cards reviewed', value: `${ total }`, inline: true },
                    { name: 'Correct', value: `${ correct }`, inline: true },
                    { name: 'Incorrect', value: `${ incorrect }`, inline: true },
                    { name: 'Accuracy', value: `${ accuracy }%`, inline: true },
                    { name: 'By deck', value: deckLines }
                );

            if (sessions.length > 0)
            {
                const sessionLines = sessions.map(s =>
                {
                    const sessionTotal = s.correct + s.incorrect;
                    const when = Math.floor(new Date(s.date).getTime() / 1000);
                    return `**${ s.title }**: ${ s.correct }/${ sessionTotal } correct (<t:${ when }:R>)`;
                }).join('\n');

                embed.addFields({ name: 'Recent sessions', value: sessionLines });
            }                

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
        catch (error)
        {
            console.error('Error loading progress:', error);
            await interaction.reply(
            {
                content: 'There was an error loading your progress.',
                flags: MessageFlags.Ephemeral
            });
        }
    }
};
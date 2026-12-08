/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const { SlashCommandBuilder, MessageFlags } = require("discord.js");

class Ping {
  constructor(bot) {
    this.bot = bot;
    this.name = "ping";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Return the bot latency");
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const wsLatency = this.bot.client.ws.ping;

      const apiStartTime = Date.now();
      await interaction.editReply({ content: "🏓 Pong!" });
      const apiLatency = Date.now() - apiStartTime;

      const embed = {
        color: 0xffffff,
        author: {
          name: "Pearl Solutions",
          icon_url: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        },
        title: "Ping Status",
        fields: [
          {
            name: "`📡 WebSocket Latency`",
            value: `${wsLatency}ms`,
            inline: true,
          },
          {
            name: "`⚡ API Latency`",
            value: `${apiLatency}ms`,
            inline: true,
          },
        ],
        timestamp: new Date().toISOString(),
        footer: {
          text: "Pearl Solutions Group",
          icon_url: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        },
      };

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error("Error while running ping command:", error);

      const errorResponse = {
        content: "❌ An error has occurred during command execution.",
        flags: MessageFlags.Ephemeral,
      };

      if (interaction.deferred) {
        await interaction.editReply(errorResponse);
      } else {
        await interaction.reply(errorResponse);
      }
    }
  }
}

module.exports = Ping;

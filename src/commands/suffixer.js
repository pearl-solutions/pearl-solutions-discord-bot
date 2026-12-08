/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const {
  SlashCommandBuilder,
  AttachmentBuilder,
  MessageFlags,
} = require("discord.js");

class Suffixer {
  constructor(bot) {
    this.bot = bot;
    this.name = "suffixer";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Adds a numerical sequence after a string (e.g., pepsi-1, pepsi-2).")
      .addStringOption((option) =>
        option
          .setName("text")
          .setDescription("The base text (e.g., pepsi)")
          .setRequired(true)
          .setMaxLength(100)
      )
      .addIntegerOption((option) =>
        option
          .setName("quantity")
          .setDescription("Number of variations to generate")
          .setRequired(true)
          .setMinValue(1)
          .setMaxValue(5000)
      )
      .addStringOption((option) =>
        option
          .setName("separator")
          .setDescription("The character between the text and the number (default: -)")
          .setRequired(false)
          .setMaxLength(5)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const text = interaction.options.getString("text");
      const count = interaction.options.getInteger("quantity");
      const separator = interaction.options.getString("separator") || "-";

      let results = [];
      for (let i = 1; i <= count; i++) {
        results.push(`${text}${separator}${i}`);
      }

      const output = results.join("\n");
      const buffer = Buffer.from(output, "utf-8");
      const attachment = new AttachmentBuilder(buffer, { name: "suffix_list.txt" });

      await interaction.editReply({
        content: `⚡ Generated **${count}** variations for \`${text}\`:`,
        files: [attachment],
      });

    } catch (error) {
      console.error("Suffixer command error:", error);
      const errorResponse = {
        content: "❌ An error occurred while generating the list.",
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

module.exports = Suffixer;
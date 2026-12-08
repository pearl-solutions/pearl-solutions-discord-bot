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

class Phone {
  constructor(bot) {
    this.bot = bot;
    this.name = "phone";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Generates random phone numbers from a pattern.")
      .addStringOption((option) =>
        option
          .setName("schema")
          .setDescription("Use X for a random digit (e.g. 06XXXXXXXX)")
          .setRequired(true)
          .setMaxLength(1000)
      )
      .addIntegerOption((option) =>
        option
          .setName("count")
          .setDescription("Number of numbers to generate")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(10000)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const schema = interaction.options.getString("schema");
      const count = interaction.options.getInteger("count") || 10;

      const generated = [];

      function generateNumber(schema) {
        return schema.replace(/X/g, () => Math.floor(Math.random() * 10));
      }

      for (let i = 0; i < count; i++) {
        generated.push(generateNumber(schema));
      }

      const content = generated.join("\n");
      const buffer = Buffer.from(content, "utf-8");
      const attachment = new AttachmentBuilder(buffer, { name: "phone_numbers.txt" });

      await interaction.editReply({
        content: `📱 Here are ${count} number(s) generated from the \`${schema}\` schema:`,
        files: [attachment],
      });
    } catch (error) {
      console.error("Error when executing phone command:", error);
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

module.exports = Phone;

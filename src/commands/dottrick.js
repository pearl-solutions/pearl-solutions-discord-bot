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

class Dottrick {
  constructor(bot) {
    this.bot = bot;
    this.name = "dottrick";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Generates Gmail addresses using the dot trick.")
      .addStringOption((option) =>
        option
          .setName("email")
          .setDescription("Base Gmail address (e.g. johnsmith@gmail.com)")
          .setRequired(true)
          .setMaxLength(100)
      )
      .addIntegerOption((option) =>
        option
          .setName("count")
          .setDescription("Number of variations to generate")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(1000)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const email = interaction.options.getString("email");
      const count = interaction.options.getInteger("count") || 50;

      // Validate Gmail address
      if (!email.endsWith("@gmail.com")) {
        return await interaction.editReply({
          content: "❌ Please provide a valid Gmail address (must end with @gmail.com).",
          flags: MessageFlags.Ephemeral,
        });
      }

      const [localPart] = email.split("@");
      const cleanLocal = localPart.replace(/\./g, ""); // Remove existing dots

      if (cleanLocal.length < 2) {
        return await interaction.editReply({
          content: "❌ The email address is too short to generate variations.",
          flags: MessageFlags.Ephemeral,
        });
      }

      // Generate all possible dot combinations
      function generateDotVariations(str) {
        const variations = new Set();
        const maxCombinations = Math.pow(2, str.length - 1);
        
        for (let i = 0; i < maxCombinations; i++) {
          let variation = str[0];
          for (let j = 1; j < str.length; j++) {
            if (i & (1 << (j - 1))) {
              variation += ".";
            }
            variation += str[j];
          }
          variations.add(variation + "@gmail.com");
        }
        
        return Array.from(variations);
      }

      const allVariations = generateDotVariations(cleanLocal);
      
      const selectedVariations = allVariations.slice(0, Math.min(count, allVariations.length));
      
      const output = selectedVariations.join("\n");
      const buffer = Buffer.from(output, "utf-8");
      const attachment = new AttachmentBuilder(buffer, { name: "gmail_dottrick.txt" });

      await interaction.editReply({
        content: `📧 Generated ${selectedVariations.length} Gmail variation(s) for \`${email}\`:`,
        files: [attachment],
      });
    } catch (error) {
      console.error("Dottrick command error:", error);
      const errorResponse = {
        content: "❌ An error occurred during command execution.",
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

module.exports = Dottrick;
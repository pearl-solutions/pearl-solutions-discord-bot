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

class ForcePromoZal {
  constructor(bot) {
    this.bot = bot;
    this.name = "force_promo_zal";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Add the prefix 'FORCE_' to each promo code.")
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("A .txt file with one promo code per line")
          .setRequired(false)
      )
      .addStringOption((option) =>
        option
          .setName("codes")
          .setDescription("Paste codes separated by spaces or new lines")
          .setRequired(false)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const attachment = interaction.options.getAttachment("file");
      const rawText = interaction.options.getString("codes");

      if (!attachment && !rawText) {
        return await interaction.editReply({
          content: "❌ Please provide a `.txt` file **or** paste your codes in the `codes` option.",
          flags: MessageFlags.Ephemeral,
        });
      }

      let rawCodes = "";

      // Codes from the uploaded file
      if (attachment) {
        if (!attachment.name.endsWith(".txt")) {
          return await interaction.editReply({
            content: "❌ Only `.txt` files are accepted.",
            flags: MessageFlags.Ephemeral,
          });
        }
        const response = await fetch(attachment.url);
        if (!response.ok) throw new Error("Download failed");
        rawCodes = await response.text();
      }

      // Codes pasted in the option
      if (rawText) {
        rawCodes += (rawCodes ? " " : "") + rawText;
      }

      // Split on any run of whitespace (spaces, tabs, new lines).
      const codes = rawCodes
        .split(/\s+/)
        .map((code) => code.trim())
        .filter((code) => code.length > 0);

      if (codes.length === 0) {
        return await interaction.editReply({
          content: "❌ No valid promo codes found.",
        });
      }

      const prefixed = codes.map((code) =>
        code.toUpperCase().startsWith("FORCE_") ? code.toUpperCase() : `FORCE_${code.toUpperCase()}`
      );

      const output = prefixed.join("\n");
      const buffer = Buffer.from(output, "utf-8");
      const file = new AttachmentBuilder(buffer, { name: "force_codes.txt" });

      await interaction.editReply({ 
        content: `🎫 Successfully processed **${codes.length}** code(s).`, 
        files: [file] 
      });

    } catch (error) {
      console.error("ForcePromoZal error:", error);
      const errorResponse = {
        content: "❌ An error occurred during processing.",
        flags: MessageFlags.Ephemeral,
      };
      interaction.deferred 
        ? await interaction.editReply(errorResponse) 
        : await interaction.reply(errorResponse);
    }
  }
}

module.exports = ForcePromoZal;
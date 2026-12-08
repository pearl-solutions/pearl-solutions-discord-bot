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

class Plustrick {
  constructor(bot) {
    this.bot = bot;
    this.name = "plustrick";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Generates email addresses using the plus trick (e.g. test+abc123@domain.com).")
      .addStringOption((option) =>
        option
          .setName("email")
          .setDescription("Base email address (e.g. test@domain.com)")
          .setRequired(false)
          .setMaxLength(100)
      )
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("Text file containing one email per line")
          .setRequired(false)
      )
      .addIntegerOption((option) =>
        option
          .setName("count")
          .setDescription("Number of variations to generate per email (default: 50)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(1000)
      )
      .addIntegerOption((option) =>
        option
          .setName("length")
          .setDescription("Length of the random tag after + (default: 8, min: 2, max: 32)")
          .setRequired(false)
          .setMinValue(2)
          .setMaxValue(32)
      );
  }

  generateTag(length) {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let tag = "";
    for (let i = 0; i < length; i++) {
      tag += chars[Math.floor(Math.random() * chars.length)];
    }
    return tag;
  }

  generatePlusVariations(email, count, tagLength) {
    const atIndex = email.lastIndexOf("@");
    if (atIndex === -1) return null;

    const localPart = email.slice(0, atIndex).trim();
    const domain = email.slice(atIndex + 1).toLowerCase().trim();

    if (localPart.length === 0 || domain.length === 0) return null;

    // Strip any existing + alias from the local part
    const cleanLocal = localPart.split("+")[0];

    const variations = new Set();
    const maxAttempts = count * 5; // safety loop cap to avoid infinite loop on small tag lengths
    let attempts = 0;

    while (variations.size < count && attempts < maxAttempts) {
      const tag = this.generateTag(tagLength);
      variations.add(`${cleanLocal}+${tag}@${domain}`);
      attempts++;
    }

    return Array.from(variations);
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const emailInput = interaction.options.getString("email");
      const fileAttachment = interaction.options.getAttachment("file");
      const count = interaction.options.getInteger("count") || 50;
      const tagLength = interaction.options.getInteger("length") || 8;

      if (!emailInput && !fileAttachment) {
        return await interaction.editReply({
          content: "❌ Please provide either an **email** or a **file** containing emails.",
          flags: MessageFlags.Ephemeral,
        });
      }

      let emails = [];

      if (emailInput) {
        emails.push(emailInput.trim());
      }

      if (fileAttachment) {
        if (!fileAttachment.contentType?.startsWith("text/")) {
          return await interaction.editReply({
            content: "❌ The file must be a plain text file (`.txt`).",
            flags: MessageFlags.Ephemeral,
          });
        }

        const res = await fetch(fileAttachment.url);
        const text = await res.text();
        const fileEmails = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.includes("@"));

        if (fileEmails.length === 0) {
          return await interaction.editReply({
            content: "❌ No valid email addresses found in the file.",
            flags: MessageFlags.Ephemeral,
          });
        }

        emails.push(...fileEmails);
      }

      emails = [...new Set(emails)];

      const outputLines = [];
      let totalGenerated = 0;
      let skipped = 0;

      for (const email of emails) {
        const variations = this.generatePlusVariations(email, count, tagLength);

        if (!variations) {
          skipped++;
          continue;
        }

        outputLines.push(...variations);
        totalGenerated += variations.length;
      }

      if (totalGenerated === 0) {
        return await interaction.editReply({
          content: "❌ No valid email addresses could be processed.",
          flags: MessageFlags.Ephemeral,
        });
      }

      const buffer = Buffer.from(outputLines.join("\n"), "utf-8");
      const attachment = new AttachmentBuilder(buffer, { name: "plustrick.txt" });

      const summary =
        emails.length === 1
          ? `📧 Generated **${totalGenerated}** variation(s) for \`${emails[0]}\` (tag length: **${tagLength}**):`
          : `📧 Processed **${emails.length}** email(s) — **${totalGenerated}** total variation(s) generated (tag length: **${tagLength}**)${skipped > 0 ? ` — ${skipped} skipped` : ""}:`;

      await interaction.editReply({
        content: summary,
        files: [attachment],
      });
    } catch (error) {
      console.error("Plustrick command error:", error);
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

module.exports = Plustrick;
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

class Catchall {
  constructor(bot) {
    this.bot = bot;
    this.name = "catchall";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Generates email addresses from a catchall domain.")
      .addStringOption((option) =>
        option
          .setName("domain")
          .setDescription("Domain name (e.g. test.com)")
          .setRequired(true)
          .setMaxLength(100)
      )
      .addIntegerOption((option) =>
        option
          .setName("count")
          .setDescription("Number of emails to generate")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(10000)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const domain = interaction.options.getString("domain");
      const count = interaction.options.getInteger("count") || 50;

      const firstNames = [
        "lucas",
        "emma",
        "nathan",
        "lea",
        "enzo",
        "chloe",
        "mathis",
        "manon",
        "tom",
        "julie",
        "alex",
        "sophie",
        "leo",
        "marie",
        "adam",
        "jade",
        "noah",
        "camille",
        "maxime",
        "elise",
      ];

      const lastNames = [
        "durand",
        "legrand",
        "morel",
        "lambert",
        "robert",
        "fournier",
        "dubois",
        "blanc",
        "garnier",
        "perez",
        "martin",
        "lefevre",
        "rousseau",
        "vincent",
        "bonnet",
        "andre",
        "bernard",
        "muller",
        "henry",
        "colin",
      ];

      function randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
      }

      function randomEmail() {
        const firstName = firstNames[randomInt(0, firstNames.length - 1)];
        const lastName = lastNames[randomInt(0, lastNames.length - 1)];
        const digits = randomInt(1, 9999).toString().padStart(2, "0");
        return `${firstName}.${lastName}${digits}@${domain}`;
      }

      const emails = new Set();
      while (emails.size < count) {
        emails.add(randomEmail());
      }

      const output = Array.from(emails).join("\n");
      const buffer = Buffer.from(output, "utf-8");
      const attachment = new AttachmentBuilder(buffer, { name: "emails.txt" });

      await interaction.editReply({
        content: `📧 Here are ${count} generated email(s) for the domain \`${domain}\`:`,
        files: [attachment],
      });
    } catch (error) {
      console.error("Catchall command error:", error);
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

module.exports = Catchall;

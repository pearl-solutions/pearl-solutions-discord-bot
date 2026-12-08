/**
 * Copyright (c) 2026 Pearl Solutions
 */

const crypto = require("node:crypto");
const {
  SlashCommandBuilder,
  AttachmentBuilder,
  MessageFlags,
} = require("discord.js");
const { isTextFile, readLines } = require("../utils/textFile");

const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
// No ":", ",", ";" or quotes, so passwords never break "email:password" or CSV files.
const SYMBOLS = "!@#$%&*-_=+?";
const MAX_EMAILS = 100000;

class Password {
  constructor(bot) {
    this.bot = bot;
    this.name = "password";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Generate strong random passwords, optionally paired with a list of emails")
      .addIntegerOption((option) =>
        option
          .setName("count")
          .setDescription("Number of passwords to generate (default: 10, ignored with a file)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(10000)
      )
      .addIntegerOption((option) =>
        option
          .setName("length")
          .setDescription("Length of each password (default: 16)")
          .setRequired(false)
          .setMinValue(8)
          .setMaxValue(128)
      )
      .addBooleanOption((option) =>
        option
          .setName("symbols")
          .setDescription(`Include symbols ${SYMBOLS} (default: true)`)
          .setRequired(false)
      )
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("A .txt file with one email per line: outputs email:password")
          .setRequired(false)
      )
      .addStringOption((option) =>
        option
          .setName("separator")
          .setDescription("Separator between email and password (default: \":\")")
          .setRequired(false)
          .setMaxLength(5)
      );
  }

  // Cryptographically secure password with at least one character of each enabled set.
  generatePassword(length, useSymbols) {
    const sets = [LOWERCASE, UPPERCASE, DIGITS];
    if (useSymbols) sets.push(SYMBOLS);
    const all = sets.join("");

    const chars = sets.map((set) => set[crypto.randomInt(set.length)]);
    while (chars.length < length) {
      chars.push(all[crypto.randomInt(all.length)]);
    }

    for (let i = chars.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join("");
  }

  async execute(interaction) {
    try {
      // Passwords are only shown to the user who ran the command.
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const count = interaction.options.getInteger("count") ?? 10;
      const length = interaction.options.getInteger("length") ?? 16;
      const useSymbols = interaction.options.getBoolean("symbols") ?? true;
      const attachment = interaction.options.getAttachment("file");
      const separator = interaction.options.getString("separator") ?? ":";

      let lines;
      let fileName;
      let content;

      if (attachment) {
        if (!isTextFile(attachment)) {
          return await interaction.editReply({
            content: "❌ Please provide a `.txt` or `.csv` file.",
          });
        }

        const emails = (await readLines(attachment)).map((line) => line.trim());
        if (emails.length === 0) {
          return await interaction.editReply({ content: "❌ Empty file." });
        }
        if (emails.length > MAX_EMAILS) {
          return await interaction.editReply({
            content: `❌ Too many lines (**${emails.length}**, max ${MAX_EMAILS}).`,
          });
        }

        lines = emails.map((email) => `${email}${separator}${this.generatePassword(length, useSymbols)}`);
        fileName = "accounts.txt";
        content = `🔑 Generated a **${length}**-character password for each of the **${emails.length}** email(s).`;
      } else {
        lines = Array.from({ length: count }, () => this.generatePassword(length, useSymbols));
        fileName = "passwords.txt";
        content = `🔑 Here are **${count}** password(s) of **${length}** characters${useSymbols ? "" : " (no symbols)"}.`;
      }

      const file = new AttachmentBuilder(Buffer.from(lines.join("\n"), "utf-8"), { name: fileName });
      await interaction.editReply({ content, files: [file] });
    } catch (error) {
      console.error("Password command error:", error);
      const errorResponse = {
        content: "❌ An error has occurred during command execution.",
        flags: MessageFlags.Ephemeral,
      };

      try {
        if (interaction.deferred) {
          await interaction.editReply(errorResponse);
        } else {
          await interaction.reply(errorResponse);
        }
      } catch (replyError) {
        console.error("Password: could not send error reply:", replyError.message);
      }
    }
  }
}

module.exports = Password;

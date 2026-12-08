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

// Discord allows at most 10 attachments per message
const MAX_FILES = 10;
const VALID_EXTENSIONS = [".csv", ".txt"];

class Shuffle {
  constructor(bot) {
    this.bot = bot;
    this.name = "shuffle";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Shuffles lines in CSV or TXT files (preserves CSV headers)")
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("A CSV or TXT file to shuffle")
          .setRequired(true)
      );

    for (let i = 2; i <= MAX_FILES; i++) {
      this.data.addAttachmentOption((option) =>
        option
          .setName(`file${i}`)
          .setDescription(`Additional CSV or TXT file #${i}`)
          .setRequired(false)
      );
    }

    this.data.addBooleanOption((option) =>
      option
        .setName("merge")
        .setDescription("Merge all files into a single shuffled file (default: false)")
        .setRequired(false)
    );
  }

  shuffleInPlace(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  getExtension(name) {
    const dot = name.lastIndexOf(".");
    return dot === -1 ? "" : name.substring(dot).toLowerCase();
  }

  async readLines(attachment) {
    const response = await fetch(attachment.url);
    if (!response.ok) {
      throw new Error(`Download failed for ${attachment.name} (HTTP ${response.status})`);
    }
    const fileContent = await response.text();
    return fileContent
      .replace(/^﻿/, "")
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "");
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const attachments = [interaction.options.getAttachment("file")];
      for (let i = 2; i <= MAX_FILES; i++) {
        const extra = interaction.options.getAttachment(`file${i}`);
        if (extra) attachments.push(extra);
      }
      const merge = interaction.options.getBoolean("merge") ?? false;

      // Check extensions
      const invalid = attachments.filter(
        (a) => !VALID_EXTENSIONS.includes(this.getExtension(a.name))
      );
      if (invalid.length > 0) {
        return await interaction.editReply({
          content: `❌ Please provide \`.csv\` or \`.txt\` files only (invalid: ${invalid
            .map((a) => `\`${a.name}\``)
            .join(", ")}).`,
        });
      }

      // Download the files in parallel
      const files = await Promise.all(
        attachments.map(async (attachment) => ({
          name: attachment.name,
          isCsv: this.getExtension(attachment.name) === ".csv",
          lines: await this.readLines(attachment),
        }))
      );

      const nonEmpty = files.filter((f) => f.lines.length > 0);
      if (nonEmpty.length === 0) {
        return await interaction.editReply({ content: "❌ Empty file(s)." });
      }
      const emptyNames = files.filter((f) => f.lines.length === 0).map((f) => `\`${f.name}\``);

      const outputs = [];

      if (merge) {
        // Merge: a single CSV header (from the first CSV), all lines shuffled together
        let header = null;
        const dataLines = [];
        for (const file of nonEmpty) {
          if (file.isCsv) {
            const [fileHeader, ...rows] = file.lines;
            if (header === null) header = fileHeader;
            else if (fileHeader !== header) rows.unshift(fileHeader);
            dataLines.push(...rows);
          } else {
            dataLines.push(...file.lines);
          }
        }
        this.shuffleInPlace(dataLines);
        const lines = header !== null ? [header, ...dataLines] : dataLines;
        const extension = header !== null ? ".csv" : ".txt";
        outputs.push({ name: `shuffled_merged${extension}`, lines });
      } else {
        for (const file of nonEmpty) {
          let lines;
          // CSV files keep their header (first line)
          if (file.isCsv) {
            const [header, ...dataLines] = file.lines;
            lines = [header, ...this.shuffleInPlace(dataLines)];
          } else {
            lines = this.shuffleInPlace([...file.lines]);
          }
          outputs.push({ name: `shuffled_${file.name}`, lines });
        }
      }

      const newAttachments = outputs.map(
        (o) => new AttachmentBuilder(Buffer.from(o.lines.join("\n"), "utf-8"), { name: o.name })
      );

      const totalLines = outputs.reduce((sum, o) => sum + o.lines.length, 0);
      let content = merge
        ? `🔀 Successfully merged and shuffled **${nonEmpty.length}** file(s)! **${totalLines}** lines.`
        : outputs.length === 1
          ? `🔀 Successfully shuffled file! **${totalLines}** lines.`
          : `🔀 Successfully shuffled **${outputs.length}** files! **${totalLines}** lines in total.`;
      if (emptyNames.length > 0) {
        content += `\n⚠️ Skipped empty file(s): ${emptyNames.join(", ")}`;
      }

      await interaction.editReply({ content, files: newAttachments });
    } catch (error) {
      console.error("Shuffler command error:", error);
      const errorResponse = {
        content: "❌ An error occurred while shuffling.",
        flags: MessageFlags.Ephemeral,
      };

      try {
        if (interaction.deferred) {
          await interaction.editReply(errorResponse);
        } else {
          await interaction.reply(errorResponse);
        }
      } catch (replyError) {
        console.error("Shuffler: could not send error reply:", replyError.message);
      }
    }
  }
}

module.exports = Shuffle;

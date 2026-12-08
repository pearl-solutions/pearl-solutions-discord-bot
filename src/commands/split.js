/**
 * Copyright (c) 2026 Pearl Solutions
 */

const {
  SlashCommandBuilder,
  AttachmentBuilder,
  MessageFlags,
} = require("discord.js");
const { getExtension, getBaseName, isTextFile, readLines } = require("../utils/textFile");

// Discord allows at most 10 attachments per message: bigger splits are sent over several messages.
const FILES_PER_MESSAGE = 10;
const MAX_PARTS = 50;

class Split {
  constructor(bot) {
    this.bot = bot;
    this.name = "split";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Split a CSV or TXT file into several smaller files")
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("A CSV or TXT file to split")
          .setRequired(true)
      )
      .addIntegerOption((option) =>
        option
          .setName("parts")
          .setDescription(`Number of files to create (2-${MAX_PARTS})`)
          .setRequired(false)
          .setMinValue(2)
          .setMaxValue(MAX_PARTS)
      )
      .addIntegerOption((option) =>
        option
          .setName("lines_per_file")
          .setDescription("Number of lines in each file (instead of parts)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(1000000)
      )
      .addBooleanOption((option) =>
        option
          .setName("shuffle")
          .setDescription("Shuffle the lines before splitting (default: false)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("keep_header")
          .setDescription("Repeat the CSV header at the top of every file (default: true)")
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

  // Splits rows into `parts` chunks whose sizes differ by at most one line.
  splitIntoParts(rows, parts) {
    const chunks = [];
    const baseSize = Math.floor(rows.length / parts);
    const remainder = rows.length % parts;
    let start = 0;
    for (let i = 0; i < parts; i++) {
      const size = baseSize + (i < remainder ? 1 : 0);
      chunks.push(rows.slice(start, start + size));
      start += size;
    }
    return chunks;
  }

  splitBySize(rows, size) {
    const chunks = [];
    for (let i = 0; i < rows.length; i += size) {
      chunks.push(rows.slice(i, i + size));
    }
    return chunks;
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const attachment = interaction.options.getAttachment("file");
      const parts = interaction.options.getInteger("parts");
      const linesPerFile = interaction.options.getInteger("lines_per_file");
      const shuffle = interaction.options.getBoolean("shuffle") ?? false;
      const keepHeader = interaction.options.getBoolean("keep_header") ?? true;

      if ((parts === null) === (linesPerFile === null)) {
        return await interaction.editReply({
          content: "❌ Please set **either** `parts` **or** `lines_per_file`.",
        });
      }

      if (!isTextFile(attachment)) {
        return await interaction.editReply({
          content: "❌ Please provide a `.csv` or `.txt` file.",
        });
      }

      const extension = getExtension(attachment.name);
      const isCsv = extension === ".csv";
      const lines = await readLines(attachment);

      let header = null;
      let rows = lines;
      if (isCsv && keepHeader) {
        [header, ...rows] = lines;
      }

      if (rows.length === 0) {
        return await interaction.editReply({ content: "❌ Empty file." });
      }

      if (shuffle) this.shuffleInPlace(rows);

      let chunks;
      if (parts !== null) {
        if (parts > rows.length) {
          return await interaction.editReply({
            content: `❌ Cannot split **${rows.length}** line(s) into **${parts}** files.`,
          });
        }
        chunks = this.splitIntoParts(rows, parts);
      } else {
        chunks = this.splitBySize(rows, linesPerFile);
        if (chunks.length > MAX_PARTS) {
          return await interaction.editReply({
            content: `❌ This would create **${chunks.length}** files (max ${MAX_PARTS}). Use a bigger \`lines_per_file\`.`,
          });
        }
        if (chunks.length === 1) {
          return await interaction.editReply({
            content: `❌ The file only has **${rows.length}** line(s): nothing to split with \`lines_per_file\` = ${linesPerFile}.`,
          });
        }
      }

      const baseName = getBaseName(attachment.name);
      const digits = String(chunks.length).length;
      const files = chunks.map((chunk, index) => {
        const content = header !== null ? [header, ...chunk] : chunk;
        const number = String(index + 1).padStart(Math.max(2, digits), "0");
        return new AttachmentBuilder(Buffer.from(content.join("\n"), "utf-8"), {
          name: `${baseName}_part${number}${extension}`,
        });
      });

      const sizes = chunks.map((c) => c.length);
      const minSize = Math.min(...sizes);
      const maxSize = Math.max(...sizes);
      const sizeLabel = minSize === maxSize ? `${minSize}` : `${minSize}-${maxSize}`;
      const content =
        `✂️ Split **${rows.length}** line(s) into **${chunks.length}** files of **${sizeLabel}** line(s)` +
        `${shuffle ? " *(shuffled)*" : ""}${header !== null ? " *(header kept)*" : ""}`;

      await interaction.editReply({ content, files: files.slice(0, FILES_PER_MESSAGE) });
      for (let i = FILES_PER_MESSAGE; i < files.length; i += FILES_PER_MESSAGE) {
        await interaction.followUp({ files: files.slice(i, i + FILES_PER_MESSAGE) });
      }
    } catch (error) {
      console.error("Split command error:", error);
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
        console.error("Split: could not send error reply:", replyError.message);
      }
    }
  }
}

module.exports = Split;

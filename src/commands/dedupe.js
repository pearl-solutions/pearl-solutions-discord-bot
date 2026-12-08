/**
 * Copyright (c) 2026 Pearl Solutions
 */

const {
  SlashCommandBuilder,
  AttachmentBuilder,
  MessageFlags,
} = require("discord.js");
const { getExtension, isTextFile, readLines } = require("../utils/textFile");

const MAX_FILES = 5;

// Matches a Gmail address anywhere in a line (e.g. in "email:password").
const GMAIL_REGEX = /([a-z0-9._%+-]+)@(?:gmail|googlemail)\.com/gi;

class Dedupe {
  constructor(bot) {
    this.bot = bot;
    this.name = "dedupe";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Remove duplicate lines from one or more CSV/TXT files")
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("A CSV or TXT file to deduplicate")
          .setRequired(true)
      );

    for (let i = 2; i <= MAX_FILES; i++) {
      this.data.addAttachmentOption((option) =>
        option
          .setName(`file${i}`)
          .setDescription(`Additional CSV or TXT file #${i} (duplicates are checked across all files)`)
          .setRequired(false)
      );
    }

    this.data
      .addBooleanOption((option) =>
        option
          .setName("merge")
          .setDescription("Merge all files into a single deduplicated file (default: false)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("case_sensitive")
          .setDescription("Treat lines that differ only by case as different (default: false)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("normalize_gmail")
          .setDescription("Treat Gmail dot-trick and +tag variants as the same address (default: false)")
          .setRequired(false)
      );
  }

  // The key two lines are compared on: same key = duplicate.
  buildKey(line, caseSensitive, normalizeGmail) {
    let key = line.trim();
    if (normalizeGmail) {
      key = key.replace(GMAIL_REGEX, (match, local) => {
        const base = local.split("+")[0].replace(/\./g, "");
        return `${base.toLowerCase()}@gmail.com`;
      });
    }
    return caseSensitive ? key : key.toLowerCase();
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
      const caseSensitive = interaction.options.getBoolean("case_sensitive") ?? false;
      const normalizeGmail = interaction.options.getBoolean("normalize_gmail") ?? false;

      const invalid = attachments.filter((a) => !isTextFile(a));
      if (invalid.length > 0) {
        return await interaction.editReply({
          content: `❌ Please provide \`.csv\` or \`.txt\` files only (invalid: ${invalid
            .map((a) => `\`${a.name}\``)
            .join(", ")}).`,
        });
      }

      const files = await Promise.all(
        attachments.map(async (attachment) => ({
          name: attachment.name,
          isCsv: getExtension(attachment.name) === ".csv",
          lines: await readLines(attachment),
        }))
      );

      const nonEmpty = files.filter((f) => f.lines.length > 0);
      if (nonEmpty.length === 0) {
        return await interaction.editReply({ content: "❌ Empty file(s)." });
      }

      // Duplicates are checked across every file: a line is kept only the first time it is seen.
      const seen = new Set();
      let totalBefore = 0;
      const results = nonEmpty.map((file) => {
        let header = null;
        let rows = file.lines;
        if (file.isCsv) {
          [header, ...rows] = file.lines;
        }

        const kept = [];
        for (const row of rows) {
          const key = this.buildKey(row, caseSensitive, normalizeGmail);
          if (!seen.has(key)) {
            seen.add(key);
            kept.push(row.trim());
          }
        }
        totalBefore += rows.length;
        return { name: file.name, header, rows: kept };
      });

      const outputs = [];
      if (merge) {
        // A single header (from the first CSV); headers that differ are kept as data.
        const header = results.find((r) => r.header !== null)?.header ?? null;
        const rows = [];
        for (const result of results) {
          if (result.header !== null && result.header !== header) rows.push(result.header);
          rows.push(...result.rows);
        }
        const extension = header !== null ? ".csv" : ".txt";
        outputs.push({
          name: `deduped_merged${extension}`,
          lines: header !== null ? [header, ...rows] : rows,
        });
      } else {
        for (const result of results) {
          outputs.push({
            name: `deduped_${result.name}`,
            lines: result.header !== null ? [result.header, ...result.rows] : result.rows,
          });
        }
      }

      const totalAfter = results.reduce((sum, r) => sum + r.rows.length, 0);
      const removed = totalBefore - totalAfter;

      const newAttachments = outputs.map(
        (o) => new AttachmentBuilder(Buffer.from(o.lines.join("\n"), "utf-8"), { name: o.name })
      );

      const settings = [
        caseSensitive ? "case-sensitive" : "case-insensitive",
        normalizeGmail ? "Gmail normalized" : null,
        merge ? "merged" : null,
      ].filter(Boolean).join(", ");

      let content = `🧹 Removed **${removed}** duplicate(s): **${totalBefore}** → **${totalAfter}** line(s) *(${settings})*`;
      const emptyNames = files.filter((f) => f.lines.length === 0).map((f) => `\`${f.name}\``);
      if (emptyNames.length > 0) {
        content += `\n⚠️ Skipped empty file(s): ${emptyNames.join(", ")}`;
      }

      await interaction.editReply({ content, files: newAttachments });
    } catch (error) {
      console.error("Dedupe command error:", error);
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
        console.error("Dedupe: could not send error reply:", replyError.message);
      }
    }
  }
}

module.exports = Dedupe;

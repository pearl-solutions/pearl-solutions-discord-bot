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

class Filter {
  constructor(bot) {
    this.bot = bot;
    this.name = "filter";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Filter lines from a file using a pattern or regex.")
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("Text file to filter (.txt, .csv)")
          .setRequired(true)
      )
      .addStringOption((option) =>
        option
          .setName("pattern")
          .setDescription("Pattern to match (plain text or regex if mode=regex)")
          .setRequired(true)
      )
      .addStringOption((option) =>
        option
          .setName("mode")
          .setDescription("Match mode (default: contains)")
          .setRequired(false)
          .addChoices(
            { name: "Contains",    value: "contains"   },
            { name: "Starts with", value: "startswith" },
            { name: "Ends with",   value: "endswith"   },
            { name: "Exact",       value: "exact"      },
            { name: "Regex",       value: "regex"      }
          )
      )
      .addBooleanOption((option) =>
        option
          .setName("invert")
          .setDescription("Invert the filter — keep lines that do NOT match (default: false)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("case_sensitive")
          .setDescription("Case-sensitive matching (default: false)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("trim")
          .setDescription("Trim whitespace from each line before matching (default: true)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("dedupe")
          .setDescription("Remove duplicate lines from the output (default: false)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("show_count")
          .setDescription("Show match count in the reply (default: true)")
          .setRequired(false)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      // ── Options ──────────────────────────────────────────
      const attachment   = interaction.options.getAttachment("file");
      const pattern      = interaction.options.getString("pattern");
      const mode         = interaction.options.getString("mode")          ?? "contains";
      const invert       = interaction.options.getBoolean("invert")       ?? false;
      const caseSensitive= interaction.options.getBoolean("case_sensitive")?? false;
      const trim         = interaction.options.getBoolean("trim")         ?? true;
      const dedupe       = interaction.options.getBoolean("dedupe")       ?? false;
      const showCount    = interaction.options.getBoolean("show_count")   ?? true;

      // ── Validate file ────────────────────────────────────
      if (!attachment.contentType?.startsWith("text/") &&
          !attachment.name?.match(/\.(txt|csv|log)$/i)) {
        return interaction.editReply({
          content: "❌ Please upload a `.txt`, `.csv` or `.log` file.",
          flags: MessageFlags.Ephemeral,
        });
      }

      // ── Fetch file content ───────────────────────────────
      const response = await fetch(attachment.url);
      if (!response.ok) throw new Error(`Failed to fetch file: ${response.statusText}`);
      const raw = await response.text();

      // ── Build lines ──────────────────────────────────────
      const lines = raw
        .split(/\r?\n/)
        .filter((l) => l.length > 0); // drop empty lines

      // ── Build matcher ────────────────────────────────────
      let matcher;

      if (mode === "regex") {
        let regex;
        try {
          regex = new RegExp(pattern, caseSensitive ? "" : "i");
        } catch {
          return interaction.editReply({
            content: `❌ Invalid regex pattern: \`${pattern}\``,
            flags: MessageFlags.Ephemeral,
          });
        }
        matcher = (line) => regex.test(line);
      } else {
        const pat = caseSensitive ? pattern : pattern.toLowerCase();
        matcher = (line) => {
          const l = caseSensitive ? line : line.toLowerCase();
          switch (mode) {
            case "startswith": return l.startsWith(pat);
            case "endswith":   return l.endsWith(pat);
            case "exact":      return l === pat;
            case "contains":
            default:           return l.includes(pat);
          }
        };
      }

      // ── Apply filter ─────────────────────────────────────
      let result = lines.filter((rawLine) => {
        const line = trim ? rawLine.trim() : rawLine;
        const match = matcher(line);
        return invert ? !match : match;
      });

      if (dedupe) {
        result = [...new Set(result)];
      }

      // ── Edge cases ───────────────────────────────────────
      if (result.length === 0) {
        return interaction.editReply({
          content: `🔍 No lines matched \`${pattern}\` (mode: **${mode}**${invert ? ", inverted" : ""}).`,
        });
      }

      // ── Build output file ────────────────────────────────
      const output     = result.join("\n");
      const buffer     = Buffer.from(output, "utf-8");
      const outName    = `filtered_${attachment.name ?? "output.txt"}`;
      const file       = new AttachmentBuilder(buffer, { name: outName });

      // ── Reply ────────────────────────────────────────────
      const modeLabel  = invert ? `NOT ${mode}` : mode;
      const countLabel = showCount
        ? `**${result.length}** line(s) matched out of **${lines.length}**`
        : "Done";

      await interaction.editReply({
        content: `🔍 ${countLabel} — pattern: \`${pattern}\` *(${modeLabel}${caseSensitive ? ", case-sensitive" : ""}${dedupe ? ", deduped" : ""})*`,
        files: [file],
      });
    } catch (error) {
      console.error("Error during filter command:", error);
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

module.exports = Filter;
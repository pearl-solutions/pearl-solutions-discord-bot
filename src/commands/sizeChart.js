/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const { SlashCommandBuilder, MessageFlags } = require("discord.js");

class SizeChart {
  constructor(bot) {
    this.bot = bot;
    this.name = "size_chart";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription(
        "Convert shoe sizes between EU, US Men, US Women, UK and CM systems.",
      )
      .addStringOption((option) =>
        option
          .setName("size")
          .setDescription("Size value to convert (e.g. 42, 9.5, 27.5)")
          .setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName("from")
          .setDescription("Source system (default: EU)")
          .setRequired(false)
          .addChoices(
            { name: "EU", value: "eu" },
            { name: "US Men", value: "us_men" },
            { name: "US Women", value: "us_wom" },
            { name: "UK", value: "uk" },
            { name: "CM", value: "cm" },
          ),
      )
      .addStringOption((option) =>
        option
          .setName("gender")
          .setDescription("Gender context for US sizing (default: men)")
          .setRequired(false)
          .addChoices(
            { name: "Men", value: "men" },
            { name: "Women", value: "women" },
          ),
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const rawSize = interaction.options.getString("size");
      const fromSys = interaction.options.getString("from") ?? "eu";
      const gender = interaction.options.getString("gender") ?? "men";

      // ── Conversion table ────────────────────────────────
      // Each row: [EU, US Men, US Women, UK, CM]
      const table = [
        [35, 4, 5.5, 2, 22],
        [35.5, 4.5, 6, 2.5, 22.5],
        [36, 5, 6.5, 3, 23],
        [36.5, 5.5, 7, 3.5, 23],
        [37, 6, 7.5, 4, 23.5],
        [37.5, 6.5, 8, 4.5, 23.5],
        [38, 6.5, 8.5, 5, 24],
        [38.5, 7, 8.5, 5.5, 24],
        [39, 7, 9, 6, 24.5],
        [39.5, 7.5, 9.5, 6, 25],
        [40, 8, 9.5, 6.5, 25],
        [40.5, 8.5, 10, 7, 25.5],
        [41, 8.5, 10.5, 7.5, 25.5],
        [41.5, 9, 11, 7.5, 26],
        [42, 9, 11, 8, 26.5],
        [42.5, 9.5, 11.5, 8.5, 27],
        [43, 10, 12, 9, 27.5],
        [43.5, 10.5, 12.5, 9, 28],
        [44, 10.5, 13, 9.5, 28],
        [44.5, 11, 13, 10, 28.5],
        [45, 11, 13.5, 10.5, 29],
        [45.5, 11.5, 14, 10.5, 29.5],
        [46, 12, 14.5, 11, 30],
        [46.5, 12.5, 15, 11.5, 30],
        [47, 13, 15, 12, 30.5],
        [47.5, 13, 15.5, 12, 31],
        [48, 13.5, 16, 12.5, 31],
        [48.5, 14, 16.5, 13, 31.5],
        [49, 14.5, 17, 13, 32],
        [50, 15, 17.5, 14, 32.5],
      ];

      const colIndex = { eu: 0, us_men: 1, us_wom: 2, uk: 3, cm: 4 };
      const colName = {
        eu: "EU",
        us_men: "US Men",
        us_wom: "US Women",
        uk: "UK",
        cm: "CM",
      };

      const inputVal = parseFloat(rawSize.replace(",", "."));
      if (isNaN(inputVal)) {
        return interaction.editReply({
          content:
            "❌ Invalid size value. Please enter a number (e.g. `42`, `9.5`).",
        });
      }

      const srcCol = colIndex[fromSys];

      // Find closest row
      let bestRow = null;
      let bestDiff = Infinity;
      for (const row of table) {
        const diff = Math.abs(row[srcCol] - inputVal);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestRow = row;
        }
      }

      if (!bestRow || bestDiff > 1) {
        return interaction.editReply({
          content: `❌ Size \`${rawSize}\` (${colName[fromSys]}) is out of the conversion table range (EU 35–50).`,
        });
      }

      // Build result embed-like message
      const exact = bestDiff === 0 ? "" : ` *(closest match)*`;

      const lines = [
        `EU **${bestRow[0]}** • US Men **${bestRow[1]}** • US Women **${bestRow[2]}** • UK **${bestRow[3]}** • CM **${bestRow[4]}**`,
      ];
      if (bestDiff !== 0) lines.push(`*closest match*`);

      await interaction.editReply({ content: lines.join("\n") });
    } catch (error) {
      console.error("Error during size_chart command:", error);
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

module.exports = SizeChart;

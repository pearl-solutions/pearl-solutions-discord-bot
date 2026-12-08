/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require("discord.js");
const { fetchStock, extractItemInfo } = require("../services/leclercService");

class Leclerc {
  constructor(bot) {
    this.bot = bot;
    this.name = "leclerc";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Check Leclerc stock for a product by EAN.")
      .addStringOption((option) =>
        option
          .setName("ean")
          .setDescription("Product EAN")
          .setRequired(true)
          .setMaxLength(20)
      )
      .addStringOption((option) =>
        option
          .setName("store_id")
          .setDescription("Leclerc store ID (default: 0100-0000)")
          .setRequired(false)
          .setMaxLength(20)
      )
      .addStringOption((option) =>
        option
          .setName("proxy")
          .setDescription("Optional proxy (ip:port:user:pass or user:pass@ip:port)")
          .setRequired(false)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const ean = interaction.options.getString("ean");
      const storeId = interaction.options.getString("store_id") || "0100-0000";
      const proxy = interaction.options.getString("proxy");

      const item = await fetchStock(ean, storeId, 15, proxy);
      const info = extractItemInfo(item);

      const embed = new EmbedBuilder()
        .setAuthor({
          name: "Pearl Solutions",
          iconURL: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        })
        .setTitle("Leclerc Stock Check")
        .setColor(0xffffff)
        .setURL(info.productUrl + "?from=pearl")
        .setThumbnail(info.image || null)
        .addFields(
          { name: "`Product`", value: info.title, inline: false },
          { name: "`Brand`", value: info.brand, inline: true },
          { name: "`EAN`", value: info.ean, inline: true },
          { name: "`Store`", value: storeId, inline: true },
          { name: "`Price`", value: `${info.price.toFixed(2)} €`, inline: true },
          { name: "`Stock`", value: String(info.stock), inline: true },
          { name: "`In Stock`", value: info.inStock ? "Yes" : "No", inline: true },
          { name: "`Link`", value: `[View on Leclerc](${info.productUrl}?from=pearl)`, inline: false }
        )
        .setTimestamp()
        .setFooter({
          text: "Pearl Solutions Group",
          iconURL: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        });

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error("Leclerc command error:", error);

      const errorMessage = error.message || "Unknown error";
      const isProductNotFound = errorMessage.includes("No product returned by Leclerc API");

      let content;
      if (isProductNotFound) {
        content = `❌ ${errorMessage}`;
      } else {
        content = `❌ An error occurred while checking stock: ${errorMessage}\n\nYou should probably use a proxy with the \`proxy\` option.`;
      }

      const errorResponse = {
        content,
        flags: MessageFlags.Ephemeral,
      };

      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(errorResponse);
      } else {
        await interaction.reply(errorResponse);
      }
    }
  }
}

module.exports = Leclerc;

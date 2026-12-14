/**
 * Copyright (c) 2026 Pearl Solutions
 */

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require("discord.js");
const { fetchMicromaniaStock } = require("../services/micromaniaService");

const MAX_STORES_SHOWN = 25;

class Micromania {
  constructor(bot) {
    this.bot = bot;
    this.name = "micromania";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Check the exact stock of a Micromania product in every store in France.")
      .addStringOption((option) =>
        option
          .setName("product")
          .setDescription("Product URL or product ID (e.g. 153480)")
          .setRequired(true)
          .setMaxLength(300)
      )
      .addBooleanOption((option) =>
        option
          .setName("web_stock")
          .setDescription("Also compute the exact online stock (slower, about 30s; default: false)")
          .setRequired(false)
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

      const product = interaction.options.getString("product");
      const includeWeb = interaction.options.getBoolean("web_stock") || false;
      const proxy = interaction.options.getString("proxy");

      const stock = await fetchMicromaniaStock(product, { proxy, includeWeb });

      const shown = stock.storesWithStock.slice(0, MAX_STORES_SHOWN);
      let storeLines = shown
        .map((s) => `**${s.stock}** × ${s.name} — ${s.postalCode} ${s.city}`)
        .join("\n");
      if (stock.storesWithStock.length > shown.length) {
        storeLines += `\n… and ${stock.storesWithStock.length - shown.length} more store(s)`;
      }
      if (storeLines.length > 1024) {
        storeLines = storeLines.slice(0, 1020) + "…";
      }

      const fields = [
        { name: "`Product`", value: stock.name || `#${stock.pid}`, inline: false },
        { name: "`PID`", value: stock.pid, inline: true },
        { name: "`EAN`", value: stock.ean || "N/A", inline: true },
        { name: "`Price`", value: stock.price !== null ? `${stock.price.toFixed(2)} €` : "N/A", inline: true },
        {
          name: "`Web`",
          value: stock.webAvailable === null ? "Unknown" : stock.webAvailable ? "In stock" : "Out of stock",
          inline: true,
        },
      ];
      if (stock.web) {
        fields.push({
          name: "`Web quantity`",
          value: stock.web.exact !== null ? String(stock.web.exact) : `≥ ${stock.web.atLeast}`,
          inline: true,
        });
      }
      if (stock.replenishmentDate) {
        fields.push({ name: "`Back in stock`", value: stock.replenishmentDate, inline: true });
      }
      fields.push(
        {
          name: "`Stores`",
          value: `${stock.totalStoreUnits} unit(s) in ${stock.storesWithStock.length}/${stock.storesChecked} store(s)`,
          inline: false,
        },
        { name: "`Stock by store`", value: storeLines || "No store has this product in stock", inline: false },
        { name: "`Link`", value: `[View on Micromania](${stock.url})`, inline: false }
      );

      const embed = new EmbedBuilder()
        .setAuthor({
          name: "Pearl Solutions",
          iconURL: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        })
        .setTitle("Micromania Stock Check")
        .setColor(0xffffff)
        .setURL(stock.url)
        .addFields(fields)
        .setTimestamp()
        .setFooter({
          text: "Pearl Solutions Group",
          iconURL: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        });

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error("Micromania command error:", error);

      const errorResponse = {
        content: `❌ An error occurred while checking stock: ${error.message || "Unknown error"}\n\nMicromania is protected by Imperva, you might need a proxy with the \`proxy\` option.`,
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

module.exports = Micromania;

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
  EmbedBuilder,
} = require("discord.js");
const { getAddressesInRadius } = require("../services/geocoderService");

function removeAccents(str) {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

class Geocoder {
  constructor(bot) {
    this.bot = bot;
    this.name = "geocoder";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Find addresses around a location within a given radius.")
      .addStringOption((option) =>
        option
          .setName("address")
          .setDescription("Address to search around")
          .setRequired(true)
          .setMaxLength(100)
      )
      .addIntegerOption((option) =>
        option
          .setName("radius")
          .setDescription("Radius in meters (default: 1000)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(5000)
      )
      .addBooleanOption((option) =>
        option
          .setName("unique_street")
          .setDescription("Keep only one address per street")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("remove_accents")
          .setDescription("Remove accents from all addresses")
          .setRequired(false)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();
      const address = interaction.options.getString("address");
      const radius = interaction.options.getInteger("radius") || 1000;
      const uniqueStreet = interaction.options.getBoolean("unique_street") || false;
      const removeAccentsOption = interaction.options.getBoolean("remove_accents") || false;

      let addresses;
      try {
        addresses = await getAddressesInRadius(address, radius);
      } catch (err) {
        return await interaction.editReply({
          content: `❌ Error: ${err.message || "Cannot find any data"}`,
        });
      }

      if (addresses.length === 0) {
        return await interaction.editReply({
          content: `❌ No addresses found within a radius of ${radius}m around **${address}**`,
        });
      }

      if (uniqueStreet) {
        const seenStreets = new Map();
        addresses = addresses.filter((addr) => {
          const streetKey = `${addr.street}-${addr.postalCode}`.toLowerCase().trim();
          if (seenStreets.has(streetKey)) return false;
          seenStreets.set(streetKey, true);
          return true;
        });
      }

      const embed = new EmbedBuilder()
        .setAuthor({
          name: "Pearl Solutions",
          iconURL: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        })
        .setTitle("🗺️ Geocoding Result")
        .setColor(0xffffff)
        .addFields(
          { name: "📍 Address", value: address, inline: false },
          { name: "📏 Radius", value: `${radius} meters`, inline: true },
          {
            name: "📊 Addresses found",
            value: `${addresses.length}`,
            inline: true,
          },
          {
            name: "🔀 Unique street",
            value: uniqueStreet ? "Yes" : "No",
            inline: true,
          },
          {
            name: "🔤 Remove accents",
            value: removeAccentsOption ? "Yes" : "No",
            inline: true,
          }
        )
        .setTimestamp()
        .setFooter({
          text: "Pearl Solutions Group",
          iconURL: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        });

      await interaction.editReply({
        embeds: [embed],
      });

      const csvHeader = "City,PostalCode,Address,Full Address,Distance (m)\n";
      const csvRows = addresses
        .map((addr) => {
          let city = addr.city.replace(/,/g, "");
          let street = addr.number + " " + addr.street;
          let fullAddress = addr.fullAddress.replace(/,/g, "");
          const postalCode = addr.postalCode;
          const distance = (addr.distance || 0).toFixed(2);

          if (removeAccentsOption) {
            city = removeAccents(city);
            street = removeAccents(street);
            fullAddress = removeAccents(fullAddress);
          }

          return `${city},${postalCode},"${street}","${fullAddress}",${distance}`;
        })
        .join("\n");
      const csvContent = csvHeader + csvRows;
      const buffer = Buffer.from(csvContent, "utf-8");
      const attachment = new AttachmentBuilder(buffer, {
        name: "addresses.csv",
      });
      await interaction.followUp({
        files: [attachment],
      });
    } catch (error) {
      console.error("Geocoder error:", error);
      const errorMessage = error.message || "Unknown error";
      await interaction.editReply({
        content: `❌ An error happened: ${errorMessage}`,
      });
    }
  }
}
module.exports = Geocoder;

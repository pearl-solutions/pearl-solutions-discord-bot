/**
 * Copyright (c) 2026 Pearl Solutions
 */

const { EmbedBuilder, MessageFlags, RESTJSONErrorCodes } = require("discord.js");
const Ping = require("../commands/ping");
const Jigg = require("../commands/jigg");
const Catchall = require("../commands/catchall");
const Phone = require("../commands/phone");
const Dottrick = require("../commands/dottrick");
const ProxyTest = require("../commands/proxytest");
const Geocoder = require("../commands/geocoder");
const Plustrick = require("../commands/plustrick");
const NameGenerator = require("../commands/nameGenerator");
const ForcePromoZal = require("../commands/forcePromoZal");
const Suffixer = require("../commands/suffixer");
const Help = require("../commands/help");
const Shuffle = require("../commands/shuffle");
const SizeChart = require("../commands/sizeChart");
const Filter = require("../commands/filter");
const Leclerc = require("../commands/leclerc");
const Dedupe = require("../commands/dedupe");
const Split = require("../commands/split");
const ProxyFormat = require("../commands/proxyFormat");
const Password = require("../commands/password");
const Micromania = require("../commands/micromania");

class CommandHandler {
  constructor(bot) {
    this.bot = bot;
    this.commands = new Map();
    this.loadCommands();
  }

  loadCommands() {
    const commands = [
      new Ping(this.bot),
      new Jigg(this.bot),
      new Phone(this.bot),
      new Catchall(this.bot),
      new Dottrick(this.bot),
      new ProxyTest(this.bot),
      new Geocoder(this.bot),
      new Plustrick(this.bot),
      new NameGenerator(this.bot),
      new ForcePromoZal(this.bot),
      new Suffixer(this.bot),
      new Shuffle(this.bot),
      new Help(this.bot),
      new SizeChart(this.bot),
      new Filter(this.bot),
      new Leclerc(this.bot),
      new Dedupe(this.bot),
      new Split(this.bot),
      new ProxyFormat(this.bot),
      new Password(this.bot),
      new Micromania(this.bot),
    ];

    commands.forEach((command) => {
      this.commands.set(command.name, command);
    });
  }

  async registerCommands() {
    const commandsData = [];

    this.commands.forEach((command) => {
      commandsData.push(command.data);
    });

    try {
      await this.bot.client.application.commands.set(commandsData);
      console.log(`Registered ${commandsData.length} slash commands.`);
    } catch (error) {
      console.error("Error while pushing commands:", error);
    }
  }

  formatOptions(options) {
    if (!options || options.length === 0) {
      return "*No arguments*";
    }

    return options
      .map((option) => {
        const value =
          option.options && option.options.length > 0
            ? `\n${this.formatOptions(option.options)}`
            : option.value !== undefined
              ? `\`\`${String(option.value)}\`\``
              : "*empty*";
        return `• \`${option.name}\` : ${value}`;
      })
      .join("\n");
  }

  async logCommand(interaction) {
    try {
      const channelId = this.bot.config.logChannelId;
      if (!channelId) {
        return;
      }

      const channel = this.bot.client.channels.cache.get(channelId);
      if (!channel || !channel.isTextBased()) {
        console.warn(`Log channel ${channelId} not found or not text-based.`);
        return;
      }

      const args = this.formatOptions(interaction.options.data);
      const guildInfo = interaction.guild
        ? `${interaction.guild.name} (\`${interaction.guild.id}\`)`
        : "DM";

      const embed = new EmbedBuilder()
        .setAuthor({
          name: "Pearl Solutions",
          iconURL: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        })
        .setColor(0xffffff)
        .setTitle("📋 Command executed")
        .addFields(
          { name: "Command", value: `\`/${interaction.commandName}\``, inline: true },
          { name: "User", value: `<@${interaction.user.id}> (\`${interaction.user.tag}\` — \`${interaction.user.id}\`)`, inline: true },
          { name: "Server", value: guildInfo, inline: true },
          { name: "Arguments", value: args || "*No arguments*" }
        )
        .setTimestamp()
        .setFooter({
          text: "Pearl Solutions Group",
          iconURL: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png",
        });

      await channel.send({ embeds: [embed] });
    } catch (error) {
      console.error("Error while logging command:", error);
    }
  }

  async handle(interaction) {
    const command = this.commands.get(interaction.commandName);

    if (!command) {
      return this.safeReply(interaction, {
        content: "❌ Command not found",
        flags: MessageFlags.Ephemeral,
      });
    }

    // Not awaited: Discord only gives 3s to acknowledge the interaction,
    // a slow log channel must not delay the command's deferReply.
    this.logCommand(interaction);

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(`Command error ${interaction.commandName}:`, error);

      await this.safeReply(interaction, {
        content: "❌ An error has occurred",
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  async safeReply(interaction, response) {
    try {
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(response);
      } else {
        await interaction.reply(response);
      }
    } catch (error) {
      // Interaction expired (>3s without ack) or already acknowledged: nothing left to answer.
      if (
        error.code === RESTJSONErrorCodes.UnknownInteraction ||
        error.code === RESTJSONErrorCodes.InteractionHasAlreadyBeenAcknowledged
      ) {
        return;
      }
      console.error("Error while replying to interaction:", error);
    }
  }
}

module.exports = CommandHandler;

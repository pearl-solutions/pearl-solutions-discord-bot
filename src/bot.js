/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const { Client, GatewayIntentBits, ActivityType } = require("discord.js");
const CommandHandler = require("./handlers/commandHandler");
const MessagesHandler = require("./handlers/messagesHandler");

class Bot {
  constructor(config) {
    this.config = config;
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
      ],
      // Set through the client options so discord.js re-applies it after every reconnect.
      presence: this.buildPresence(config.presence),
    });

    this.commandHandler = new CommandHandler(this);
    this.messagesHandler = new MessagesHandler(this);

    this.setupEventListeners();
  }

  buildPresence(presence) {
    if (!presence || !presence.name) {
      return undefined;
    }

    return {
      status: presence.status || "online",
      activities: [
        {
          name: presence.name,
          type: presence.type ?? ActivityType.Watching,
        },
      ],
    };
  }

  setupEventListeners() {
    this.client.once("ready", async () => {
      console.log(`Logged in as ${this.client.user.tag}`);
      await this.commandHandler.registerCommands();
    });

    this.client.on("interactionCreate", async (interaction) => {
      try {
        if (interaction.isChatInputCommand()) {
          await this.commandHandler.handle(interaction);
        }
      } catch (error) {
        console.error("Error while handling interaction:", error);
      }
    });

    this.client.on("messageCreate", async (message) => {
      try {
        await this.messagesHandler.handle(message);
      } catch (error) {
        console.error("Error while handling message:", error);
      }
    });

    // Without an "error" listener, any rejected async listener crashes the process.
    this.client.on("error", (error) => {
      console.error("Discord client error:", error);
    });
  }

  async start() {
    await this.client.login(this.config.token);
  }

  async close() {
    await this.client.destroy();
  }
}

module.exports = Bot;

/**
 * Copyright (c) 2026 Pearl Solutions
 */

const PING_RESPONSES = [
  "I was sleeping 😴",
  "what now",
  "do you actually need me or are you just bored?",
  "yeah yeah I'm here, barely",
  "👁️",
  "didn't see you coming",
  "still running, don't worry",
  "stop pinging me for nothing pls",
  "present. kind of.",
  "you woke me up for that?",
  "... yes?",
  "oh it's you again",
  "totally working right now (no)",
];

class MessagesHandler {
  constructor(bot) {
    this.bot = bot;
  }

  async handle(message) {
    // Only react to a direct @mention of the bot: by default mentions.has() is
    // also true for @everyone/@here, for a role the bot holds and for a reply
    // to one of the bot's messages.
    const isDirectMention = message.mentions.has(this.bot.client.user, {
      ignoreEveryone: true,
      ignoreRoles: true,
      ignoreRepliedUser: true,
    });

    if (isDirectMention && !message.author.bot) {
      const response = PING_RESPONSES[Math.floor(Math.random() * PING_RESPONSES.length)];
      message.reply(response);
      return;
    }
  }
}

module.exports = MessagesHandler;

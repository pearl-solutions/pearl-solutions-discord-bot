/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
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
    if (message.mentions.has(this.bot.client.user) && !message.author.bot) {
      const response = PING_RESPONSES[Math.floor(Math.random() * PING_RESPONSES.length)];
      message.reply(response);
      return;
    }
  }
}

module.exports = MessagesHandler;

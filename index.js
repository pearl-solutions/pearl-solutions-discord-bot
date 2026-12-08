/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const fs = require("node:fs");
const path = require("node:path");
const Bot = require("./src/bot");

const CONFIG_PATH = path.join(__dirname, "config.json");

if (!fs.existsSync(CONFIG_PATH)) {
  console.error("Missing config.json: copy config.example.json to config.json and fill in your bot token.");
  process.exit(1);
}

const config = require(CONFIG_PATH);
const bot = new Bot(config);

process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection:", error);
});

const shutdown = async () => {
  console.log("\nStopping...");
  await bot.close();
  process.exit(0);
};

// SIGTERM is what `docker stop` sends.
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

bot.start();

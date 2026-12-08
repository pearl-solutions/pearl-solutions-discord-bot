/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

// CI sanity check: loads every command without connecting to Discord and makes sure
// each slash command definition is valid, uniquely named and listed in /help.

const fs = require("node:fs");
const path = require("node:path");
const Bot = require("../src/bot");

const config = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.example.json"), "utf8"));
const bot = new Bot(config);
const errors = [];

const commands = [...bot.commandHandler.commands.values()];
const names = new Set();

for (const command of commands) {
  try {
    const data = command.data.toJSON();
    if (data.name !== command.name) {
      errors.push(`${command.name}: data name "${data.name}" does not match command name`);
    }
  } catch (error) {
    errors.push(`${command.name}: invalid slash command definition: ${error.message}`);
  }

  if (names.has(command.name)) {
    errors.push(`${command.name}: duplicate command name`);
  }
  names.add(command.name);
}

// Every command file must be registered in the command handler.
const commandsDir = path.join(__dirname, "..", "src", "commands");
const registered = new Set(commands.map((command) => command.constructor));
for (const file of fs.readdirSync(commandsDir).filter((f) => f.endsWith(".js"))) {
  const CommandClass = require(path.join(commandsDir, file));
  if (!registered.has(CommandClass)) {
    errors.push(`src/commands/${file} is not registered in src/handlers/commandHandler.js`);
  }
}

// Every command except /help must be documented in /help.
const helpSource = fs.readFileSync(path.join(commandsDir, "help.js"), "utf8");
for (const name of names) {
  if (name !== "help" && !helpSource.includes(`name: "${name}"`)) {
    errors.push(`${name}: missing from COMMANDS_LIST in src/commands/help.js`);
  }
}

bot.client.destroy();

if (errors.length > 0) {
  console.error(`✖ ${errors.length} problem(s):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

console.log(`✔ ${commands.length} commands loaded and valid: ${[...names].join(", ")}`);

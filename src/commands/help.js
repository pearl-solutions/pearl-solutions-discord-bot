/**
 * Copyright (c) 2026 Pearl Solutions
 */

const {
  SlashCommandBuilder,
  MessageFlags,
} = require("discord.js");

// Commands shown by /help. Keep this list in sync when adding or changing a command.
const COMMANDS_LIST = [
  { name: "ping", desc: "Check the bot's latency and response time", options: "" },
  { name: "jigg", desc: "Jigg a word by doubling letters, typos, or phonetic variations — numbers and spaces are never modified", options: "`input` *(required)* • `count` *(optional, default: 50, max: 10 000)* • `mode_insert` / `mode_typo` / `mode_jigg` *(optional, toggle modes)* • `insert_min` / `insert_max` / `insert_count` / `insert_charset` *(optional)* • `typo_phonetic` / `typo_phonetic_chance` / `typo_subs_min` / `typo_subs_max` *(optional)* • `jigg_rep_min` / `jigg_rep_max` / `jigg_letters_min` / `jigg_letters_max` *(optional)* • `protect_numbers` / `protect_caps` / `include_original` / `deduplicate` *(optional)*" },
  { name: "phone", desc: "Generate random phone numbers according to your schema", options: "`schema` *(required)* • `count` *(optional, default: 10)*" },
  { name: "catchall", desc: "Generate catch-all email addresses for a given domain", options: "`domain` *(required)* • `count` *(optional, default: 50)*" },
  { name: "dottrick", desc: "Generate email address variants by playing with dots", options: "`email` *(required)* • `count` *(optional, default: 50)*" },
  { name: "proxytest", desc: "Test a proxy or a list of proxies", options: "`file` *(required)* • `concurrent` *(optional, default: 50)* • `url` *(optional, default: google.com)*" },
  { name: "geocoder", desc: "Find addresses around a location within a given radius", options: "`address` *(required)* • `radius` *(optional, default: 1000m, max: 5000m)* • `unique_street` *(optional, one address per street)* • `remove_accents` *(optional, strip accents from output)*" },
  { name: "plustrick", desc: "Generate email address variants using the `+` tag", options: "`email` *(optional)* • `file` *(optional, emails file)* • `count` *(optional, default: 50)* • `length` *(optional, default: 8)*" },
  { name: "suffixer", desc: "Generate a numerical sequence after a specific text", options: "`text` *(required)* • `quantity` *(required)* • `separator` *(optional, default: -)*" },
  { name: "generate_name", desc: "Generate random first and last name pairs and export them as a CSV file", options: "`count` *(optional, default: 1000, max: 100 000)*" },
  { name: "force_promo_zal", desc: "Add \"FORCE_\" in front of every promo code provided.", options: "`file` *(optional)* • `codes` *(optional)*" },
  { name: "shuffle", desc: "Shuffle the lines of up to 10 CSV/TXT files (CSV headers are kept), separately or merged into one file", options: "`file` *(required)* • `file2` … `file10` *(optional)* • `merge` *(optional, default: false)*" },
  { name: "size_chart", desc: "Convert shoe sizes between EU, US Men, US Women, UK and CM systems", options: "`size` *(required)* • `from` *(optional, default: EU — choices: EU / US Men / US Women / UK / CM)* • `gender` *(optional, default: men)*" },
  { name: "filter", desc: "Filter lines from a file using a pattern or regex", options: "`file` *(required)* • `pattern` *(required)* • `mode` *(optional, default: contains — choices: contains / starts with / ends with / exact / regex)* • `invert` *(optional)* • `case_sensitive` *(optional)* • `trim` *(optional, default: true)* • `dedupe` *(optional)* • `show_count` *(optional, default: true)*" },
  { name: "leclerc", desc: "Check Leclerc stock for a product by EAN", options: "`ean` *(required)* • `store_id` *(optional, default: 0100-0000)* • `proxy` *(optional, ip:port:user:pass or user:pass@ip:port)*" },
  { name: "dedupe", desc: "Remove duplicate lines from up to 5 CSV/TXT files (CSV headers are kept, duplicates are checked across all files)", options: "`file` *(required)* • `file2` … `file5` *(optional)* • `merge` *(optional, default: false)* • `case_sensitive` *(optional, default: false)* • `normalize_gmail` *(optional, Gmail dot-trick and +tag variants count as one address)*" },
  { name: "split", desc: "Split a CSV/TXT file into several smaller files", options: "`file` *(required)* • `parts` *(2-50)* **or** `lines_per_file` • `shuffle` *(optional, default: false)* • `keep_header` *(optional, default: true)*" },
  { name: "proxy_format", desc: "Convert a list of proxies from one format to another", options: "`to` *(required — choices: ip:port:user:pass / user:pass@ip:port / http:// / socks5://)* • `file` *(optional)* • `proxies` *(optional, pasted list)*" },
  { name: "password", desc: "Generate strong random passwords, or email:password pairs from a list of emails (only visible to you)", options: "`count` *(optional, default: 10)* • `length` *(optional, default: 16, min: 8)* • `symbols` *(optional, default: true)* • `file` *(optional, emails file)* • `separator` *(optional, default: :)*" },
  { name: "micromania", desc: "Check the exact stock of a Micromania product in every store in France", options: "`product` *(required, URL or product ID)* • `web_stock` *(optional, default: false, also computes the exact online stock)* • `proxy` *(optional, ip:port:user:pass or user:pass@ip:port)*" },
];

// Discord limits: 4096 characters per embed description, 6000 characters and 10 embeds per message.
const MAX_DESCRIPTION_LENGTH = 4000;
const MAX_MESSAGE_LENGTH = 5500;
const MAX_EMBEDS_PER_MESSAGE = 10;

class Help {
  constructor(bot) {
    this.bot = bot;
    this.name = "help";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Display the list of available commands.");
  }

  // Splits the command list into embed descriptions that fit Discord's limits.
  buildDescriptions() {
    const descriptions = [];
    let current = "Here is a brief list and description of the commands offered by Pearl Solutions";

    COMMANDS_LIST.forEach(cmd => {
      let block = `<a:1217195172828283020:1545740608243761222> **/${cmd.name}**\n- ${cmd.desc}`;
      if (cmd.options) {
        block += `\n- Options: ${cmd.options}`;
      }

      if (current.length + block.length + 2 > MAX_DESCRIPTION_LENGTH) {
        descriptions.push(current);
        current = block;
      } else {
        current += `\n\n${block}`;
      }
    });
    descriptions.push(current);

    return descriptions;
  }

  async execute(interaction) {
    try {
      const descriptions = this.buildDescriptions();
      const embeds = descriptions.map((description, index) => {
        const embed = { description, color: 0xffffff };
        if (index === 0) {
          embed.author = {
            name: "Pearl Solutions",
            icon_url: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png"
          };
          embed.title = "Pearl Solutions Discord Bot Help";
          embed.url = "https://pearl-solutions.eu/";
        }
        if (index === descriptions.length - 1) {
          embed.footer = {
            text: "Pearl Solutions Group",
            icon_url: "https://i.ibb.co/fdYpNgWC/Pearl-Solutions-Tavola-disegno-1-03.png"
          };
          embed.timestamp = new Date().toISOString();
        }
        return embed;
      });

      // Group the embeds into as few messages as the limits allow.
      const messages = [];
      let batch = [];
      let batchLength = 0;
      embeds.forEach(embed => {
        const length = embed.description.length + (embed.title?.length ?? 0)
          + (embed.author?.name.length ?? 0) + (embed.footer?.text.length ?? 0);
        if (batch.length > 0 &&
            (batchLength + length > MAX_MESSAGE_LENGTH || batch.length === MAX_EMBEDS_PER_MESSAGE)) {
          messages.push(batch);
          batch = [];
          batchLength = 0;
        }
        batch.push(embed);
        batchLength += length;
      });
      messages.push(batch);

      await interaction.reply({ embeds: messages[0] });
      for (const extra of messages.slice(1)) {
        await interaction.followUp({ embeds: extra });
      }
    } catch (error) {
      console.error("Help error:", error);
      const errorResponse = {
        content: "❌ An error has occurred during command execution.",
        flags: MessageFlags.Ephemeral,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(errorResponse);
      } else {
        await interaction.reply(errorResponse);
      }
    }
  }
}

module.exports = Help;

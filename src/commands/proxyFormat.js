/**
 * Copyright (c) 2026 Pearl Solutions
 */

const {
  SlashCommandBuilder,
  AttachmentBuilder,
  MessageFlags,
} = require("discord.js");
const { isTextFile, readLines } = require("../utils/textFile");

const FORMATS = {
  colon: "ip:port:user:pass",
  at: "user:pass@ip:port",
  http: "http://user:pass@ip:port",
  socks5: "socks5://user:pass@ip:port",
};

const isPort = (value) => /^\d{1,5}$/.test(value) && Number(value) <= 65535;
// An IP address or a domain name (has at least one dot), or localhost.
const isHost = (value) => value === "localhost" || /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value);

class ProxyFormat {
  constructor(bot) {
    this.bot = bot;
    this.name = "proxy_format";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Convert a list of proxies from one format to another")
      .addStringOption((option) =>
        option
          .setName("to")
          .setDescription("Output format")
          .setRequired(true)
          .addChoices(
            ...Object.entries(FORMATS).map(([value, name]) => ({ name, value }))
          )
      )
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("A .txt file with one proxy per line")
          .setRequired(false)
      )
      .addStringOption((option) =>
        option
          .setName("proxies")
          .setDescription("Proxies separated by spaces, commas or new lines")
          .setRequired(false)
      );
  }

  // Reads any common proxy format and returns { host, port, user, pass } (user/pass may be null).
  parseProxy(line) {
    let value = line.trim().replace(/^(?:https?|socks[45]h?):\/\//i, "");
    if (!value) return null;

    let hostPort;
    let auth = null;

    const at = value.lastIndexOf("@");
    if (at !== -1) {
      const left = value.substring(0, at);
      const right = value.substring(at + 1);
      // Accept both "user:pass@ip:port" and "ip:port@user:pass".
      const rightIsHost = isPort(right.split(":").pop());
      const leftIsHost = isPort(left.split(":").pop());
      if (!rightIsHost && leftIsHost) {
        hostPort = left;
        auth = right;
      } else {
        hostPort = right;
        auth = left;
      }
    } else {
      const parts = value.split(":");
      // "user:pass:ip:port": the host is at the end (checked first, so a numeric password is not read as a port).
      const hostAtEnd =
        parts.length === 4 && isPort(parts[3]) && isHost(parts[2]) && !isHost(parts[0]);

      if (parts.length === 2) {
        hostPort = value;
      } else if (hostAtEnd) {
        hostPort = `${parts[2]}:${parts[3]}`;
        auth = `${parts[0]}:${parts[1]}`;
      } else if (parts.length >= 4 && isPort(parts[1])) {
        // ip:port:user:pass (the password may contain ":")
        hostPort = `${parts[0]}:${parts[1]}`;
        auth = parts.slice(2).join(":");
      } else {
        return null;
      }
    }

    const hostParts = hostPort.split(":");
    if (hostParts.length !== 2 || !hostParts[0] || !isPort(hostParts[1])) return null;

    let user = null;
    let pass = null;
    if (auth !== null) {
      const colon = auth.indexOf(":");
      if (colon === -1) return null;
      user = auth.substring(0, colon);
      pass = auth.substring(colon + 1);
      if (!user) return null;
    }

    return { host: hostParts[0], port: hostParts[1], user, pass };
  }

  formatProxy(proxy, format) {
    const hostPort = `${proxy.host}:${proxy.port}`;
    const auth = proxy.user !== null ? `${proxy.user}:${proxy.pass}` : null;

    switch (format) {
      case "colon":
        return auth ? `${hostPort}:${auth}` : hostPort;
      case "at":
        return auth ? `${auth}@${hostPort}` : hostPort;
      case "http":
      case "socks5":
        return `${format}://${auth ? `${auth}@` : ""}${hostPort}`;
      default:
        throw new Error(`Unknown proxy format: ${format}`);
    }
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const format = interaction.options.getString("to");
      const attachment = interaction.options.getAttachment("file");
      const text = interaction.options.getString("proxies");

      if (!attachment && !text) {
        return await interaction.editReply({
          content: "❌ Please provide a `.txt` file **or** paste your proxies in the `proxies` option.",
        });
      }

      const lines = [];
      if (attachment) {
        if (!isTextFile(attachment)) {
          return await interaction.editReply({
            content: "❌ Please provide a `.txt` or `.csv` file.",
          });
        }
        lines.push(...(await readLines(attachment)));
      }
      if (text) {
        lines.push(...text.split(/[\s,;]+/));
      }

      const proxies = lines
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#"));

      if (proxies.length === 0) {
        return await interaction.editReply({ content: "❌ No proxies found." });
      }

      const converted = [];
      const invalid = [];
      for (const line of proxies) {
        const proxy = this.parseProxy(line);
        if (proxy) converted.push(this.formatProxy(proxy, format));
        else invalid.push(line);
      }

      if (converted.length === 0) {
        return await interaction.editReply({
          content: `❌ None of the **${proxies.length}** line(s) is a valid proxy.`,
        });
      }

      const files = [
        new AttachmentBuilder(Buffer.from(converted.join("\n"), "utf-8"), { name: "proxies.txt" }),
      ];
      if (invalid.length > 0) {
        files.push(
          new AttachmentBuilder(Buffer.from(invalid.join("\n"), "utf-8"), { name: "invalid_proxies.txt" })
        );
      }

      let content = `🔁 Converted **${converted.length}** proxy(ies) to \`${FORMATS[format]}\`.`;
      if (invalid.length > 0) {
        content += `\n⚠️ **${invalid.length}** line(s) could not be read (see \`invalid_proxies.txt\`).`;
      }

      await interaction.editReply({ content, files });
    } catch (error) {
      console.error("Proxy format command error:", error);
      const errorResponse = {
        content: "❌ An error has occurred during command execution.",
        flags: MessageFlags.Ephemeral,
      };

      try {
        if (interaction.deferred) {
          await interaction.editReply(errorResponse);
        } else {
          await interaction.reply(errorResponse);
        }
      } catch (replyError) {
        console.error("Proxy format: could not send error reply:", replyError.message);
      }
    }
  }
}

module.exports = ProxyFormat;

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
} = require("discord.js");
const axios = require("axios");
const { HttpsProxyAgent } = require("https-proxy-agent");

class ProxyTest {
  constructor(bot) {
    this.bot = bot;
    this.name = "proxytest";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Tests proxies and returns ping results.")
      .addAttachmentOption((option) =>
        option
          .setName("file")
          .setDescription("Proxy file (ip:port:user:pass format, one per line)")
          .setRequired(true)
      )
      .addStringOption((option) =>
        option
          .setName("url")
          .setDescription(
            "URL to test proxies against (default: https://www.google.com)"
          )
          .setRequired(false)
      )
      .addIntegerOption((option) =>
        option
          .setName("concurrent")
          .setDescription("Max concurrent tests (default: 50)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(100)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const file = interaction.options.getAttachment("file");
      const testUrl =
        interaction.options.getString("url") || "https://www.google.com";
      const maxConcurrent = interaction.options.getInteger("concurrent") || 50;

      if (!file) {
        return await interaction.editReply({
          content: "❌ Please provide a proxy file.",
          flags: MessageFlags.Ephemeral,
        });
      }

      const response = await axios.get(file.url);
      const proxyLines = response.data
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#"));

      if (proxyLines.length === 0) {
        return await interaction.editReply({
          content: "❌ No valid proxies found in file.",
          flags: MessageFlags.Ephemeral,
        });
      }

      await interaction.editReply({
        content: `⏳ Testing ${proxyLines.length} proxy(ies) against \`${testUrl}\`...\n🔄 Max concurrent: ${maxConcurrent}`,
      });

      const testProxy = async (proxyLine) => {
        const parts = proxyLine.trim().split(":");
        if (parts.length !== 4) {
          return { proxy: proxyLine, ping: "INVALID_FORMAT" };
        }

        const [ip, port, user, pass] = parts;
        const proxyUrl = `http://${user}:${pass}@${ip}:${port}`;

        // The first request warms up the connection; the ping is measured on the second one.
        for (let i = 0; i < 2; i++) {
          try {
            const agent = new HttpsProxyAgent(proxyUrl);
            const start = Date.now();

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000);

            const response = await axios.get(testUrl, {
              httpsAgent: agent,
              httpAgent: agent,
              timeout: 10000,
              signal: controller.signal,
              validateStatus: () => true,
            });

            clearTimeout(timeoutId);

            // Only a 200 response counts as a working proxy
            if (response.status !== 200) {
              throw new Error(`HTTP ${response.status}`);
            }

            const ping = Date.now() - start;

            if (i === 1) {
              return { proxy: proxyLine, ping: `${ping}ms` };
            }
          } catch (error) {
            if (i === 1) {
              return { proxy: proxyLine, ping: "FAILED" };
            }
          }
        }

        return { proxy: proxyLine, ping: "FAILED" };
      };

      const processQueue = async (items, concurrency, processor) => {
        const results = [];
        const queue = [...items];
        let completed = 0;
        let lastUpdate = Date.now();

        const worker = async () => {
          while (queue.length > 0) {
            const item = queue.shift();
            if (item) {
              try {
                const result = await Promise.race([
                  processor(item),
                  new Promise((_, reject) =>
                    setTimeout(() => reject(new Error("Worker timeout")), 15000)
                  ),
                ]);
                results.push(result);
              } catch (error) {
                results.push({ proxy: item, ping: "TIMEOUT" });
              }

              completed++;

              const now = Date.now();
              if (
                now - lastUpdate > 2000 ||
                completed % Math.ceil(items.length / 10) === 0
              ) {
                lastUpdate = now;
                await interaction
                  .editReply({
                    content: `⏳ Testing proxies: ${completed}/${
                      items.length
                    } (${Math.round((completed / items.length) * 100)}%)`,
                  })
                  .catch(() => {});
              }
            }
          }
        };

        const workers = Array(Math.min(concurrency, items.length))
          .fill(null)
          .map(() => worker());

        await Promise.all(workers);
        return results;
      };

      const results = await processQueue(proxyLines, maxConcurrent, testProxy);

      results.sort((a, b) => {
        const aPing = a.ping.endsWith("ms") ? parseInt(a.ping) : Infinity;
        const bPing = b.ping.endsWith("ms") ? parseInt(b.ping) : Infinity;
        return aPing - bPing;
      });

      const csv = [
        "proxy,ping",
        ...results.map((r) => `${r.proxy},${r.ping}`),
      ].join("\n");
      const buffer = Buffer.from(csv, "utf-8");
      const attachment = new AttachmentBuilder(buffer, {
        name: "proxy_results.csv",
      });

      const successCount = results.filter(
        (r) => !r.ping.includes("FAILED") && r.ping !== "INVALID_FORMAT"
      ).length;
      const avgPing = results
        .filter((r) => r.ping.endsWith("ms"))
        .map((r) => parseInt(r.ping))
        .reduce((acc, val, idx, arr) => acc + val / arr.length, 0);

      await interaction.editReply({
        content: `📊 **${successCount}/${
          proxyLines.length
        }** proxies working (${Math.round(
          (successCount / proxyLines.length) * 100
        )}%)\n⚡ Average ping: **${Math.round(
          avgPing
        )}ms**\n🔗 Test URL: \`${testUrl}\``,
        files: [attachment],
      });
    } catch (error) {
      console.error("ProxyTest command error:", error);

      const errorResponse = {
        content: "❌ An error occurred during command execution.",
        flags: MessageFlags.Ephemeral,
      };

      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply(errorResponse);
        } else {
          await interaction.reply(errorResponse);
        }
      } catch (e) {
        console.error("Error sending error response:", e);
      }
    }
  }
}

module.exports = ProxyTest;

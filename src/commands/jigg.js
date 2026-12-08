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

class Jigg {
  constructor(bot) {
    this.bot = bot;
    this.name = "jigg";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription(
        "Jigg a word by doubling letters, typos, or phonetic variations."
      )
      // ── Input ──────────────────────────────────────────────
      .addStringOption((option) =>
        option
          .setName("input")
          .setDescription("Text to jigg (e.g. rue saint andre)")
          .setRequired(true)
          .setMaxLength(100)
      )
      // ── Output count ────────────────────────────────────────
      .addIntegerOption((option) =>
        option
          .setName("count")
          .setDescription("Number of variants to generate (default: 50)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(10000)
      )

      // ══════════════════════════════════════════════════════
      // MODE A — Insertions
      // ══════════════════════════════════════════════════════
      .addBooleanOption((option) =>
        option
          .setName("mode_insert")
          .setDescription("Enable random letter insertions between words (default: true)")
          .setRequired(false)
      )
      .addIntegerOption((option) =>
        option
          .setName("insert_min")
          .setDescription("Min letters inserted per insertion (default: 1)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(10)
      )
      .addIntegerOption((option) =>
        option
          .setName("insert_max")
          .setDescription("Max letters inserted per insertion (default: 3)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(20)
      )
      .addIntegerOption((option) =>
        option
          .setName("insert_count")
          .setDescription("Number of insertion positions per variant (default: 1)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(10)
      )
      .addStringOption((option) =>
        option
          .setName("insert_charset")
          .setDescription("Custom charset for insertions (default: abcdefghijklmnopqrstuvwxyz)")
          .setRequired(false)
          .setMaxLength(200)
      )

      // ══════════════════════════════════════════════════════
      // MODE B — Typo / Phonetic
      // ══════════════════════════════════════════════════════
      .addBooleanOption((option) =>
        option
          .setName("mode_typo")
          .setDescription("Enable letter-substitution typos (default: true)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("typo_phonetic")
          .setDescription("Enable phonetic rules (au→o, ph→f, etc.) (default: true)")
          .setRequired(false)
      )
      .addNumberOption((option) =>
        option
          .setName("typo_phonetic_chance")
          .setDescription("Probability [0-1] each phonetic rule fires (default: 0.40)")
          .setRequired(false)
          .setMinValue(0)
          .setMaxValue(1)
      )
      .addIntegerOption((option) =>
        option
          .setName("typo_subs_min")
          .setDescription("Min letter substitutions per variant (default: 1)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(10)
      )
      .addIntegerOption((option) =>
        option
          .setName("typo_subs_max")
          .setDescription("Max letter substitutions per variant (default: 3)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(20)
      )

      // ══════════════════════════════════════════════════════
      // MODE C — Jigg (letter repeat)
      // ══════════════════════════════════════════════════════
      .addBooleanOption((option) =>
        option
          .setName("mode_jigg")
          .setDescription("Enable classic jigg (letter doubling/tripling) (default: true)")
          .setRequired(false)
      )
      .addIntegerOption((option) =>
        option
          .setName("jigg_rep_min")
          .setDescription("Min repeat count for jigg mode (default: 2)")
          .setRequired(false)
          .setMinValue(2)
          .setMaxValue(10)
      )
      .addIntegerOption((option) =>
        option
          .setName("jigg_rep_max")
          .setDescription("Max repeat count for jigg mode (default: 6)")
          .setRequired(false)
          .setMinValue(2)
          .setMaxValue(20)
      )
      .addIntegerOption((option) =>
        option
          .setName("jigg_letters_min")
          .setDescription("Min number of letters jigged per variant (default: 1)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(10)
      )
      .addIntegerOption((option) =>
        option
          .setName("jigg_letters_max")
          .setDescription("Max number of letters jigged per variant (default: 2)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(20)
      )

      // ══════════════════════════════════════════════════════
      // Protection
      // ══════════════════════════════════════════════════════
      .addBooleanOption((option) =>
        option
          .setName("protect_numbers")
          .setDescription("Protect digits & surrounding chars from modification (default: true)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("protect_caps")
          .setDescription("Preserve uppercase letters as-is (default: false)")
          .setRequired(false)
      )

      // ══════════════════════════════════════════════════════
      // Output format
      // ══════════════════════════════════════════════════════
      .addBooleanOption((option) =>
        option
          .setName("include_original")
          .setDescription("Include the original input as first line (default: true)")
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName("deduplicate")
          .setDescription("Remove duplicate variants (default: true)")
          .setRequired(false)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      // ── Read all options ─────────────────────────────────
      const rawInput = interaction.options.getString("input");
      const count    = interaction.options.getInteger("count") ?? 50;

      // Mode flags
      const modeInsert = interaction.options.getBoolean("mode_insert") ?? true;
      const modeTypo   = interaction.options.getBoolean("mode_typo")   ?? true;
      const modeJigg   = interaction.options.getBoolean("mode_jigg")   ?? true;

      // Insertion params
      const insertMin     = interaction.options.getInteger("insert_min")     ?? 1;
      const insertMax     = interaction.options.getInteger("insert_max")     ?? 3;
      const insertCount   = interaction.options.getInteger("insert_count")   ?? 1;
      const insertCharset = interaction.options.getString("insert_charset")  ?? "abcdefghijklmnopqrstuvwxyz";

      // Typo params
      const typoPhonetic       = interaction.options.getBoolean("typo_phonetic")        ?? true;
      const typoPhoneticChance = interaction.options.getNumber("typo_phonetic_chance")  ?? 0.40;
      const typoSubsMin        = interaction.options.getInteger("typo_subs_min")        ?? 1;
      const typoSubsMax        = interaction.options.getInteger("typo_subs_max")        ?? 3;

      // Jigg params
      const jiggRepMin     = interaction.options.getInteger("jigg_rep_min")     ?? 2;
      const jiggRepMax     = interaction.options.getInteger("jigg_rep_max")     ?? 6;
      const jiggLettersMin = interaction.options.getInteger("jigg_letters_min") ?? 1;
      const jiggLettersMax = interaction.options.getInteger("jigg_letters_max") ?? 2;

      // Protection params
      const protectNumbers = interaction.options.getBoolean("protect_numbers") ?? true;
      const protectCaps    = interaction.options.getBoolean("protect_caps")    ?? false;

      // Output params
      const includeOriginal = interaction.options.getBoolean("include_original") ?? true;
      const deduplicate     = interaction.options.getBoolean("deduplicate")      ?? true;

      // ── Sanitize option conflicts ────────────────────────
      const effectiveInsertMax = Math.max(insertMin, insertMax);
      const effectiveRepMax    = Math.max(jiggRepMin, jiggRepMax);
      const effectiveSubsMax   = Math.max(typoSubsMin, typoSubsMax);
      const effectiveLettersMax= Math.max(jiggLettersMin, jiggLettersMax);

      // ── Helpers ──────────────────────────────────────────
      const isLetter = (char) => /[a-zA-ZÀ-ÿ]/.test(char);
      const isDigit  = (char) => /[0-9]/.test(char);

      /**
       * Returns true if the character at position idx in the string
       * is "protected" (digit, or adjacent to a digit when protectNumbers is on).
       */
      function isProtected(chars, idx) {
        if (!protectNumbers) return false;
        if (isDigit(chars[idx])) return true;
        // Protect chars immediately adjacent to a digit (e.g. "3bis" → protect '3','b','i','s')
        if (idx > 0 && isDigit(chars[idx - 1])) return true;
        if (idx < chars.length - 1 && isDigit(chars[idx + 1])) return true;
        return false;
      }

      function shouldSkipChar(chars, idx) {
        if (isProtected(chars, idx)) return true;
        if (protectCaps && chars[idx] === chars[idx].toUpperCase() && isLetter(chars[idx])) return true;
        return false;
      }

      // ── Random string from charset ───────────────────────
      function randomStr(min, max) {
        const len = Math.floor(Math.random() * (max - min + 1)) + min;
        let s = "";
        for (let i = 0; i < len; i++) {
          s += insertCharset[Math.floor(Math.random() * insertCharset.length)];
        }
        return s;
      }

      // ══════════════════════════════════════════════════════
      // MODE A — Insertions
      // ══════════════════════════════════════════════════════
      function applyInsertions(text) {
        const words = text.split(" ");
        const posCount = words.length + 1;

        // Pick `insertCount` distinct positions
        const allPositions = Array.from({ length: posCount }, (_, i) => i);
        // Shuffle positions and take the first `insertCount`
        for (let i = allPositions.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [allPositions[i], allPositions[j]] = [allPositions[j], allPositions[i]];
        }
        const chosenPositions = new Set(allPositions.slice(0, Math.min(insertCount, posCount)));

        const result = [];
        for (let i = 0; i < words.length; i++) {
          if (chosenPositions.has(i)) result.push(randomStr(insertMin, effectiveInsertMax));
          result.push(words[i]);
        }
        if (chosenPositions.has(words.length)) result.push(randomStr(insertMin, effectiveInsertMax));

        return result.join(" ");
      }

      // ══════════════════════════════════════════════════════
      // MODE B — Typo / Phonetic
      // ══════════════════════════════════════════════════════
      const phoneticRules = [
        { regex: /au/gi, replace: "o"   },
        { regex: /eau/gi, replace: "o"  },
        { regex: /ph/gi, replace: "f"   },
        { regex: /ei/gi, replace: "e"   },
        { regex: /in/gi, replace: "ain" },
        { regex: /en/gi, replace: "an"  },
        { regex: /oi/gi, replace: "wa"  },
        { regex: /ou/gi, replace: "u"   },
      ];

      const typoMap = {
        a: ["x", "q", "e"],
        e: ["a", "i", "z", "3"],
        i: ["o", "l", "y", "1"],
        o: ["p", "i", "u", "0"],
        u: ["v", "y", "n"],
        s: ["z", "x", "c", "$"],
        t: ["r", "g", "d"],
        m: ["n", "w"],
        n: ["m", "h"],
        r: ["t", "e"],
        l: ["i", "k"],
        c: ["k", "x", "s"],
        k: ["c", "q"],
        b: ["v", "p"],
        p: ["b", "o"],
        g: ["j", "h"],
        h: ["g", "j"],
        d: ["t", "s"],
        f: ["v", "ph"],
        v: ["b", "f"],
      };

      function applyTypo(text) {
        let current = text;

        // Phonetic pass over whole text
        if (typoPhonetic) {
          for (const rule of phoneticRules) {
            rule.regex.lastIndex = 0; // reset stateful regex
            if (Math.random() < typoPhoneticChance && rule.regex.test(current)) {
              rule.regex.lastIndex = 0;
              current = current.replace(rule.regex, (match) =>
                match === match.toUpperCase()
                  ? rule.replace.toUpperCase()
                  : rule.replace
              );
            }
          }
        }

        // Letter-by-letter substitution
        const chars = current.split("");
        const targets =
          Math.floor(Math.random() * (effectiveSubsMax - typoSubsMin + 1)) + typoSubsMin;

        for (let t = 0; t < targets; t++) {
          const idx = Math.floor(Math.random() * chars.length);
          if (shouldSkipChar(chars, idx)) continue;
          const char = chars[idx]?.toLowerCase();
          if (char && typoMap[char]) {
            const subs = typoMap[char];
            const sub  = subs[Math.floor(Math.random() * subs.length)];
            chars[idx] =
              chars[idx] === chars[idx].toUpperCase() ? sub.toUpperCase() : sub;
          }
        }

        return chars.join("");
      }

      // ══════════════════════════════════════════════════════
      // MODE C — Jigg (letter repeat)
      // ══════════════════════════════════════════════════════
      function applyJigg(text, rep) {
        const chars = text.split("");
        const letterIndices = chars
          .map((c, i) =>
            isLetter(c) && !shouldSkipChar(chars, i) ? i : -1
          )
          .filter((i) => i !== -1);

        if (letterIndices.length === 0) return text;

        const nbJigg =
          Math.floor(Math.random() * (effectiveLettersMax - jiggLettersMin + 1)) +
          jiggLettersMin;

        // Shuffle and pick
        const shuffled = [...letterIndices];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        const chosen = shuffled.slice(0, nbJigg);

        for (const idx of chosen) {
          chars[idx] = chars[idx].repeat(rep);
        }

        return chars.join("");
      }

      // ══════════════════════════════════════════════════════
      // GENERATION
      // ══════════════════════════════════════════════════════
      const results = deduplicate ? new Set() : [];

      function addResult(v) {
        if (deduplicate) results.add(v);
        else results.push(v);
      }
      function hasResult(v) {
        return deduplicate ? results.has(v) : false;
      }
      function resultsSize() {
        return deduplicate ? results.size : results.length;
      }

      if (includeOriginal) addResult(rawInput);

      const activeModes = [];
      if (modeInsert) activeModes.push("insert");
      if (modeTypo)   activeModes.push("typo");
      if (modeJigg)   activeModes.push("jigg");

      if (activeModes.length === 0) {
        // No modes active → just fill with the original
        while (resultsSize() < count) addResult(rawInput);
      } else {
        const perMode = Math.ceil(count / activeModes.length);

        // --- MODE A ---
        if (modeInsert) {
          let attempts = 0;
          while (resultsSize() < perMode && attempts < perMode * 10) {
            attempts++;
            const v = applyInsertions(rawInput);
            if (!hasResult(v)) addResult(v);
          }
        }

        // --- MODE B ---
        if (modeTypo) {
          let attempts = 0;
          const target = modeInsert ? perMode * 2 : perMode;
          while (resultsSize() < target && attempts < perMode * 10) {
            attempts++;
            const v = applyTypo(rawInput);
            if (!hasResult(v)) addResult(v);
          }
        }

        // --- MODE C ---
        if (modeJigg) {
          let attempts = 0;
          let rep = jiggRepMin;
          while (resultsSize() < count && attempts < perMode * 20) {
            attempts++;
            const v = applyJigg(rawInput, rep);
            if (!hasResult(v)) addResult(v);
            rep = rep >= effectiveRepMax ? jiggRepMin : rep + 1;
          }
        }

        // --- Extra fill with round-robin ---
        let attemptsExtra = 0;
        while (resultsSize() < count && attemptsExtra < count * 10) {
          attemptsExtra++;
          const mode = activeModes[Math.floor(Math.random() * activeModes.length)];
          let v;
          if (mode === "insert") v = applyInsertions(rawInput);
          else if (mode === "typo") v = applyTypo(rawInput);
          else v = applyJigg(rawInput, Math.floor(Math.random() * (effectiveRepMax - jiggRepMin + 1)) + jiggRepMin);
          if (!hasResult(v)) addResult(v);
        }
      }

      // ── Final array ──────────────────────────────────────
      let arr = Array.from(results).slice(0, count);

      // ── Final shuffle (Fisher-Yates) ─────────────────────
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }

      const output     = arr.join("\n");
      const buffer     = Buffer.from(output, "utf-8");
      const attachment = new AttachmentBuilder(buffer, { name: "jigg.txt" });

      // ── Summary of active modes for feedback ─────────────
      const modesLabel = activeModes.length
        ? activeModes.join(", ")
        : "none";

      await interaction.editReply({
        content: `🌀 **${Math.min(resultsSize(), count)}** variant(s) jigg from \`${rawInput}\` *(modes: ${modesLabel})*`,
        files: [attachment],
      });
    } catch (error) {
      console.error("Error during jigg command:", error);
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
        // Interaction already expired: nothing left to answer.
        console.error("Jigg: could not send error reply:", replyError.message);
      }
    }
  }
}

module.exports = Jigg;
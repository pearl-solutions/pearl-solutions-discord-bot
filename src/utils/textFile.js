/**
 * Copyright (c) 2026 Pearl Solutions
 */

// Helpers shared by the commands that read text files uploaded to Discord.

const TEXT_EXTENSIONS = [".txt", ".csv"];

function getExtension(name) {
  const dot = (name ?? "").lastIndexOf(".");
  return dot === -1 ? "" : name.substring(dot).toLowerCase();
}

function getBaseName(name) {
  const dot = (name ?? "").lastIndexOf(".");
  return dot <= 0 ? name || "output" : name.substring(0, dot);
}

function isTextFile(attachment) {
  return TEXT_EXTENSIONS.includes(getExtension(attachment.name));
}

// Downloads an attachment and returns its non-empty lines (BOM and trailing spaces removed).
async function readLines(attachment) {
  const response = await fetch(attachment.url);
  if (!response.ok) {
    throw new Error(`Download failed for ${attachment.name} (HTTP ${response.status})`);
  }
  const content = await response.text();
  return content
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() !== "");
}

module.exports = {
  TEXT_EXTENSIONS,
  getExtension,
  getBaseName,
  isTextFile,
  readLines,
};

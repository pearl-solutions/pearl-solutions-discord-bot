/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const fs = require("fs");
const path = require("path");
const https = require("https");

const DATA_DIR = path.join(__dirname, "geocoder_data");

function getAllDepartments() {
  const departments = [];
  for (let i = 1; i <= 95; i++) {
    if (i !== 20) departments.push(String(i).padStart(2, "0"));
  }
  departments.push("2A", "2B");
  for (let i = 971; i <= 976; i++) {
    departments.push(String(i));
  }
  return departments;
}

function downloadDepartment(deptCode) {
  return new Promise((resolve) => {
    const filePath = path.join(DATA_DIR, `adresses_${deptCode}.csv.gz`);
    if (fs.existsSync(filePath)) {
      console.log(`  ${deptCode}: already downloaded`);
      return resolve(true);
    }

    const url = `https://adresse.data.gouv.fr/data/ban/adresses/latest/csv/adresses-${deptCode}.csv.gz`;

    const file = fs.createWriteStream(filePath);
    const req = https.get(url, (res) => {
      if (res.statusCode !== 200) {
        console.log(`  ${deptCode}: failed (HTTP ${res.statusCode})`);
        file.close();
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        return resolve(false);
      }

      const totalSize = parseInt(res.headers["content-length"] || 0);
      let downloaded = 0;

      res.on("data", (chunk) => {
        downloaded += chunk.length;
        if (totalSize) {
          const percent = ((downloaded / totalSize) * 100).toFixed(1);
          process.stdout.write(`\r  ${deptCode}: ${percent}%`);
        }
      });

      res.pipe(file);
      file.on("finish", () => {
        file.close();
        process.stdout.write(`\r  ${deptCode}: done\n`);
        resolve(true);
      });
    });

    req.on("error", (err) => {
      console.log(`\r  ${deptCode}: failed (${err.message})`);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      resolve(false);
    });
  });
}

async function downloadAll() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

  const departments = getAllDepartments();
  console.log(`Downloading ${departments.length} departments...\n`);

  let success = 0;
  const failed = [];

  for (const dept of departments) {
    const ok = await downloadDepartment(dept);
    if (ok) success++;
    else failed.push(dept);
  }

  console.log(`\nDone: ${success}/${departments.length} departments downloaded.`);
  if (failed.length) console.log(`Failed: ${failed.join(", ")}`);
}

downloadAll();

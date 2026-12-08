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
const zlib = require("zlib");
const axios = require("axios");

const DATA_DIR = path.join(__dirname, "..", "..", "geocoder_data");

const loadedDepartments = new Map();

function haversine(lon1, lat1, lon2, lat2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;

  const lat1Rad = toRad(lat1);
  const lat2Rad = toRad(lat2);
  const deltaLat = toRad(lat2 - lat1);
  const deltaLon = toRad(lon2 - lon1);

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(deltaLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

function getDepartmentFromPostalCode(postalCode) {
  if (postalCode.length < 2) return "";
  const dept = postalCode.slice(0, 2);
  if (dept === "20" && postalCode.length === 5) {
    if (postalCode[2] === "0" || postalCode[2] === "1") return "2A";
    return "2B";
  }
  return dept;
}

function extractPostalCode(address) {
  const match = address.match(/\b(\d{5})\b/);
  return match ? match[1] : "";
}

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ";" && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

async function loadDepartment(deptCode) {
  if (loadedDepartments.has(deptCode)) return loadedDepartments.get(deptCode);

  const filePath = path.join(DATA_DIR, `adresses_${deptCode}.csv.gz`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`Cannot find address data ${deptCode}: ${filePath}`);
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    const stream = fs.createReadStream(filePath).pipe(zlib.createGunzip());

    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => {
      const data = Buffer.concat(chunks).toString("utf-8");
      const lines = data.split("\n").filter((l) => l.trim());

      if (lines.length === 0) {
        loadedDepartments.set(deptCode, []);
        return resolve([]);
      }

      const header = parseCsvLine(lines[0]);
      const colIndex = {};
      header.forEach((col, i) => {
        colIndex[col] = i;
      });

      const addresses = [];
      for (let i = 1; i < lines.length; i++) {
        const record = parseCsvLine(lines[i]);
        if (record.length < header.length) continue;

        const lat = parseFloat(record[colIndex["lat"]]) || 0;
        const lon = parseFloat(record[colIndex["lon"]]) || 0;

        // Column names come from the BAN (Base Adresse Nationale) CSV export.
        const addr = {
          id: record[colIndex["id"]] || "",
          number: record[colIndex["numero"]] || "",
          street: record[colIndex["nom_voie"]] || "",
          postalCode: record[colIndex["code_postal"]] || "",
          city: record[colIndex["nom_commune"]] || "",
          latitude: lat,
          longitude: lon,
        };

        // "rep" is the number suffix (bis, ter...).
        if (colIndex["rep"] !== undefined && colIndex["rep"] < record.length) {
          addr.suffix = record[colIndex["rep"]] || "";
        } else {
          addr.suffix = "";
        }

        addresses.push(addr);
      }

      loadedDepartments.set(deptCode, addresses);
      resolve(addresses);
    });

    stream.on("error", (err) => {
      reject(new Error(`Error reading gzip: ${err.message}`));
    });
  });
}

async function geocodeOnline(address) {
  const response = await axios.get("https://nominatim.openstreetmap.org/search", {
    params: {
      q: address,
      format: "json",
      limit: 1,
      countrycodes: "fr",
      addressdetails: 1,
    },
    headers: {
      "User-Agent": "PearlSolutionsBot/1.0",
    },
    timeout: 10000,
  });

  if (!response.data || response.data.length === 0) {
    throw new Error("Address not found");
  }

  const lat = parseFloat(response.data[0].lat);
  const lon = parseFloat(response.data[0].lon);

  return { lat, lon };
}

async function getAddressesInRadius(address, radiusMeters) {
  const { lat, lon } = await geocodeOnline(address);

  const postalCode = extractPostalCode(address);
  if (!postalCode) {
    throw new Error("Postal code not found in address");
  }

  const deptCode = getDepartmentFromPostalCode(postalCode);
  const addresses = await loadDepartment(deptCode);

  const latRange = radiusMeters / 111000.0;
  const lonRange = radiusMeters / (111000.0 * Math.cos((lat * Math.PI) / 180));

  const candidates = addresses.filter(
    (addr) =>
      addr.latitude >= lat - latRange &&
      addr.latitude <= lat + latRange &&
      addr.longitude >= lon - lonRange &&
      addr.longitude <= lon + lonRange
  );

  const results = [];
  for (const addr of candidates) {
    const distance = haversine(lon, lat, addr.longitude, addr.latitude);
    if (distance <= radiusMeters) {
      const fullNumber = addr.suffix ? addr.number + addr.suffix : addr.number;
      results.push({
        ...addr,
        distance: Math.round(distance * 100) / 100,
        fullAddress: `${fullNumber} ${addr.street}, ${addr.postalCode} ${addr.city}`,
      });
    }
  }

  results.sort((a, b) => a.distance - b.distance);

  return results;
}

module.exports = { getAddressesInRadius };

/**
 * Copyright (c) 2026 Pearl Solutions
 */

// Micromania.fr (Salesforce Commerce Cloud) stock client.
// - per-store exact stock: `preferredStoreStock` returned by Stores-FindStores
// - exact web stock (optional): binary search on the requested quantity of Stores-FindStores
//   (a store is returned only if its own stock + web stock >= quantity, via 48h ship-to-store).

const axios = require("axios");
const { buildAxiosProxy } = require("./leclercService");

const BASE_URL = "https://www.micromania.fr";
const SITE_URL = `${BASE_URL}/on/demandware.store/Sites-Micromania-Site/fr_FR`;
const DEFAULT_POSTAL_CODE = "75001";
const NATIONWIDE_RADIUS = 5000;

const DEFAULT_HEADERS = {
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "fr-FR,fr;q=0.8",
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
};

const XHR_HEADERS = {
  "x-requested-with": "XMLHttpRequest",
  accept: "application/json, text/javascript, */*; q=0.01",
  origin: BASE_URL,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function stripTags(value) {
  return decodeHtml(String(value || "").replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtml(value) {
  return String(value)
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");
}

/** Accepts a product id ("153480") or a product URL ("...-153480.html"). */
function extractPid(input) {
  const value = String(input || "").trim();
  if (/^\d+$/.test(value)) return value;
  const match = value.match(/-(\d+)\.html/) || value.match(/[?&]pid=(\d+)/);
  if (!match) throw new Error("Cannot extract a Micromania product id (use the id or the product URL).");
  return match[1];
}

/** One anonymous browsing session: keeps cookies (dwsid, Imperva) and the CSRF token. */
class MicromaniaSession {
  constructor(proxy) {
    this.proxyConfig = buildAxiosProxy(proxy);
    this.cookies = new Map();
    this.csrf = null;
  }

  cookieHeader() {
    return [...this.cookies].map(([key, value]) => `${key}=${value}`).join("; ");
  }

  storeCookies(response) {
    for (const line of response.headers["set-cookie"] || []) {
      const [pair] = line.split(";");
      const index = pair.indexOf("=");
      if (index > 0) this.cookies.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
    }
  }

  async request(config) {
    const response = await axios({
      timeout: 20000,
      proxy: this.proxyConfig,
      validateStatus: () => true,
      ...config,
      headers: { ...DEFAULT_HEADERS, ...config.headers, cookie: this.cookieHeader() },
    });
    this.storeCookies(response);
    return response;
  }

  async getCsrf(force = false) {
    if (this.csrf && !force) return this.csrf;
    const response = await this.request({
      method: "post",
      url: `${SITE_URL}/CSRF-Generate`,
      data: "",
      headers: XHR_HEADERS,
    });
    const token = response.data && response.data.csrf && response.data.csrf.token;
    if (!token) throw new Error(`CSRF-Generate failed (HTTP ${response.status}), probably blocked by Imperva`);
    this.csrf = token;
    return token;
  }

  async findStores(pid, postalCode = DEFAULT_POSTAL_CODE, radius = NATIONWIDE_RADIUS, quantity = 1) {
    let lastError = "unknown error";
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const token = await this.getCsrf(attempt > 0);
        const response = await this.request({
          method: "get",
          url: `${SITE_URL}/Stores-FindStores`,
          params: { showMap: false, products: `${pid}:${quantity}`, postalCode, radius, csrf_token: token },
          headers: XHR_HEADERS,
        });
        if (response.status !== 200 || typeof response.data !== "object") {
          throw new Error(`HTTP ${response.status}`);
        }
        if (response.data.csrfError) {
          this.csrf = null;
          continue;
        }
        return response.data;
      } catch (error) {
        lastError = error.message;
        // Imperva rate-limits bursts: back off and start from a fresh session.
        await sleep(3000 * (attempt + 1));
        this.cookies.clear();
        this.csrf = null;
        await this.request({ method: "get", url: `${BASE_URL}/` }).catch(() => {});
      }
    }
    throw new Error(`Stores-FindStores failed (rate limited or blocked?): ${lastError}`);
  }
}

/** Parses the product page: name, EAN, price and web availability. */
function parseProductPage(html, pid) {
  const info = { pid, name: null, ean: null, price: null, webAvailable: null, preorder: false, replenishmentDate: null };

  const gtm = html.match(/data-gtm-products="([^"]+)"/);
  if (gtm) {
    try {
      const data = JSON.parse(decodeHtml(gtm[1]));
      if (String(data.id) === pid) {
        info.name = data.name || null;
        info.ean = data.EAN || null;
        info.price = data.price !== undefined ? Number(data.price) : null;
        info.preorder = Boolean(data.precommande);
        if (data.dispoweb !== undefined) info.webAvailable = Boolean(Number(data.dispoweb));
      }
    } catch {
      // ignore malformed tracking data
    }
  }

  if (info.webAvailable === null) {
    const schema = html.match(/itemprop="availability"\s+href="https?:\/\/schema\.org\/(\w+)"/);
    if (schema) info.webAvailable = schema[1] === "InStock";
  }
  if (!info.name) {
    const title = html.match(/<title>([^<|]+)/);
    if (title) info.name = decodeHtml(title[1]).trim();
  }
  const replenishment = html.match(/class="mm-delivery-replenisment-date">([^<]+)</);
  if (replenishment) info.replenishmentDate = replenishment[1].trim();

  return info;
}

function parseStores(rawStores) {
  return (rawStores || []).map((store) => ({
    id: store.ID,
    name: store.name,
    city: store.city,
    postalCode: store.postalCode,
    address: [store.address1, store.address2].filter(Boolean).join(" "),
    stock: parseInt(store.preferredStoreStock, 10) || 0,
    label: stripTags(store.preferredStoreResource),
    clickAndCollect: Boolean(store.isCC),
  }));
}

/**
 * Exact web (warehouse) stock. A reference store with own stock k is returned for quantity q
 * only while k + webStock >= q, so the largest q still served gives the web stock.
 * Returns { exact, atLeast }.
 */
async function findWebStock(session, pid, rawStores, delay = 1000, maxQuantity = 5000) {
  const candidates = rawStores.filter((s) => s.is48hDeliveryEnabled && s.availableIn48);
  if (candidates.length === 0) return { exact: 0, atLeast: 0 };

  const ref = candidates.reduce((best, s) =>
    (parseInt(s.preferredStoreStock, 10) || 0) < (parseInt(best.preferredStoreStock, 10) || 0) ? s : best
  );
  const k = parseInt(ref.preferredStoreStock, 10) || 0;
  const postalCode = ref.postalCode || DEFAULT_POSTAL_CODE;

  let radius = 15;
  const served = async (quantity) => {
    await sleep(delay);
    const data = await session.findStores(pid, postalCode, radius, quantity);
    return (data.stores || []).some((s) => s.ID === ref.ID && s.availableIn48);
  };

  let reachable = false;
  for (radius of [15, 50, 300]) {
    if (await served(k + 1)) {
      reachable = true;
      break;
    }
  }
  if (!reachable) return { exact: 0, atLeast: 0 };

  let lo = k + 1;
  let hi = k + 2;
  while (hi <= maxQuantity && (await served(hi))) {
    lo = hi;
    hi *= 2;
  }
  if (hi > maxQuantity) return { exact: null, atLeast: lo - k };

  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (await served(mid)) lo = mid;
    else hi = mid;
  }
  return { exact: lo - k, atLeast: lo - k };
}

async function fetchMicromaniaStock(product, { proxy, includeWeb = false } = {}) {
  const pid = extractPid(product);
  const session = new MicromaniaSession(proxy);

  const page = await session.request({
    method: "get",
    url: /^https?:\/\//i.test(product.trim()) ? product.trim() : `${SITE_URL}/Product-Show`,
    params: /^https?:\/\//i.test(product.trim()) ? undefined : { pid },
  });
  if (page.status === 404 || page.status === 410) throw new Error(`Product ${pid} not found on Micromania`);
  if (page.status !== 200 || typeof page.data !== "string" || page.data.includes("_Incapsula_Resource")) {
    throw new Error(`Micromania blocked the request (HTTP ${page.status})`);
  }
  const info = parseProductPage(page.data, pid);

  const data = await session.findStores(pid);
  const rawStores = data.stores || [];
  const stores = parseStores(rawStores);
  const withStock = stores.filter((s) => s.stock > 0).sort((a, b) => b.stock - a.stock);

  let web = null;
  if (includeWeb) {
    web = await findWebStock(session, pid, rawStores);
  }

  return {
    ...info,
    url: /^https?:\/\//i.test(product.trim()) ? product.trim() : `${SITE_URL}/Product-Show?pid=${pid}`,
    storesChecked: stores.length,
    totalStoreUnits: stores.reduce((sum, s) => sum + s.stock, 0),
    storesWithStock: withStock,
    web,
  };
}

module.exports = {
  extractPid,
  parseProductPage,
  parseStores,
  fetchMicromaniaStock,
};

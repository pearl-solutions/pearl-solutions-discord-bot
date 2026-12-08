/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const axios = require("axios");

const BASE_URL = "https://www.e.leclerc";
const API_URL = `${BASE_URL}/api/rest/offer/stores/{store}/by-eans`;

const DEFAULT_HEADERS = {
  accept: "text/plain",
  "accept-language": "fr-FR,fr;q=0.8",
  priority: "u=1, i",
  "sec-ch-ua": '"Not=A?Brand";v="99", "Brave";v="151", "Chromium";v="151"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "sec-fetch-dest": "empty",
  "sec-fetch-mode": "cors",
  "sec-fetch-site": "same-origin",
  "sec-gpc": "1",
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
};

const DEFAULT_COOKIES = {
  visitorId: "eb9e2694-3455-4d17-8c65-7a4b90df17fc",
  LOCAL_USER_ID: "1f190cbc-3a7b-684e-9234-2f97042c1543",
  visitedPages: "%5B%5B%22home%22%2Ctrue%5D%5D",
};

function serializeCookies(cookies) {
  return Object.entries(cookies)
    .map(([key, value]) => `${key}=${value}`)
    .join("; ");
}

function buildAxiosProxy(proxy) {
  if (!proxy) return undefined;

  proxy = proxy.trim();
  if (!proxy) return undefined;

  if (!proxy.startsWith("http://") && !proxy.startsWith("https://") && !proxy.startsWith("socks5://") && !proxy.startsWith("socks4://")) {
    if (!proxy.includes("@") && proxy.split(":").length === 4) {
      const [ip, port, user, pwd] = proxy.split(":");
      proxy = `http://${user}:${pwd}@${ip}:${port}`;
    } else {
      proxy = "http://" + proxy;
    }
  }

  try {
    const url = new URL(proxy);
    const proxyConfig = {
      protocol: url.protocol.replace(":", ""),
      host: url.hostname,
      port: parseInt(url.port, 10) || (url.protocol === "https:" ? 443 : 80),
    };

    if (url.username) {
      proxyConfig.auth = {
        username: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password || ""),
      };
    }

    return proxyConfig;
  } catch {
    return undefined;
  }
}

async function fetchStock(ean, storeId = "0100-0000", timeout = 15, proxy) {
  const url = API_URL.replace("{store}", storeId);
  const headers = {
    ...DEFAULT_HEADERS,
    referer: `${BASE_URL}/fp/-${ean}`,
    cookie: serializeCookies(DEFAULT_COOKIES),
  };

  const proxyConfig = buildAxiosProxy(proxy);
  const maxRetries = 2;

  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    try {
      const response = await axios.get(url, {
        params: { eans: ean },
        headers,
        timeout: timeout * 1000,
        proxy: proxyConfig,
        validateStatus: () => true,
      });

      if (response.status >= 400) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = response.data;
      if (!data || !data.items || data.items.length === 0) {
        throw new Error("No product returned by Leclerc API");
      }

      return data.items[0];
    } catch (error) {
      if (attempt >= maxRetries + 1) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }

  throw new Error("Unable to fetch stock");
}

function extractItemInfo(item) {
  const product = item.product || {};
  const offer = item.offer || {};
  const elected = offer.electedOffer || {};
  const priceInfo = offer.price || {};
  const dataLayer = item.dataLayer || {};

  const ean = item.ean || "";
  const slug = elected.slug || "";
  const productUrl = slug ? `${BASE_URL}/${slug}` : `${BASE_URL}/fp/-${ean}`;

  return {
    ean,
    title: product.title || "N/A",
    brand: product.brand || "N/A",
    image: product.image || "",
    stock: elected.stock || 0,
    price: priceInfo.price || 0,
    inStock: dataLayer.in_stock || false,
    productUrl,
    cncOffersCount: offer.cncOffersCount || 0,
    otherOffersCount: offer.otherOffersCount || 0,
  };
}

module.exports = {
  fetchStock,
  extractItemInfo,
};

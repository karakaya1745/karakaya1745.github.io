#!/usr/bin/env node
/**
 * ZapIt TV — Almanya katalog üretici.
 *
 * Yalnızca almanya/ altına yazar. Türkçe Canlı TV TR kataloğuna
 * (kök channels.json, stream_map.json, metadata.json) dokunmaz.
 *
 *   node almanya/tools/build.mjs           # channels.json, metadata.json, m3u
 *   node almanya/tools/build.mjs --check   # yazmadan tutarlılık kontrolü
 *   node almanya/tools/build.mjs --bump    # içerik aynı olsa da revision + 1
 *
 * Girdi: almanya/sources/{tv,radio}.{csv,m3u}
 *        almanya/sources/onay-2026-10-15.csv (onaylı ekler; etkinlik yayınları atlanır)
 *        almanya/sources/onay-2026-10-16.csv (yedekler, Kanal Avrupa, ffn, ölü int linkler)
 *        almanya/sources/onay-2026-10-18.csv (18 Ekim onayı)
 *        almanya/sources/catalog-retest-2026-10-18.json (ölü, statik, şüpheli yeniden test)
 *        almanya/sources/onay-2026-10-19.csv (19 Ekim onayı; Sonnenklar TV hariç)
 *        almanya/sources/onay-2026-10-20.csv (20 Ekim onayı; ölü linkler sonda)
 *        almanya/sources/onay-2026-10-21.csv (21 Ekim onayı)
 *        almanya/sources/onay-2026-10-22.csv (22 Ekim yedekleri)
 *        almanya/sources/onay-2026-10-23.csv (23 Ekim yedekleri, silinen Samsung ve 404)
 *        24 Ekim temizliği: ölü TV, shopping sonda, bölgesel radyo birleşimi, DASDING
 *        almanya/sources/onay-2026-10-24.csv (24 Ekim onayı; tema ve etkinlik kanalları hariç)
 *        almanya/sources/onay-2026-10-25.csv (25 Ekim yedekleri, 404 int, ServusTV)
 *        almanya/sources/onay-2026-10-26.csv (26 Ekim yedekleri, tema yedek temizliği)
 *        almanya/sources/onay-2026-10-27.csv (27 Ekim yedekleri, 404 int ve Juwelo oturum listeleri)
 *        almanya/sources/onay-2026-10-28.csv (28 Ekim yedekleri; ERF Plus bot sayfası)
 *        almanya/sources/onay-2026-10-30.csv (30 Ekim yedekleri; Deluxe Rap oturumu, ERF Jess bot)
 *        almanya/sources/onay-2026-10-31.csv (31 Ekim yedekleri; Finest TV çıkar)
 *        almanya/sources/onay-2026-11-01.csv (1 Kasım yedekleri; izle ve iyileşti satırları durur)
 *        almanya/sources/onay-2026-11-03.csv (3 Kasım yedekleri ve üç yeni kanal; izle satırları durur)
 *        almanya/sources/onay-2026-11-04.csv (4 Kasım yedekleri, 1-2-3.tv ve Tide TV; MeieTV watch durur)
 *        almanya/sources/onay-2026-11-05.csv (5 Kasım yedekleri ve sekiz yeni kanal; MeieTV ve K-TV flaky durur)
 *        almanya/sources/onay-2026-11-06.csv (6 Kasım yedekleri; MeieTV ve K-TV watch durur)
 *        almanya/sources/onay-2026-11-07.csv (7 Kasım playoutcenter silme, üç welocal, KONTRAFUNK)
 *        almanya/sources/onay-2026-11-08.csv (8 Kasım ARD varyantları; Finest TV ve Radio 21 TV korunur)
 *        almanya/sources/onay-2026-11-09.csv (9 Kasım; Melodie TV çıkar)
 *        almanya/sources/onay-2026-11-13.csv (13 Kasım; BR Schlager, 0nlineradio 70s, RPR1, Absolut relax, Sophia TV ES/FR)
 *        almanya/sources/onay-2026-11-18.csv (18 Kasım; canlı kalan linkler durur, MDR Klassik avw yedeği)
 *        almanya/sources/onay-2026-11-23.csv (23 Kasım; Finest TV, MeieTV, Hitradio Ohr edge67)
 *        almanya/sources/onay-2026-11-24.csv (24 Kasım; 13 yedek, Radio 21 TV çıkar)
 *        almanya/sources/onay-2026-11-25.csv (25 Kasım; Radioaktiv çıkar, Franken yedeği)
 *        almanya/sources/onay-2026-11-29.csv (28 Kasım tarama; 22 kanalın linkleri durur)
 * Ölü (failed) ve denenmemiş (untested) linkler yayınlanmaz.
 * geo-blocked (403) ve "sadece Almanya" linkler kalır; geo_de_only ile işaretlenir.
 * Katalogda olan URL yeniden eklenmez. Yeni link uydurulmaz.
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { applyOctober18, orderCatalog, FINAL_CATEGORY_ORDER } from "./apply-2026-10-18.mjs";
import { applyOctober19 } from "./apply-2026-10-19.mjs";
import { applyOctober20 } from "./apply-2026-10-20.mjs";
import { applyOctober21 } from "./apply-2026-10-21.mjs";
import { applyOctober22 } from "./apply-2026-10-22.mjs";
import { applyOctober23 } from "./apply-2026-10-23.mjs";
import { applyOctober24 } from "./apply-2026-10-24-cleanup.mjs";
import { applyOctober24Batch } from "./apply-2026-10-24.mjs";
import { applyOctober25 } from "./apply-2026-10-25.mjs";
import { applyOctober26 } from "./apply-2026-10-26.mjs";
import { applyOctober27 } from "./apply-2026-10-27.mjs";
import { applyOctober28 } from "./apply-2026-10-28.mjs";
import { applyOctober30 } from "./apply-2026-10-30.mjs";
import { applyOctober31 } from "./apply-2026-10-31.mjs";
import { applyNovember1 } from "./apply-2026-11-01.mjs";
import { applyNovember3 } from "./apply-2026-11-03.mjs";
import { applyNovember4 } from "./apply-2026-11-04.mjs";
import { applyNovember5 } from "./apply-2026-11-05.mjs";
import { applyNovember6 } from "./apply-2026-11-06.mjs";
import { applyNovember7 } from "./apply-2026-11-07.mjs";
import { applyNovember8 } from "./apply-2026-11-08.mjs";
import { applyNovember9 } from "./apply-2026-11-09.mjs";
import { applyNovember13 } from "./apply-2026-11-13.mjs";
import { applyNovember18 } from "./apply-2026-11-18.mjs";
import { applyNovember23 } from "./apply-2026-11-23.mjs";
import { applyNovember24 } from "./apply-2026-11-24.mjs";
import { applyNovember25 } from "./apply-2026-11-25.mjs";
import { applyNovember29 } from "./apply-2026-11-29.mjs";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES = path.join(DIR, "sources");

const CATEGORY_ORDER = [
  "public",
  "regional",
  "news",
  "culture",
  "music",
  "kids",
  "religious",
  "shopping",
  "documentary",
  "lifestyle",
  "entertainment",
  "international",
  "other",
];

const ALLOWED_CATEGORIES = new Set(CATEGORY_ORDER);

/** Onay dosyasındaki etkinlik beslemeleri. Mevcut radyo "WDR Event" bu listeye girmez. */
const EVENT_FEED = /^(?:ARD Event|ARTE Event|BR Event|rbb Event|SWR Event|ZDF Event|WDR Event)(?:\s|$)/i;
const MDR_PLUS_FEED = /^MDR\+/;

/** İsimden çıkarılan sabit kategori. Yeni kanal eklenince buraya yazılır. */
const TV_CATEGORY = {
  "123 Live TV": "shopping",
  "3sat": "public",
  "Anixe +": "entertainment",
  "Anixe HD Serie": "entertainment",
  "ARD Alpha": "public",
  "Aristo TV": "entertainment",
  "ARTE Deutsch": "public",
  "Augsburg TV": "regional",
  "Baden TV": "regional",
  "Bayerisches Fernsehen Nord": "regional",
  "Bayerisches Fernsehen Süd": "regional",
  "Bibel TV": "religious",
  "Bibel TV Musik": "religious",
  "Das Erste": "public",
  "Deutsche Welle": "public",
  "Deutsche Welle+": "public",
  "DW Deutsch": "public",
  "DW Deutsch+": "public",
  "Deluxe Dance by Kontor": "music",
  "Deluxe Music": "music",
  "Deluxe Rap": "music",
  DF1: "entertainment",
  DMF: "music",
  Dokusat: "documentary",
  "EWTN auf Deutsch": "religious",
  "Franken Fernsehen": "regional",
  "Franken Plus": "regional",
  "h-eins.tv": "regional",
  "Hope TV Deutsch": "religious",
  "HR Fernsehen": "regional",
  HSE: "shopping",
  "HSE Extra": "shopping",
  "HSE Trend": "shopping",
  Höhenrausch: "music",
  "Just Cooking": "lifestyle",
  "Just Fishing": "lifestyle",
  Juwelo: "shopping",
  "Kanal Avrupa": "international",
  "K-TV": "religious",
  KIKA: "kids",
  "L TV": "regional",
  "Lilo TV": "kids",
  "MDR Fernsehen Sachsen": "regional",
  "MDR Fernsehen Sachsen-Anhalt": "regional",
  "MDR Fernsehen Thüringen": "regional",
  "Melodie TV": "music",
  "München TV": "regional",
  "N24 Doku": "documentary",
  "NDR Fernsehen Hamburg": "regional",
  "NDR Fernsehen Mecklenburg-Vorpommern": "regional",
  "NDR Fernsehen Niedersachsen": "regional",
  "NDR Fernsehen Schleswig-Holstein": "regional",
  "Niederbayern TV Satellit": "regional",
  One: "public",
  "One Terra": "documentary",
  OTVA: "regional",
  Phoenix: "public",
  "QVC Deutschland": "shopping",
  "QVC Style Deutschland": "shopping",
  "QVC Zwei": "shopping",
  "Radio Bremen Fernsehen": "regional",
  "RBB Berlin": "regional",
  "RBB Brandenburg": "regional",
  "Regio TV Satellit": "regional",
  RiC: "kids",
  "Sachsen Eins": "regional",
  "Sender Neu Jerusalem": "religious",
  "Shop LC Deutschland": "shopping",
  "SR Fernsehen": "regional",
  "Stimmungsgarten TV": "music",
  "SWR Fernsehen Baden-Württemberg": "regional",
  "SWR Fernsehen Rheinland-Pfalz": "regional",
  "Tagesschau 24": "news",
  Telegold: "shopping",
  "TV Ingolstadt": "regional",
  "Volksmusik TV": "music",
  "WDR Fernsehen Köln": "regional",
  "WDR Studio Köln": "regional",
  "WDR Studio Aachen": "regional",
  "WDR Studio Bielefeld": "regional",
  "WDR Studio Bonn": "regional",
  "WDR Studio Dortmund": "regional",
  "WDR Studio Duisburg": "regional",
  "WDR Studio Düsseldorf": "regional",
  "WDR Studio Essen": "regional",
  "WDR Studio Münster": "regional",
  "WDR Studio Siegen": "regional",
  "WDR Studio Wuppertal": "regional",
  Welt: "news",
  Xplore: "documentary",
  ZDF: "public",
  "ZDF Info": "news",
  "ZDF Neo": "public",
};

const RADIO_CATEGORY = {
  "0nlineradio 70s": "music",
  "100'5 Alemannia": "music",
  "100'5 DAS HITRADIO": "music",
  "104.6 RTL": "music",
  "Absolut Radio": "music",
  "Absolut relax": "music",
  "Antenne 1": "regional",
  "Antenne Brandenburg": "regional",
  "Antenne Bayern": "regional",
  "Antenne MV": "regional",
  "Antenne Niedersachsen": "regional",
  "Bayern 1 Mainfranken": "regional",
  "Bayern 1 Oberbayern": "regional",
  "Bayern 2": "culture",
  "Bayern 3": "music",
  "Berliner Rundfunk 91.4": "music",
  "BR 24": "news",
  "BR Heimat": "music",
  "BR Klassik": "music",
  "BR Schlager": "music",
  "Bremen Eins": "regional",
  "Campusradio Ilmenau": "regional",
  "Campusradio Köln (Kölncampus)": "regional",
  "Campusradio Mannheim (Radioaktiv)": "regional",
  "Campusradio Münster (Radio Q)": "regional",
  "Campusradio Regensburg (Studentenfunk)": "regional",
  "Campusradio Universität Duisburg-Essen (CampusFM)": "regional",
  "Bremen Next": "music",
  "Bremen Vier": "music",
  "Bremen Zwei": "culture",
  Cosmo: "music",
  "DELUXE EASY": "music",
  "DELUXE LOUNGE RADIO": "music",
  "DELUXE MUSIC RADIO": "music",
  "delta radio": "music",
  "domradio.de": "religious",
  "DONAU 3 FM": "regional",
  "ERF Jess": "religious",
  "ERF Plus": "religious",
  Deutschlandfunk: "public",
  "Deutschlandfunk Kultur": "culture",
  "Deutschlandfunk Nova": "public",
  "Dokumente und Debatten": "news",
  ENERGY: "music",
  FFN: "regional",
  "ffn 80er": "regional",
  "radio ffn": "regional",
  "Hit Radio FFH": "music",
  "JAM FM Black Label": "music",
  "Hitradio Ohr": "music",
  "HR 1": "regional",
  "HR 2 Kultur": "culture",
  "HR 3": "music",
  "HR 4": "music",
  "HR Dasding": "music",
  "HR Info": "news",
  "KISS FM": "music",
  "Klassik Radio": "music",
  "MDR Aktuell": "news",
  "MDR Jump": "music",
  "MDR Klassik": "music",
  "MDR Kultur": "culture",
  "MDR Sachsen": "regional",
  "MDR Sachsen-Anhalt": "regional",
  "MDR Sputnik": "music",
  "MDR Thüringen Mitte/West": "regional",
  "N-Joy": "music",
  "NDR 1 Niedersachsen Hannover": "regional",
  "NDR 1 Radio MV Schwerin": "regional",
  "NDR 1 Welle Nord Kiel": "regional",
  "NDR 2": "music",
  "NDR 90.3": "regional",
  "NDR Blue": "music",
  "NDR Info Niedersachsen": "news",
  "NDR Info Spezial": "news",
  "NDR Kultur": "culture",
  "NDR Schlager": "music",
  "Oldie Antenne": "music",
  Ostseewelle: "regional",
  "R.SH": "regional",
  "Radio 21": "music",
  "Radio 7": "regional",
  "Radio Arabella": "music",
  "Radio Bob": "music",
  "Radio Brocken": "regional",
  "Radio Gong 96.3": "music",
  "Radio Hamburg": "regional",
  "Radio HBR": "regional",
  "Radio Paloma": "music",
  "Radio PSR": "music",
  "Radio Regenbogen": "music",
  "Radio SAW": "regional",
  "Radio Teddy": "kids",
  "RBB 24 Inforadio": "news",
  "RBB 88.8": "regional",
  "RBB Fritz": "music",
  "RBB Radio 3": "culture",
  "RBB Radio Eins": "regional",
  "Rock Antenne": "music",
  RPR1: "regional",
  "Schlager Radio": "music",
  Schlagerparadies: "music",
  "SR 1": "regional",
  "SR 3 Saarlandwelle": "regional",
  "SR Kultur": "culture",
  "Star FM": "music",
  "Sunshine Live": "music",
  "SWR 1 Baden-Württemberg": "regional",
  "SWR 1 Rheinland-Pfalz": "regional",
  "SWR 3": "music",
  "SWR 4 Mainz": "regional",
  "SWR 4 Stuttgart": "regional",
  "SWR Aktuell": "news",
  "SWR Dasding": "music",
  "SWR Kultur": "culture",
  SWR4: "regional",
  "Toggo Radio": "kids",
  "WDR 1 Live": "music",
  "WDR 1 Live Diggi": "music",
  "WDR 2 Rhein und Ruhr": "regional",
  "WDR 3": "culture",
  "WDR 4": "music",
  "WDR 5": "culture",
  "WDR Die Maus": "kids",
  "WDR Event": "public",
  bigFM: "music",
  "YOU FM (mp3/high)": "music",
};

function assertInside(file) {
  const resolved = path.resolve(file);
  if (resolved !== DIR && !resolved.startsWith(`${DIR}${path.sep}`)) {
    throw new Error(`almanya/ dışına yazma reddedildi: ${resolved}`);
  }
}

function readText(file) {
  assertInside(file);
  return fs.readFileSync(file, "utf8");
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const char = src[i];
    if (inQuotes) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && src[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      continue;
    }
    field += char;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  if (!rows.length) throw new Error("boş CSV");
  const header = rows[0];
  return rows.slice(1).map((cols, index) => {
    if (cols.length !== header.length) {
      throw new Error(`CSV sütun sayısı uyuşmuyor (satır ${index + 2}): ${cols.join("|")}`);
    }
    const record = {};
    header.forEach((key, column) => {
      record[key] = cols[column];
    });
    return record;
  });
}

function parseM3uGroups(text) {
  const lines = text.split(/\r?\n/);
  const byUrl = new Map();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith("#EXTINF")) continue;
    const group = /group-title="([^"]*)"/.exec(line)?.[1] ?? "";
    const url = (lines[i + 1] ?? "").trim();
    if (!url || url.startsWith("#")) continue;
    if (!byUrl.has(url)) byUrl.set(url, group);
  }
  return byUrl;
}

function isWorking(status) {
  return String(status).toLowerCase().startsWith("working");
}

function isGeo(status) {
  return String(status).toLowerCase().startsWith("geo-blocked");
}

function isKept(status) {
  return isWorking(status) || isGeo(status);
}

function slugify(name) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/ç/g, "c")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug) throw new Error(`boş id: ${name}`);
  return slug;
}

function defaultGroup(type, geo) {
  if (type === "tv") return geo ? "Geo-blocked (DE)" : "Working";
  return "Other DE radio";
}

function buildChannels(type, rows, nameKey, categories, groupsByUrl) {
  const order = [];
  const buckets = new Map();
  rows.forEach((row, index) => {
    const name = row[nameKey];
    if (!name) throw new Error(`${type} satırında kanal adı yok`);
    if (!buckets.has(name)) {
      buckets.set(name, []);
      order.push(name);
    }
    buckets.get(name).push({ ...row, index });
  });

  const channels = [];
  const dropped = [];
  let missingGroup = 0;

  for (const name of order) {
    const kept = buckets.get(name).filter((row) => isKept(row.status));
    if (!kept.length) {
      dropped.push(name);
      continue;
    }
    kept.sort((a, b) => {
      const rank = (row) => (isWorking(row.status) ? 0 : 1);
      const byStatus = rank(a) - rank(b);
      if (byStatus !== 0) return byStatus;
      return a.index - b.index;
    });

    const category = categories[name];
    if (!category || !ALLOWED_CATEGORIES.has(category)) {
      throw new Error(`kategori yok veya geçersiz: ${type} "${name}"`);
    }

    const seen = new Set();
    const streams = [];
    const groups = [];
    for (const row of kept) {
      if (!/^https:\/\/\S+$/.test(row.url)) {
        throw new Error(`geçersiz URL (${name}): ${row.url}`);
      }
      if (seen.has(row.url)) continue;
      seen.add(row.url);
      const geo = isGeo(row.status);
      const group = groupsByUrl.get(row.url);
      if (!group) missingGroup += 1;
      streams.push({ url: row.url, geo_de_only: geo });
      groups.push(group || defaultGroup(type, geo));
    }

    const geoOnly = streams.every((stream) => stream.geo_de_only);
    channels.push({
      id: `${type}-${slugify(name)}`,
      name,
      type,
      category,
      geo_de_only: geoOnly,
      streams,
      groups,
    });
  }

  return { channels, dropped, missingGroup };
}

function renderM3u(comment, channels) {
  const lines = ["#EXTM3U", `# ${comment}`];
  for (const channel of channels) {
    const group = channel.category.replaceAll('"', "'");
    channel.streams.forEach((stream, index) => {
      const label = `${channel.name} (${index + 1})`;
      lines.push(
        `#EXTINF:-1 tvg-id="${channel.id}" tvg-name="${channel.name}" group-title="${group}",${label}`,
      );
      lines.push(stream.url);
    });
  }
  return `${lines.join("\n")}\n`;
}

function isEventFeed(name) {
  return EVENT_FEED.test(name) || MDR_PLUS_FEED.test(name);
}

function approvalStatus(durum) {
  if (isWorking(durum)) return "working";
  if (/^sadece almanya\b/i.test(String(durum))) return "geo-blocked (403)";
  return null;
}

function mergeApproval(channels) {
  const file = path.join(SOURCES, "onay-2026-10-15.csv");
  const stats = { addedChannels: 0, addedLinks: 0, skippedEvents: 0, skippedDupes: 0 };
  if (!fs.existsSync(file)) return stats;

  const rows = parseCsv(readText(file));
  const byKey = new Map(channels.map((channel) => [`${channel.type}\0${channel.name}`, channel]));
  const urls = new Set();
  for (const channel of channels) {
    for (const stream of channel.streams) urls.add(stream.url);
  }

  let ordinal = 1_000_000;
  for (const row of rows) {
    const name = row.kanal?.trim();
    const url = row.link?.trim();
    if (!name || !url) throw new Error("onay satırında kanal veya link yok");
    if (isEventFeed(name)) {
      stats.skippedEvents += 1;
      continue;
    }
    const type = row.tur === "radyo" ? "radio" : "tv";
    const status = approvalStatus(row.durum);
    if (!status) throw new Error(`bilinmeyen onay durumu (${name}): ${row.durum}`);
    if (urls.has(url)) {
      stats.skippedDupes += 1;
      continue;
    }
    if (!/^https:\/\/\S+$/.test(url)) throw new Error(`geçersiz onay URL (${name}): ${url}`);

    const key = `${type}\0${name}`;
    let channel = byKey.get(key);
    if (!channel) {
      const categories = type === "tv" ? TV_CATEGORY : RADIO_CATEGORY;
      const category = categories[name];
      if (!category || !ALLOWED_CATEGORIES.has(category)) {
        throw new Error(`kategori yok veya geçersiz: ${type} "${name}"`);
      }
      channel = {
        id: "",
        name,
        type,
        category,
        geo_de_only: false,
        streams: [],
        groups: [],
      };
      channels.push(channel);
      byKey.set(key, channel);
      stats.addedChannels += 1;
    }

    channel.streams.push({
      url,
      geo_de_only: isGeo(status),
      _ord: ordinal,
    });
    ordinal += 1;
    urls.add(url);
    stats.addedLinks += 1;
  }

  for (const channel of channels) sortChannelStreams(channel);

  return stats;
}

function sortChannelStreams(channel) {
  channel.streams.forEach((stream, index) => {
    if (stream._ord == null) stream._ord = index;
  });
  channel.streams.sort((a, b) => {
    const byGeo = Number(a.geo_de_only) - Number(b.geo_de_only);
    if (byGeo !== 0) return byGeo;
    return a._ord - b._ord;
  });
  for (const stream of channel.streams) delete stream._ord;
  channel.geo_de_only = channel.streams.every((stream) => stream.geo_de_only);
  channel.groups = channel.streams.map(() => channel.category);
}

/** Katalog adı değişir; id önceki addan korunur (assignIds). */
const RENAMES = [{ type: "radio", from: "FFN", to: "ffn 80er" }];

function applyRenames(channels) {
  for (const rename of RENAMES) {
    const channel = channels.find((item) => item.type === rename.type && item.name === rename.from);
    if (!channel) throw new Error(`yeniden adlandırılacak kanal yok: ${rename.from}`);
    channel.previousName = channel.name;
    channel.name = rename.to;
  }
}

const ONAY_16_NAME = {
  "FFN (radio ffn ana yayın)": "radio ffn",
};

/** Daha yüksek kalite olduğu için mevcut çalışan linklerin önüne alınır. */
const PREPEND_URLS = new Set([
  "https://st01.sslstream.dlf.de/dlf/01/high/aac/stream.aac?aggregator=web",
]);

const REMOVE_TURS = new Set(["olu_mevcut_link", "olu_mevcut_link_supheli"]);

function applyOnay20261016(channels) {
  const file = path.join(SOURCES, "onay-2026-10-16.csv");
  const stats = { addedChannels: 0, addedLinks: 0, removedLinks: 0 };
  if (!fs.existsSync(file)) return stats;

  const rows = parseCsv(readText(file));
  const byKey = new Map(channels.map((channel) => [`${channel.type}\0${channel.name}`, channel]));
  const urls = new Set();
  for (const channel of channels) {
    for (const stream of channel.streams) urls.add(stream.url);
  }

  let ordinal = 2_000_000;
  for (const row of rows) {
    const rawName = row.kanal?.trim();
    const url = row.link?.trim();
    const tur = row.tur?.trim();
    if (!rawName || !url || !tur) throw new Error("onay-2026-10-16 satırı eksik");
    if (!/^https:\/\/\S+$/.test(url)) throw new Error(`geçersiz onay URL (${rawName}): ${url}`);

    if (REMOVE_TURS.has(tur)) {
      const channel = byKey.get(`tv\0${rawName}`) || byKey.get(`radio\0${rawName}`);
      if (!channel) throw new Error(`silinecek kanal yok: ${rawName}`);
      const before = channel.streams.length;
      channel.streams = channel.streams.filter((stream) => stream.url !== url);
      if (channel.streams.length !== before - 1) {
        throw new Error(`silinecek link bulunamadı (${rawName}): ${url}`);
      }
      urls.delete(url);
      stats.removedLinks += 1;
      continue;
    }

    const name = ONAY_16_NAME[rawName] || rawName;
    const type = tur.startsWith("radyo") ? "radio" : "tv";
    const status = approvalStatus(row.durum);
    if (!status) throw new Error(`bilinmeyen onay durumu (${rawName}): ${row.durum}`);
    if (urls.has(url)) {
      throw new Error(`onay linki zaten katalogda (${name}): ${url}`);
    }

    const key = `${type}\0${name}`;
    let channel = byKey.get(key);
    if (!channel) {
      const categories = type === "tv" ? TV_CATEGORY : RADIO_CATEGORY;
      const category = categories[name];
      if (!category || !ALLOWED_CATEGORIES.has(category)) {
        throw new Error(`kategori yok veya geçersiz: ${type} "${name}"`);
      }
      channel = {
        id: "",
        name,
        type,
        category,
        geo_de_only: false,
        streams: [],
        groups: [],
      };
      channels.push(channel);
      byKey.set(key, channel);
      stats.addedChannels += 1;
    }

    channel.streams.push({
      url,
      geo_de_only: isGeo(status),
      _ord: PREPEND_URLS.has(url) ? -1 : ordinal,
    });
    ordinal += 1;
    urls.add(url);
    stats.addedLinks += 1;
  }

  for (const channel of channels) sortChannelStreams(channel);
  return stats;
}

function assignIds(channels, previousChannels) {
  const previous = new Map();
  for (const channel of previousChannels || []) {
    previous.set(`${channel.type}\0${channel.name}`, channel.id);
  }
  const used = new Set();
  for (const channel of channels) {
    const key = `${channel.type}\0${channel.name}`;
    const previousKey = channel.previousName ? `${channel.type}\0${channel.previousName}` : "";
    let id = previous.get(key) || (previousKey ? previous.get(previousKey) : "");
    if (!id) {
      const plus = /\+\s*$/.test(channel.name);
      const stem = plus ? channel.name.replace(/\+\s*$/, "") : channel.name;
      id = `${channel.type}-${slugify(stem)}${plus ? "-plus" : ""}`;
    }
    if (used.has(id)) throw new Error(`id çakışması: ${channel.name} -> ${id}`);
    channel.id = id;
    used.add(id);
  }
}

function assertGrouped(channels) {
  const rank = new Map(FINAL_CATEGORY_ORDER.map((category, index) => [category, index]));
  let lastType = "";
  let lastRank = -1;
  for (const channel of channels) {
    if (channel.type !== lastType) {
      if (lastType === "radio") throw new Error(`tür sırası bozuldu: ${channel.name}`);
      lastType = channel.type;
      lastRank = -1;
    }
    const categoryRank = rank.get(channel.category);
    if (categoryRank == null || categoryRank < lastRank) {
      throw new Error(`kategori sırası bozuldu: ${channel.name}`);
    }
    lastRank = categoryRank;
    if (isEventFeed(channel.name) && !(channel.type === "radio" && channel.name === "WDR Event")) {
      throw new Error(`etkinlik kanalı katalogda: ${channel.name}`);
    }
  }
}

function streamFormat(url) {
  const path = url.split("?")[0].split("#")[0].toLowerCase();
  if (path.endsWith(".mpd")) return "dash";
  if (path.endsWith(".m3u8")) return "hls";
  if (path.endsWith(".mp3")) return "mp3";
  if (path.endsWith(".aac")) return "aac";
  if (path.endsWith(".opus")) return "opus";
  return "audio";
}

function publicChannel(channel) {
  return {
    id: channel.id,
    name: channel.name,
    type: channel.type,
    category: channel.category,
    geo_de_only: channel.geo_de_only,
    streams: channel.streams.map((stream) => ({
      url: stream.url,
      geo_de_only: stream.geo_de_only,
      format: streamFormat(stream.url),
    })),
  };
}

function signature(channels) {
  return JSON.stringify(channels.map(publicChannel));
}

function readJsonIfExists(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(readText(file));
}

function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function writeIfChanged(file, text) {
  assertInside(file);
  const prev = fs.existsSync(file) ? fs.readFileSync(file) : null;
  const next = Buffer.from(text);
  if (prev && prev.equals(next)) return false;
  fs.writeFileSync(file, next);
  return true;
}

function assertInvariants(tv, radio) {
  const all = [...tv, ...radio];
  const ids = new Set();
  let tvStreams = 0;
  let radioStreams = 0;
  for (const channel of all) {
    if (ids.has(channel.id)) throw new Error(`yinelenen id: ${channel.id}`);
    ids.add(channel.id);
    if (!channel.streams.length) throw new Error(`akışsız kanal: ${channel.name}`);
    const geoOnly = channel.streams.every((stream) => stream.geo_de_only);
    if (channel.geo_de_only !== geoOnly) {
      throw new Error(`geo_de_only uyuşmuyor: ${channel.name}`);
    }
    let seenGeo = false;
    for (const stream of channel.streams) {
      if (stream.geo_de_only) seenGeo = true;
      else if (seenGeo) {
        throw new Error(`çalışan link 403 yedeğinden sonra: ${channel.name}`);
      }
    }
    if (channel.type === "tv") tvStreams += channel.streams.length;
    else radioStreams += channel.streams.length;
  }
  if (tvStreams === 0 || radioStreams === 0) {
    throw new Error(`boş katalog: tv=${tvStreams} radyo=${radioStreams}`);
  }
}

function loadCatalog() {
  const tvRows = parseCsv(readText(path.join(SOURCES, "tv.csv")));
  const radioRows = parseCsv(readText(path.join(SOURCES, "radio.csv")));
  const tvGroups = parseM3uGroups(readText(path.join(SOURCES, "tv.m3u")));
  const radioGroups = parseM3uGroups(readText(path.join(SOURCES, "radio.m3u")));

  const tv = buildChannels("tv", tvRows, "channel", TV_CATEGORY, tvGroups);
  const radio = buildChannels("radio", radioRows, "station", RADIO_CATEGORY, radioGroups);
  const channels = [...tv.channels, ...radio.channels];
  const approval = mergeApproval(channels);
  applyRenames(channels);
  const onay16 = applyOnay20261016(channels);
  const onay18 = applyOctober18(channels);
  const onay19 = applyOctober19(channels);
  const onay20 = applyOctober20(channels);
  const onay21 = applyOctober21(channels);
  const onay22 = applyOctober22(channels);
  const onay23 = applyOctober23(channels);
  const onay24 = applyOctober24(channels);
  const onay24b = applyOctober24Batch(channels);
  const onay25 = applyOctober25(channels);
  const onay26 = applyOctober26(channels);
  const onay27 = applyOctober27(channels);
  const onay28 = applyOctober28(channels);
  const onay30 = applyOctober30(channels);
  const onay31 = applyOctober31(channels);
  const onay1101 = applyNovember1(channels);
  const onay1103 = applyNovember3(channels);
  const onay1104 = applyNovember4(channels);
  const onay1105 = applyNovember5(channels);
  const onay1106 = applyNovember6(channels);
  const onay1107 = applyNovember7(channels);
  const onay1108 = applyNovember8(channels);
  const onay1109 = applyNovember9(channels);
  const onay1113 = applyNovember13(channels);
  const onay1118 = applyNovember18(channels);
  const onay1123 = applyNovember23(channels);
  const onay1124 = applyNovember24(channels);
  const onay1125 = applyNovember25(channels);
  const onay1129 = applyNovember29(channels);
  const grouped = orderCatalog(channels);
  const previous = readJsonIfExists(path.join(DIR, "channels.json"));
  assignIds(grouped, previous?.channels);
  assertInvariants(
    grouped.filter((channel) => channel.type === "tv"),
    grouped.filter((channel) => channel.type === "radio"),
  );
  assertGrouped(grouped);

  return {
    channels: grouped,
    dropped: [...tv.dropped, ...radio.dropped],
    missingGroup: tv.missingGroup + radio.missingGroup,
    tvCount: grouped.filter((channel) => channel.type === "tv").length,
    radioCount: grouped.filter((channel) => channel.type === "radio").length,
    approval,
    onay16,
    onay18,
    onay19,
    onay20,
    onay21,
    onay22,
    onay23,
    onay24,
    onay24b,
    onay25,
    onay26,
    onay27,
    onay28,
    onay30,
    onay31,
    onay1101,
    onay1103,
    onay1104,
    onay1105,
    onay1106,
    onay1107,
    onay1108,
    onay1109,
    onay1113,
    onay1118,
    onay1123,
    onay1124,
    onay1125,
    onay1129,
  };
}

function buildOutputs(catalog, opts) {
  const channelsPath = path.join(DIR, "channels.json");
  const previous = readJsonIfExists(channelsPath);
  const publicChannels = catalog.channels.map(publicChannel);
  const prevChannels = Array.isArray(previous?.channels) ? previous.channels : null;
  const same =
    prevChannels !== null && signature(catalog.channels) === JSON.stringify(prevChannels);
  const prevRevision = Number(previous?._revision) || 0;

  let revision;
  let updatedAt;
  if (same && !opts.bump) {
    revision = prevRevision;
    updatedAt = previous.updatedAt;
  } else if (prevRevision > 0 && (opts.bump || !same)) {
    revision = prevRevision + 1;
    updatedAt = new Date().toISOString();
  } else {
    revision = 1;
    updatedAt = new Date().toISOString();
  }
  if (!updatedAt) updatedAt = new Date().toISOString();

  const channelsDoc = {
    _revision: revision,
    updatedAt,
    app: "ZapIt TV",
    channels: publicChannels,
  };
  const channelsText = `${JSON.stringify(channelsDoc, null, 2)}\n`;
  const metadataDoc = {
    revision,
    updatedAt,
    channelCount: publicChannels.length,
    files: {
      "channels.json": { sha256: sha256(channelsText) },
    },
  };
  const metadataText = `${JSON.stringify(metadataDoc, null, 2)}\n`;
  const tvM3u = renderM3u(
    "ZapIt TV — Almanya TV (kategoriye göre, ölü linkler çıkarıldı)",
    catalog.channels.filter((channel) => channel.type === "tv"),
  );
  const radioM3u = renderM3u(
    "ZapIt TV — Almanya radyo (kategoriye göre, ölü linkler çıkarıldı)",
    catalog.channels.filter((channel) => channel.type === "radio"),
  );

  return { channelsText, metadataText, tvM3u, radioM3u, revision, same };
}

function main() {
  const args = new Set(process.argv.slice(2));
  const check = args.has("--check");
  const bump = args.has("--bump");
  if (check && bump) throw new Error("--check ve --bump birlikte kullanılamaz");

  const catalog = loadCatalog();
  const outputs = buildOutputs(catalog, { bump });
  const targets = {
    [path.join(DIR, "channels.json")]: outputs.channelsText,
    [path.join(DIR, "metadata.json")]: outputs.metadataText,
    [path.join(DIR, "tv.m3u")]: outputs.tvM3u,
    [path.join(DIR, "radio.m3u")]: outputs.radioM3u,
  };

  if (check) {
    const drifted = Object.entries(targets).filter(([file, text]) => {
      if (!fs.existsSync(file)) return true;
      return !fs.readFileSync(file).equals(Buffer.from(text));
    });
    if (drifted.length) {
      console.error(
        `[almanya] KATALOG KAYMIS: ${drifted.map(([file]) => path.basename(file)).join(", ")}`,
      );
      console.error("[almanya] node almanya/tools/build.mjs ile yeniden üretin.");
      process.exit(1);
    }
    console.log(
      `[almanya] tamam revision=${outputs.revision} kanal=${catalog.channels.length}`,
    );
    return;
  }

  const wrote = [];
  for (const [file, text] of Object.entries(targets)) {
    if (writeIfChanged(file, text)) wrote.push(path.basename(file));
  }

  const hash = sha256(outputs.channelsText);
  console.log(
    `[almanya] TV ${catalog.tvCount} kanal, radyo ${catalog.radioCount} kanal, ` +
      `${catalog.channels.reduce((sum, channel) => sum + channel.streams.length, 0)} yayın`,
  );
  console.log(
    `[almanya] revision=${outputs.revision} ${outputs.same && !bump ? "(değişmedi)" : "(güncellendi)"}`,
  );
  const approval = catalog.approval || {};
  console.log(
    `[almanya] onay: +${approval.addedChannels || 0} kanal, +${approval.addedLinks || 0} link, ` +
      `etkinlik atlandı ${approval.skippedEvents || 0}, yinelenen URL ${approval.skippedDupes || 0}`,
  );
  const onay16 = catalog.onay16 || {};
  console.log(
    `[almanya] onay-2026-10-16: +${onay16.addedChannels || 0} kanal, ` +
      `+${onay16.addedLinks || 0} link, -${onay16.removedLinks || 0} link`,
  );
  const onay18 = catalog.onay18 || {};
  console.log(
    `[almanya] onay-2026-10-18: +${onay18.addedChannels || 0} kanal, ` +
      `+${onay18.addedLinks || 0} link, -${onay18.removedLinks || 0} link, ` +
      `-${onay18.removedChannels || 0} kanal, ölü aday atlandı ${onay18.skippedDead || 0}`,
  );
  if (onay18.removedChannelNames?.length) {
    console.log(`[almanya] akışı kalmayan kanallar: ${onay18.removedChannelNames.join(", ")}`);
  }
  const onay19 = catalog.onay19 || {};
  console.log(
    `[almanya] onay-2026-10-19: +${onay19.addedChannels || 0} kanal, ` +
      `+${onay19.addedLinks || 0} link, Sonnenklar atlandı ${onay19.skippedSonnenklar || 0}` +
      (onay19.addedChannelNames?.length ? ` (${onay19.addedChannelNames.join(", ")})` : ""),
  );
  const onay20 = catalog.onay20 || {};
  console.log(
    `[almanya] onay-2026-10-20: +${onay20.addedChannels || 0} kanal, ` +
      `+${onay20.addedLinks || 0} link, sonda ${onay20.demotedLinks || 0} ölü link`,
  );
  const onay21 = catalog.onay21 || {};
  console.log(
    `[almanya] onay-2026-10-21: +${onay21.addedChannels || 0} kanal, ` +
      `+${onay21.addedLinks || 0} link, sonda ${onay21.demotedLinks || 0} ölü link`,
  );
  const onay22 = catalog.onay22 || {};
  console.log(
    `[almanya] onay-2026-10-22: +${onay22.addedChannels || 0} kanal, ` +
      `+${onay22.addedLinks || 0} link, yinelenen ${onay22.skippedDupes || 0}, ` +
      `sonda ${onay22.demotedLinks || 0} link`,
  );
  const onay23 = catalog.onay23 || {};
  console.log(
    `[almanya] onay-2026-10-23: +${onay23.addedChannels || 0} kanal, ` +
      `+${onay23.addedLinks || 0} link, -${onay23.removedLinks || 0} link, ` +
      `-${onay23.removedChannels || 0} kanal, MDR Klassik atlandı ${onay23.skippedKlassik || 0}`,
  );
  if (onay23.removedChannelNames?.length) {
    console.log(`[almanya] çıkarılan kanallar: ${onay23.removedChannelNames.join(", ")}`);
  }
  const onay24 = catalog.onay24 || {};
  console.log(
    `[almanya] temizlik-2026-10-24: -${onay24.removedChannels || 0} kanal, ` +
      `-${onay24.removedLinks || 0} link, -${onay24.removedUrls || 0} URL, ` +
      `yeniden adlandırılan ${onay24.renamed?.length || 0}`,
  );
  if (onay24.removedChannelNames?.length) {
    console.log(`[almanya] temizlikte çıkanlar: ${onay24.removedChannelNames.join(", ")}`);
  }
  const onay24b = catalog.onay24b || {};
  console.log(
    `[almanya] onay-2026-10-24: +${onay24b.addedChannels || 0} kanal, ` +
      `+${onay24b.addedLinks || 0} link, -${onay24b.removedLinks || 0} link, ` +
      `parametre temizlenen ${onay24b.replacedLinks || 0}, ` +
      `tema ${onay24b.skippedThemes || 0}, etkinlik ${onay24b.skippedEvents || 0}, ` +
      `bölgesel ${onay24b.skippedRegional || 0}, yanlış istasyon ${onay24b.skippedWrong || 0}`,
  );
  if (onay24b.addedChannelNames?.length) {
    console.log(`[almanya] eklenen kanallar: ${onay24b.addedChannelNames.join(", ")}`);
  }
  const onay25 = catalog.onay25 || {};
  console.log(
    `[almanya] onay-2026-10-25: +${onay25.addedChannels || 0} kanal, ` +
      `+${onay25.addedLinks || 0} link, -${onay25.removedLinks || 0} link, ` +
      `zaten yok ${onay25.alreadyAbsent || 0}, sonda ${onay25.demotedLinks || 0}`,
  );
  if (onay25.addedChannelNames?.length) {
    console.log(`[almanya] eklenen kanallar: ${onay25.addedChannelNames.join(", ")}`);
  }
  const onay26 = catalog.onay26 || {};
  console.log(
    `[almanya] onay-2026-10-26: +${onay26.addedChannels || 0} kanal, ` +
      `+${onay26.addedLinks || 0} link, -${onay26.removedLinks || 0} link, ` +
      `ek tema -${onay26.removedThemeExtra || 0}, ` +
      `-${onay26.removedChannels || 0} kanal, Tagesschau durdu ${onay26.skippedFlaky || 0}, ` +
      `UNSERDING atlandı ${onay26.skippedNot || 0}`,
  );
  if (onay26.removedChannelNames?.length) {
    console.log(`[almanya] ana yayını kalmayanlar: ${onay26.removedChannelNames.join(", ")}`);
  }
  const onay27 = catalog.onay27 || {};
  console.log(
    `[almanya] onay-2026-10-27: +${onay27.addedChannels || 0} kanal, ` +
      `+${onay27.addedLinks || 0} link, -${onay27.removedLinks || 0} link, ` +
      `geo ${onay27.geoLinks || 0}, yinelenen ${onay27.skippedDupes || 0}`,
  );
  const onay28 = catalog.onay28 || {};
  console.log(
    `[almanya] onay-2026-10-28: +${onay28.addedChannels || 0} kanal, ` +
      `+${onay28.addedLinks || 0} link, -${onay28.removedLinks || 0} link, ` +
      `SR durdu ${onay28.skippedSr || 0}, yinelenen ${onay28.skippedDupes || 0}`,
  );
  const onay30 = catalog.onay30 || {};
  console.log(
    `[almanya] onay-2026-10-30: +${onay30.addedChannels || 0} kanal, ` +
      `+${onay30.addedLinks || 0} link, -${onay30.removedLinks || 0} link, ` +
      `Finest durdu ${onay30.skippedFinest || 0}, SR durdu ${onay30.skippedSr || 0}, ` +
      `yinelenen ${onay30.skippedDupes || 0}`,
  );
  const onay31 = catalog.onay31 || {};
  console.log(
    `[almanya] onay-2026-10-31: +${onay31.addedChannels || 0} kanal, ` +
      `+${onay31.addedLinks || 0} link, -${onay31.removedLinks || 0} link, ` +
      `-${onay31.removedChannels || 0} kanal, izle ${onay31.skippedWatch || 0}, ` +
      `yinelenen ${onay31.skippedDupes || 0}`,
  );
  if (onay31.removedChannelNames?.length) {
    console.log(`[almanya] çıkarılan kanal: ${onay31.removedChannelNames.join(", ")}`);
  }
  const onay1101 = catalog.onay1101 || {};
  console.log(
    `[almanya] onay-2026-11-01: +${onay1101.addedChannels || 0} kanal, ` +
      `+${onay1101.addedLinks || 0} link, -${onay1101.removedLinks || 0} link, ` +
      `izle/iyileşti ${onay1101.skippedWatch || 0}, yinelenen ${onay1101.skippedDupes || 0}`,
  );
  const onay1103 = catalog.onay1103 || {};
  console.log(
    `[almanya] onay-2026-11-03: +${onay1103.addedChannels || 0} kanal, ` +
      `+${onay1103.addedLinks || 0} link, izle atlandı ${onay1103.skippedWatch || 0}, ` +
      `yinelenen ${onay1103.skippedDupes || 0}`,
  );
  if (onay1103.addedChannelNames?.length) {
    console.log(`[almanya] eklenen kanallar: ${onay1103.addedChannelNames.join(", ")}`);
  }
  const onay1104 = catalog.onay1104 || {};
  console.log(
    `[almanya] onay-2026-11-04: +${onay1104.addedChannels || 0} kanal, ` +
      `+${onay1104.addedLinks || 0} link, watch ${onay1104.skippedWatch || 0}, ` +
      `yinelenen ${onay1104.skippedDupes || 0}`,
  );
  if (onay1104.addedChannelNames?.length) {
    console.log(`[almanya] eklenen kanallar: ${onay1104.addedChannelNames.join(", ")}`);
  }
  const onay1105 = catalog.onay1105 || {};
  console.log(
    `[almanya] onay-2026-11-05: +${onay1105.addedChannels || 0} kanal, ` +
      `+${onay1105.addedLinks || 0} link, watch/flaky ${onay1105.skippedWatch || 0}, ` +
      `yinelenen ${onay1105.skippedDupes || 0}`,
  );
  if (onay1105.addedChannelNames?.length) {
    console.log(`[almanya] eklenen kanallar: ${onay1105.addedChannelNames.join(", ")}`);
  }
  const onay1106 = catalog.onay1106 || {};
  console.log(
    `[almanya] onay-2026-11-06: +${onay1106.addedChannels || 0} kanal, ` +
      `+${onay1106.addedLinks || 0} link, watch ${onay1106.skippedWatch || 0}, ` +
      `yinelenen ${onay1106.skippedDupes || 0}`,
  );
  const onay1107 = catalog.onay1107 || {};
  console.log(
    `[almanya] onay-2026-11-07: +${onay1107.addedChannels || 0} kanal, ` +
      `+${onay1107.addedLinks || 0} link, -${onay1107.removedLinks || 0} link`,
  );
  if (onay1107.addedChannelNames?.length) {
    console.log(`[almanya] eklenen kanallar: ${onay1107.addedChannelNames.join(", ")}`);
  }
  const onay1108 = catalog.onay1108 || {};
  console.log(
    `[almanya] onay-2026-11-08: +${onay1108.addedLinks || 0} link, ` +
      `-${onay1108.removedLinks || 0} link, korunan ${onay1108.skippedProtect || 0}, ` +
      `izle ${onay1108.skippedIzle || 0}, canlı eski ${onay1108.keptLive || 0}, ` +
      `belirsiz eski ${onay1108.keptAmbiguous || 0}, elenen yeni ${onay1108.skippedNew || 0}`,
  );
  const onay1109 = catalog.onay1109 || {};
  console.log(
    `[almanya] onay-2026-11-09: -${onay1109.removedChannels || 0} kanal, ` +
      `-${onay1109.removedLinks || 0} link`,
  );
  if (onay1109.removedChannelNames?.length) {
    console.log(`[almanya] çıkarılan kanal: ${onay1109.removedChannelNames.join(", ")}`);
  }
  const onay1113 = catalog.onay1113 || {};
  console.log(
    `[almanya] onay-2026-11-13: +${onay1113.addedChannels || 0} kanal, ` +
      `-${onay1113.removedChannels || 0} kanal, ` +
      `+${onay1113.addedLinks || 0} link, ` +
      `-${onay1113.removedLinks || 0} link, ` +
      `yinelenen ${onay1113.skippedDupes || 0}`,
  );
  if (onay1113.removedChannelNames?.length) {
    console.log(`[almanya] çıkarılan kanal: ${onay1113.removedChannelNames.join(", ")}`);
  }
  if (onay1113.addedChannelNames?.length) {
    console.log(`[almanya] eklenen kanal: ${onay1113.addedChannelNames.join(", ")}`);
  }
  const onay1118 = catalog.onay1118 || {};
  console.log(
    `[almanya] onay-2026-11-18: +${onay1118.addedLinks || 0} link, ` +
      `-${onay1118.removedLinks || 0} link, yinelenen ${onay1118.skippedDupes || 0}`,
  );
  const onay1123 = catalog.onay1123 || {};
  console.log(
    `[almanya] onay-2026-11-23: -${onay1123.removedChannels || 0} kanal, ` +
      `-${onay1123.removedLinks || 0} link, korunan ${onay1123.keptLinks || 0}`,
  );
  if (onay1123.removedChannelNames?.length) {
    console.log(`[almanya] çıkarılan kanal: ${onay1123.removedChannelNames.join(", ")}`);
  }
  const onay1124 = catalog.onay1124 || {};
  console.log(
    `[almanya] onay-2026-11-24: +${onay1124.addedLinks || 0} link, ` +
      `-${onay1124.removedChannels || 0} kanal, ` +
      `-${onay1124.removedLinks || 0} link, korunan ${onay1124.keptLinks || 0}, ` +
      `atlanan ${onay1124.skippedNew || 0}`,
  );
  if (onay1124.removedChannelNames?.length) {
    console.log(`[almanya] çıkarılan kanal: ${onay1124.removedChannelNames.join(", ")}`);
  }
  const onay1125 = catalog.onay1125 || {};
  console.log(
    `[almanya] onay-2026-11-25: +${onay1125.addedLinks || 0} link, ` +
      `-${onay1125.removedChannels || 0} kanal, ` +
      `-${onay1125.removedLinks || 0} link, korunan ${onay1125.keptLinks || 0}`,
  );
  if (onay1125.removedChannelNames?.length) {
    console.log(`[almanya] çıkarılan kanal: ${onay1125.removedChannelNames.join(", ")}`);
  }
  const onay1129 = catalog.onay1129 || {};
  console.log(
    `[almanya] onay-2026-11-29: +${onay1129.addedLinks || 0} link, ` +
      `-${onay1129.removedChannels || 0} kanal, ` +
      `-${onay1129.removedLinks || 0} link, korunan ${onay1129.keptLinks || 0}`,
  );
  console.log(`[almanya] sha256=${hash}`);
  if (catalog.dropped.length) {
    console.log(`[almanya] canlı linki kalmadığı için çıkarılanlar: ${catalog.dropped.join(", ")}`);
  }
  if (catalog.missingGroup) {
    console.log(`[almanya] uyarı: ${catalog.missingGroup} URL kaynak m3u'da yok, varsayılan grup yazıldı`);
  }
  console.log(
    wrote.length ? `[almanya] yazıldı: ${wrote.join(", ")}` : "[almanya] dosyalar zaten güncel",
  );
}

try {
  main();
} catch (err) {
  console.error("[almanya] HATA:", err?.message || err);
  process.exit(1);
}

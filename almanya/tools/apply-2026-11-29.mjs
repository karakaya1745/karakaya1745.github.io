/**
 * 28 Kasım 2026 taraması, 29 Kasım kaydı.
 * Listelenen kanalların bütün linkleri üç kez denendi.
 * Hepsi HTTP 200 ve geçerli HLS veya ses döndü. Silme yok, yeni link yok.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES = path.join(DIR, "sources");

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
      throw new Error(`CSV sütun sayısı uyuşmuyor (satır ${index + 2})`);
    }
    const record = {};
    header.forEach((key, column) => {
      record[key] = cols[column];
    });
    return record;
  });
}

function must(condition, message) {
  if (!condition) throw new Error(message);
}

export function applyNovember29(channels) {
  const rows = parseCsv(fs.readFileSync(path.join(SOURCES, "onay-2026-11-29.csv"), "utf8"));
  must(rows.length === 41, `29 Kasım satır sayısı ${rows.length}`);
  must(rows.every((row) => row.tur === "koru"), "29 Kasım dosyasında silme satırı var");
  const byName = new Map(channels.map((channel) => [channel.name, channel]));
  const seen = new Set();
  for (const row of rows) {
    const channel = byName.get(row.kanal);
    must(channel, `korunan kanal yok: ${row.kanal}`);
    must(channel.streams.some((stream) => stream.url === row.link), `korunan link yok: ${row.kanal}`);
    seen.add(row.kanal);
  }
  must(seen.size === 22, `korunan kanal sayısı ${seen.size}`);
  must(channels.some((channel) => channel.name === "iSTUFF"), "iSTUFF yok");
  const tv = channels.filter((channel) => channel.type === "tv").length;
  const radio = channels.filter((channel) => channel.type === "radio").length;
  const links = channels.reduce((sum, channel) => sum + channel.streams.length, 0);
  must(tv === 165 && radio === 165 && channels.length === 330, `kanal sayısı tv=${tv} radyo=${radio}`);
  must(links === 1517, `link sayısı ${links}`);
  return {
    addedChannels: 0,
    addedLinks: 0,
    removedLinks: 0,
    removedChannels: 0,
    keptLinks: rows.length,
    keptChannels: seen.size,
    removedChannelNames: [],
  };
}

// Writes data/suburbs.json: Zimbabwe's suburbs, townships and growth points
// with the town or city and province each belongs to, for the Suburb
// suggestions. Made from OpenStreetMap (ODbL 1.0) and GeoNames (CC BY 4.0);
// the file is a Derivative Database of OpenStreetMap, so it stays under the
// ODbL (data/suburbs.LICENSE.txt). This script is the means to make it again.
//
//   node scripts/suburbs.mjs
//
// Each suburb point is put in the town that pulls it hardest: distance divided
// by the square root of the town's population, within 25 km. The province is
// that of the nearest GeoNames populated place.
import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

/** The main Overpass instance is often busy; MHIZHA_OVERPASS names another. */
const OVERPASS =
  process.env.MHIZHA_OVERPASS ?? "https://overpass-api.de/api/interpreter";
const GEONAMES = "https://download.geonames.org/export/dump/";
const OUT = new URL("../data/suburbs.json", import.meta.url);
const MAX_KM = 25;
const DEFAULT_POPULATION = 10_000;

async function fetchOk(url, init) {
  const r = await fetch(url, {
    ...init,
    headers: { "User-Agent": "mhizha-suburbs-build", ...init?.headers },
  });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r;
}

/** The named file inside a zip archive. */
function unzip(buf, name) {
  let end = buf.length - 22;
  while (buf.readUInt32LE(end) !== 0x06054b50) end--;
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(at + 10);
    const size = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28);
    const extraLen = buf.readUInt16LE(at + 30);
    const commentLen = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    const entry = buf.toString("utf8", at + 46, at + 46 + nameLen);
    if (entry === name) {
      const start =
        local +
        30 +
        buf.readUInt16LE(local + 26) +
        buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      return method === 0 ? data : inflateRawSync(data);
    }
    at += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`${name} not in the archive`);
}

function km(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** "Mkoba 12" and "Mkoba" are one suburb. */
const fold = (name) =>
  name
    .replace(/\s+\d+[A-Za-z]?$/, "")
    .replace(/\s+/g, " ")
    .trim();
const usable = (name) =>
  name !== "" && !/^(ward|section)\b/i.test(name) && !/\d/.test(name);

const query = `[out:json][timeout:180];
area["ISO3166-1"="ZW"][admin_level=2]->.zw;
nwr[place~"^(city|town|suburb|neighbourhood|quarter)$"][name](area.zw);
out tags center;`;
const osm = await (
  await fetchOk(OVERPASS, {
    method: "POST",
    body: new URLSearchParams({ data: query }),
  })
).json();
const point = (e) => ({
  lat: e.lat ?? e.center?.lat,
  lon: e.lon ?? e.center?.lon,
});

const towns = [];
const points = [];
for (const e of osm.elements) {
  const { lat, lon } = point(e);
  if (lat == null) continue;
  const name = (e.tags["name:en"] ?? e.tags.name).trim();
  if (e.tags.place === "city" || e.tags.place === "town") {
    const population =
      Number(String(e.tags.population ?? "").replace(/\D/g, "")) ||
      DEFAULT_POPULATION;
    towns.push({ name, lat, lon, population });
  } else points.push({ name, lat, lon });
}

const admin1 = new Map(
  (await (await fetchOk(`${GEONAMES}admin1CodesASCII.txt`)).text())
    .split("\n")
    .filter((l) => l.startsWith("ZW."))
    .map((l) => l.split("\t"))
    .map(([code, name]) => [code.slice(3), name.replace(/ Province$/, "")]),
);
const zip = Buffer.from(
  await (await fetchOk(`${GEONAMES}ZW.zip`)).arrayBuffer(),
);
const places = [];
for (const line of unzip(zip, "ZW.txt").toString("utf8").split("\n")) {
  const f = line.split("\t");
  if (f.length < 11 || f[6] !== "P") continue;
  const at = {
    name: f[1],
    lat: Number(f[4]),
    lon: Number(f[5]),
    province: admin1.get(f[10]) ?? "",
  };
  if (f[7] === "PPLX") points.push(at);
  else places.push(at);
}

const provinceAt = (p) => {
  let best = null;
  for (const q of places)
    if (q.province && (!best || km(p, q) < km(p, best))) best = q;
  return best?.province ?? "";
};

const pairs = new Map();
for (const p of points) {
  const name = fold(p.name);
  if (!usable(name)) continue;
  let best = null;
  let pull = Infinity;
  for (const t of towns) {
    const d = km(p, t);
    if (d > MAX_KM) continue;
    const v = d / Math.sqrt(t.population);
    if (v < pull) [best, pull] = [t, v];
  }
  if (!best || best.name.toLowerCase() === name.toLowerCase()) continue;
  const key = `${name.toLowerCase()}|${best.name}`;
  if (!pairs.has(key))
    pairs.set(key, { suburb: name, town: best.name, at: best });
}

const byTown = new Map();
for (const { suburb, town, at } of pairs.values()) {
  if (!byTown.has(town))
    byTown.set(town, { town, province: provinceAt(at), suburbs: [] });
  byTown.get(town).suburbs.push(suburb);
}
const list = [...byTown.values()].sort((a, b) => a.town.localeCompare(b.town));
for (const t of list) t.suburbs.sort((a, b) => a.localeCompare(b));

const json = JSON.stringify({
  source: `© OpenStreetMap contributors (ODbL 1.0) and GeoNames (CC BY 4.0), ${new Date().toISOString().slice(0, 10)}`,
  towns: list,
});
writeFileSync(OUT, `${json}\n`);
console.log(
  `${pairs.size} suburbs in ${list.length} towns, ${json.length} bytes`,
);

# A built-in list of suburbs

Answers [issue 13](../issues/13-a-built-in-list-of-suburbs.md). Researched 2026-12-05. Builds on [how addresses work in Zimbabwe](https://github.com/tamukamasvingise/mhizha/blob/research/how-addresses-work-in-zimbabwe/.scratch/mhizha-ux/research/how-addresses-work-in-zimbabwe.md) (branch `research/how-addresses-work-in-zimbabwe`).

## Answer

A free list exists, but it is far from complete. Two open sources together give about 440 distinct suburb names. Almost all of them are in Harare and Bulawayo (and the area around Epworth, Chitungwiza and Ruwa). Most of Zimbabwe's roughly 100 towns have no suburbs in either source, and growth points are almost entirely missing. So:

1. **The list can only suggest, never decide.** Suburb must stay free text, and Town or city must stay a field the user can type in and change. When a suburb the user types is on the list, the app can fill in Town or city (and Province, if it is ever wanted) as a pre-filled value the user can correct.
2. **It is small.** About 450 rows of name, town and province is roughly 20 KB as JSON, under 10 KB compressed. Even a complete list of a few thousand rows would stay under 200 KB.
3. **A GPL-3.0 app may ship it**, as a separate data file under its own licence. OpenStreetMap data is ODbL (share-alike on the data, not the code). GeoNames is CC BY 4.0 (credit only). Both need a visible credit (see "Licence and credit").
4. **Names repeat across towns.** About 1 in 50 names in today's data belongs to more than one town (for example Hillside, Queensdale and Westgate in both Harare and Bulawayo). More repeats will appear as smaller towns are mapped. A match must offer every town it belongs to and never pick one silently.

The list will not know about many local names. "Kamfinsa" is a real Harare place name, but neither source has it as a suburb: OSM has it only as Kamfinsa Shopping Centre, inside the suburb Greendale.

## Which free lists exist

| Source | What it has | Parent town and province | Licence |
|---|---|---|---|
| **OpenStreetMap** (via Overpass, Geofabrik or the HOT export on HDX) | `place=suburb`, `neighbourhood`, `quarter` points; some suburb boundaries (`admin_level=10`); towns, villages, a few growth points | Not stored on the point. Derived at build time: province by point-in-polygon on the 10 `admin_level=4` boundaries, town by containing boundary or nearest town | ODbL 1.0 |
| **GeoNames** (`ZW.zip` dump) | 291 `PPLX` ("section of populated place") rows, plus 1,766 `PPL` (populated places) | Province code (`admin1`) on every row; no parent town | CC BY 4.0 |
| **OCHA COD-AB** (HDX) | 10 provinces, 91 districts, 1,961 wards | Wards only, no suburb names | CC BY-IGO |
| **HOT export "Populated Places"** (HDX) | Same OSM data as above, packaged weekly (GeoJSON 1.7 MB) | As OSM | ODbL |

Sources: [GeoNames readme in ZW.zip](https://download.geonames.org/export/dump/) ("licensed under a Creative Commons Attribution 4.0 License"); [GeoNames feature codes](https://www.geonames.org/export/codes.html); [HDX cod-ab-zwe](https://data.humdata.org/dataset/cod-ab-zwe) (licence CC BY-IGO, "Admin 3: 1961 Ward", boundaries last edited 2018); [HDX hotosm_zwe_populated_places](https://data.humdata.org/dataset/hotosm_zwe_populated_places) (ODbL; "Coverage reflects where volunteer mappers have been active").

No list from the national statistics office (ZIMSTAT) or the Surveyor-General with suburb names and an open licence was found. Census geography goes down to wards, which are electoral and administrative units, not the suburb names people write in addresses.

## How complete

OpenStreetMap, Overpass query over Zimbabwe on 2026-12-05 (data timestamp 2026-12-05T17:28Z):

| `place=` | Count |
|---|---|
| city | 8 (Harare, Bulawayo, Chitungwiza, Gweru, Mutare, Kwekwe, Kadoma, Masvingo) |
| town | 92 |
| suburb | 142 |
| neighbourhood | 71 |
| quarter | 30 |
| village | 437 |
| hamlet | 187 |
| growth point (name contains "Growth Point") | 4 (Nyika, Chitakatira, Kabidza, Nemanwa) |

Plus 55 `admin_level=10` boundaries (suburbs such as Greendale and The Grange, but also bare "Ward 1" to "Ward 6") and 8 at `admin_level=8` (for example Epworth, Norton, Makuti Township).

Suburb-level OSM points by nearest town: Harare 54, Bulawayo 54, Chinhoyi 21, Epworth 20, Chitungwiza 14, Gwanda 12, Beitbridge 10, Gweru 9, then 1 to 5 each for about 20 more towns. Mutare has 3, Masvingo 4, Kwekwe 4. About 65 of the 100 towns have none.

GeoNames `PPLX` by nearest town: Harare 141, Bulawayo 114, Epworth area 25, and 11 elsewhere.

Combined and de-duplicated (section numbers like "Mkoba 12" folded into "Mkoba"): **about 437 distinct suburb names in about 30 towns.** For scale, Harare alone has well over 100 suburbs, and every town has several high-density townships. Many well-known names are missing from both sources: in this sample, Dangamvura (Mutare) and Mabvazuva are not suburbs in either. Senga and Mucheke are in OSM only.

Growth points and rural business centres are the weakest part. OSM tags most of them as `village` or `town` with no "growth point" marker, and GeoNames has none named as such. A list cannot tell a growth point apart from a village.

## Size in the app

Estimated from the sample above, not measured on a built app:

- One row is name, town and province: about 40 to 50 bytes as JSON. 450 rows is about 20 KB, under 10 KB gzipped (Android APKs are compressed).
- Adding towns, villages and the 4 growth points (about 750 more rows) roughly doubles it.
- A complete list, if it existed (a few thousand rows), would still be under 200 KB.

Size is not a constraint. The full GeoJSON from HDX (1.7 MB) or the Geofabrik extract should never ship; a build script should reduce it to the three columns.

## Licence and credit

**OpenStreetMap (ODbL 1.0).**

- A list extracted from OSM and shipped in the app is a Derivative Database. When it is distributed to the public, it "must remain under the ODbL" ([OSMF Licence and Legal FAQ](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ)). The share-alike applies to the data, not to the app's GPL-3.0 code. Ship it as its own file (for example `data/suburbs.json`) with a note that it is ODbL, and keep the build script that makes it in the repo. The script is the easiest way to meet the requirement to offer the database or the means to make it.
- Credit: "OpenStreetMap", making clear the data is under ODbL, which can be done by linking to `https://www.openstreetmap.org/copyright`. "© OpenStreetMap contributors" is still acceptable ([OSMF Attribution Guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)).
- Where: the guidelines say the notice must be where users "would customarily expect it". For a database, they mention a readme or the data's metadata. For an app with no map, an "About" or "Data licences" item is the accepted place.

**GeoNames (CC BY 4.0).** Credit "GeoNames" with a link to `https://www.geonames.org` and the licence. No share-alike.

**OCHA COD-AB (CC BY-IGO).** Credit OCHA. Only relevant if wards are used, which is not recommended.

Mixing OSM and GeoNames rows in one file makes the whole file a Derivative Database of OSM, so the whole file is ODbL. That is fine for an open-source app.

Suggested credit on an About or Data licences screen:

> Suburb and town names © OpenStreetMap contributors, available under the Open Database Licence (openstreetmap.org/copyright), and from GeoNames (geonames.org), CC BY 4.0.

## How often names repeat

In the combined sample (437 names), 9 names were matched to two different towns. After removing two false matches (Greendale and Hopley sit inside Harare but near the Epworth and Chitungwiza points), these remain:

| Name | Towns |
|---|---|
| Hillside | Harare, Bulawayo |
| Queensdale | Harare, Bulawayo |
| Westgate | Harare, Bulawayo |
| Riverside | Bulawayo, Chinhoyi |
| Orange Grove | Bulawayo, Chinhoyi |
| Gunhill | Harare, Chinhoyi |
| Msasa Park | Harare area, Kwekwe |

That is about 2% of names in today's data. The real rate is higher, because the data covers mainly two cities:

- Colonial-era English names are the ones that repeat in the sample (Hillside, Queensdale, Westgate, Riverside, Orange Grove). Once smaller towns are mapped, more will appear.
- Generic area names such as CBD, Industrial or Light Industry are likely to exist in most towns. This is expected, not measured: today's data rarely maps them as suburbs.
- Shona and Ndebele names also repeat. "Mabvazuva" is in OSM only as a road name, both in Harare (St Mary's, Chitungwiza area) and in Rusape. "Newlands" is in the data only in Harare (GeoNames `PPLX`, -17.80, 31.08), though OSM has shops and clinics named after it rather than a suburb point.
- GeoNames populated places (`PPL`) repeat more: 68 of 2,020 names occur more than once (for example Gudo 5 times, Mapfumo 4, Pumula 3).

So a suburb name alone cannot always fill in the town. When the typed suburb matches more than one town, offer each one; when it matches none, leave Town or city for the user.

## Kamfinsa and Cambridge Close

- **Kamfinsa is in Harare.** OSM and Nominatim have "Kamfinsa Shopping Centre" (way 350212567, `landuse=commercial`) plus a Pick n Pay and a vet clinic named after it, all with the address "Greendale, Harare, Harare Province". Kamfinsa is not mapped as a suburb or neighbourhood in OSM, and GeoNames does not have it. People use it as an area name; the map puts it in Greendale.
- **Cambridge Close is in OSM.** Way 25956352, `highway=residential`, "Cambridge Close, Greendale, Harare", at -17.8035, 31.1208. It is about 450 m west of Kamfinsa Shopping Centre (-17.8045, 31.1249), so "Cambridge Close, Kamfinsa" is a real street in that area. It is the only Cambridge Close in Zimbabwe that Nominatim finds. A geocoder will find it from "Cambridge Close, Harare", but "Kamfinsa" as a suburb will not match. The address resolves to suburb Greendale.

This is the typical gap: the name a user writes as their suburb is often a local area or shopping-centre name that the list does not have. The list must never reject or rewrite it.

## Method

- Overpass API (maps.mail.ru instance; the main instance was at capacity): `area["ISO3166-1"="ZW"][admin_level=2]; nwr[place]; out tags center;` and `rel[boundary=administrative]; out tags center;`, 2026-12-05. Parent town assigned by nearest `place=city|town` point, which is rough near town edges (hence the false matches noted above).
- GeoNames `ZW.zip` dump downloaded 2026-12-05 (25,019 rows).
- Nominatim, a handful of searches with `countrycodes=zw`, one per second.
- HDX CKAN API (`package_show`) for the COD-AB and HOT export metadata.
- No data files are committed; only counts and sample names.

## Sources

- OSMF, Licence and Legal FAQ: https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ
- OSMF, Attribution Guidelines: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
- OpenStreetMap copyright page: https://www.openstreetmap.org/copyright
- OSM wiki, Key:place: https://wiki.openstreetmap.org/wiki/Key:place
- GeoNames dump and readme (CC BY 4.0): https://download.geonames.org/export/dump/
- GeoNames feature codes: https://www.geonames.org/export/codes.html
- HDX, Zimbabwe subnational administrative boundaries (COD-AB): https://data.humdata.org/dataset/cod-ab-zwe
- HDX, Zimbabwe Populated Places (OpenStreetMap export): https://data.humdata.org/dataset/hotosm_zwe_populated_places
- Nominatim objects: Kamfinsa Shopping Centre https://www.openstreetmap.org/way/350212567, Cambridge Close https://www.openstreetmap.org/way/25956352, Greendale boundary https://www.openstreetmap.org/relation/6086899

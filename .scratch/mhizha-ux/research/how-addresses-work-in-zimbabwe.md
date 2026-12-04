# How addresses work in Zimbabwe

Answers [issue 02](../issues/02-how-addresses-work-in-zimbabwe.md). Researched 2026-12-04.

## Answer

Number, Street, Suburb and Town or city are enough, as long as:

1. **Number takes a stand number as well as a house number.** In many towns, and in most high-density suburbs, the only number a property has is its stand number. OpenStreetMap maps it as a plain house number, so Nominatim finds it the same way.
2. **Street is optional.** Where there is no street name, the address is Number + Suburb (or township, section, village or growth point) + Town. OpenStreetMap maps this as `addr:place`, and Nominatim handles it.
3. **Suburb keeps its section number** ("Warren Park 1", "Zengeza 3", "Mkoba 12"). The national post office writes it that way. Nominatim finds the section when it is mapped and falls back to the parent suburb when it is not.
4. **The number is stored without a "Stand" or "No." prefix.** Show "Stand" as the field hint, not as part of the value. Nominatim found `1163, Nyamhunga, Kariba` but found nothing for `Stand 1163, Nyamhunga, Kariba`.
5. **Building or complex is fine as an optional extra.** Named malls and buildings are mapped and can be found by name alone (for example "Joina City, Harare").

There are no postcodes, and the post office's own format has no Province line. This fits the settled decision to ask neither Province nor Country. A future location feature should search with country code `zw` rather than asking the user for a country.

With today's map data, a free geocoder will usually place an address at street or suburb level, not at the exact house. House-number coverage is thin and patchy (see "What Nominatim finds today"). So the location feature should accept a suburb-level match and let the user move the pin. It should not treat a missing house-level match as a bad address.

## How addresses are written

**Official postal format (UPU / Zimbabwe PTC, 2005).** The Universal Postal Union's addressing sheet for Zimbabwe gives two examples ([UPU, ZWE addressing sheet](https://www.upu.int/UPU/media/upu/PostalEntitiesFiles/addressingUnit/zweEn.pdf)):

```
Ms. Sue Susan          Mr. Joe John
34–6th Crescent        P.O. Box AY 30
Warren Park 1          Amby
HARARE                 HARARE
ZIMBABWE               ZIMBABWE
```

The order is number and street, then suburb (with its section number), then town in capitals, then country. There is no postcode line. The sheet lists the ten provinces but does not use them in the address. The second example is a P.O. Box at a named post office ("AY" box series, Amby). Box addresses are postal only and say nothing about where a business actually is, so they do not belong in Mhizha's location address.

**Stand numbers.** A Zimbabwean contributor working with Kariba Town council wrote to the OSM Africa list: "most streets in Kariba are not officially named", "most houses do not have street numbers or street names/addresses", but every house has a "Stand Number" given when the property is bought. The council planned to share property boundaries with stand numbers to make geocoding work ([talk-africa, Feb 2019](https://lists.openstreetmap.org/pipermail/talk-africa/2019-February/000301.html)).

**Stand numbers in streets.** In high-density suburbs the number on a street address is often the stand number itself. OSM data in Dzivarasekwa, Harare, has addresses like `3866 1st Street` and `10056 Musika Street`, and compound forms like `52A/B` and `171/9/10` also appear (Overpass sample, below). So the Number field must be free text: digits, letters, `/` and `-`.

**Streetless places.** In Kariba's Nyamhunga township, OSM maps buildings as `addr:housenumber=1163` + `addr:place=Nyamhunga`, with no street (Overpass sample, below). Growth points, rural business centres and mission or village sites are addressed the same way: name of place plus, at most, a stand number.

**Delivery services.** Zimpost's own PostBike last-mile quote form asks only for a free-text "pickup address" and "delivery address", and says it delivers to "a bustling city center or a rural community" ([zimpost.co.zw](https://www.zimpost.co.zw/)). No courier form found asks for a postcode or province. No Zimbabwean primary source was found that sets out what courier forms require beyond that. International carriers only give general advice: add a phone number and directions where there is no formal street address.

## How OpenStreetMap and Nominatim handle it

- `addr:housenumber` "may contain letters, dashes or other characters". `addr:street` is the street name. `addr:place` is for addresses that belong to a place rather than a street, and "should not be used together with `addr:street`". `addr:suburb` and `addr:city` give the settlement and town ([OSM wiki, Key:addr:*](https://wiki.openstreetmap.org/wiki/Key:addr:*); [Key:addr:place](https://wiki.openstreetmap.org/wiki/Key:addr:place)).
- Nominatim attaches a house number to the street of the same name. Without `addr:street`, it attaches the number to the closest street. With `addr:place`, it looks for a place of that name (suburb, neighbourhood, village and similar ranks 16 to 25) and, if none exists, still shows the name in the address ([Nominatim docs, Indexing](https://nominatim.org/release-docs/latest/develop/Indexing/)).
- Address ranks: city 13 to 16, suburb 17 to 21, neighbourhood 22 to 24, street 26 to 27, house number 30 ([Nominatim docs, Ranking](https://nominatim.org/release-docs/latest/customize/Ranking/)). This matches the four fields Mhizha asks for.
- Search accepts free text (`q=`) or structured fields (`street` = "housenumber and streetname", `city`, `county`, `state`, `country`, `postalcode`, `amenity`), but not both at once. `countrycodes=zw` is a hard filter ([Nominatim docs, Search](https://nominatim.org/release-docs/latest/api/Search/)). Bulk use is limited by the [OSMF usage policy](https://operations.osmfoundation.org/policies/nominatim/): at most one request a second, a real User-Agent, and no heavy use. That matters for a later feature, which should geocode one address on demand, not in bulk.
- The Zimbabwe wiki page has no country-specific address rules ([OSM wiki, Zimbabwe](https://wiki.openstreetmap.org/wiki/Zimbabwe)).

## What Nominatim finds today

Overpass counts for Zimbabwe on 2026-12-04: 45,114 objects with `addr:housenumber`, 7,765 with `addr:street` and 4,647 with `addr:place`. Most numbered objects carry no street at all, and outside the Harare CBD and a few suburbs and towns most addresses are not mapped.

Test queries against nominatim.openstreetmap.org with `countrycodes=zw`:

| Query | Result |
|---|---|
| `80 Samora Machel Avenue, Harare` | Exact building (CBD addresses are well mapped) |
| `3866 1st Street` | Exact house, Dzivarasekwa Section 3 (stand number as house number) |
| `1163, Nyamhunga` | Exact building, Nyamhunga, Kariba (streetless `addr:place`) |
| `Stand 1163, Nyamhunga, Kariba` | Nothing: the word "Stand" breaks the match |
| `34 6th Crescent, Warren Park, Harare` (UPU example) | Nothing: number and street not mapped |
| `Warren Park 1, Harare` | Neighbourhood found |
| `Zengeza 3, Chitungwiza` | Section found |
| `Budiriro 2, Harare`, `Glen View 3, Harare`, `Mkoba 12, Gweru` | Section not mapped; falls back to the suburb |
| `Joina City, Harare` | Mall found by name alone |
| `Mutoko`, `Gutu`, `Epworth` | Town found |
| `53 Fife Avenue, Harare` | Wrong match (a "53" on another street) |

What this means for a future location feature:

- Geocode with a fallback chain: the full address first, then without the number, then Suburb + Town, then Town. Tell the user which level matched.
- Check that the returned street or suburb matches what was typed before trusting a house-level hit (see the Fife Avenue case).
- Store the number exactly as typed, and strip a leading "Stand", "Stand No." or "No." only when building the query.
- When Street is empty, send Number + Suburb + Town. That matches how `addr:place` addresses are mapped.

## Sources

- UPU, Zimbabwe addressing sheet (03/2005): https://www.upu.int/UPU/media/upu/PostalEntitiesFiles/addressingUnit/zweEn.pdf
- OSM talk-africa, "Non traditional address data" (Kariba stand numbers): https://lists.openstreetmap.org/pipermail/talk-africa/2019-February/000301.html
- OSM wiki, Key:addr:*: https://wiki.openstreetmap.org/wiki/Key:addr:*
- OSM wiki, Key:addr:place: https://wiki.openstreetmap.org/wiki/Key:addr:place
- OSM wiki, Zimbabwe: https://wiki.openstreetmap.org/wiki/Zimbabwe
- Nominatim docs, Indexing: https://nominatim.org/release-docs/latest/develop/Indexing/
- Nominatim docs, Ranking: https://nominatim.org/release-docs/latest/customize/Ranking/
- Nominatim docs, Search API: https://nominatim.org/release-docs/latest/api/Search/
- OSMF Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/
- Zimpost home page (PostBike delivery form): https://www.zimpost.co.zw/
- Overpass API counts and tag samples for Zimbabwe, and Nominatim test queries, run 2026-12-04 (OSM data, ODbL).

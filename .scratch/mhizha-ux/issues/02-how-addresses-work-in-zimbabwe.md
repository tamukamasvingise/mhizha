# How addresses work in Zimbabwe

Label: wayfinder:research
Type: research
Status: resolved

## Question

How are real addresses written in Zimbabwe, in towns and in high-density and rural areas: house or stand numbers, streets, buildings and complexes, suburbs and townships, towns? Which of Number, Street, Suburb, Town or city, and Building or complex are enough for a free geocoder or map (such as OpenStreetMap Nominatim) to find the place later, and what happens with stand numbers or places with no street name? What do local businesses and delivery services ask for?

## Answer

Findings: `.scratch/mhizha-ux/research/how-addresses-work-in-zimbabwe.md` on branch `research/how-addresses-work-in-zimbabwe` (commit 822e974, never merged).

- Number, Street, Suburb and Town or city are enough. Building or complex is a useful optional extra. Zimbabwe's postal format has no postcode or province line.
- Stand numbers go in Number, which must be free text (values like `52A/B` and `171/9/10` exist). Store the number without a "Stand" prefix: geocoders match the bare number.
- Street must be optional: streetless places are Number + Suburb, township or growth point + Town. Suburbs keep their section number ("Warren Park 1").
- Map coverage is thin (about 45k house numbers), so a future location feature will usually land at street or suburb level. It should drop parts of the address until something matches, and let the user move the pin.

# A built-in list of suburbs

Label: wayfinder:research
Type: research
Status: resolved

## Question

Mhizha works offline, so filling in Town or city, Province and Country from the Suburb needs a list built into the app. Is there a free, openly licensed list of Zimbabwe's suburbs, townships and growth points with the town or city and province each belongs to (for example from OpenStreetMap, the national statistics office or a gazetteer)? How complete is it, how big would it be in the app, may a GPL-3.0 app ship it and what credit does it need, and how often do suburb names repeat across towns (such as "Newlands" or "Mabvazuva")?

## Answer

Findings: `.scratch/mhizha-ux/research/a-built-in-list-of-suburbs.md` on branch `research/a-built-in-list-of-suburbs` (commit bdb3e06, never merged).

- Usable but thin. OpenStreetMap (243 suburb points, 100 towns, 4 growth points) and GeoNames (291 suburb rows, mostly Harare and Bulawayo) give about 440 suburb names in about 30 towns; about 65 towns and nearly all growth points have none. No open list from the statistics office; OCHA boundaries stop at wards.
- So the list can only suggest: Suburb and Town or city stay editable. About 20 KB in the app; under 200 KB even if complete.
- Licence: OSM data ships as its own ODbL file beside the GPL-3.0 code, credited "© OpenStreetMap contributors" with a link to openstreetmap.org/copyright; GeoNames is CC BY 4.0, credited "GeoNames". Both fit an About or Data licences screen.
- About 2% of names sit in two towns (Hillside, Queensdale, Westgate: Harare and Bulawayo; Riverside, Orange Grove: Bulawayo and Chinhoyi).
- Example: Kamfinsa is in Harare, but OSM has it only as a shopping centre inside Greendale; Cambridge Close is in OSM, in Greendale.

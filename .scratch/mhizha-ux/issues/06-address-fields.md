# Address fields

Label: wayfinder:grilling
Type: grilling
Status: resolved
Blocked by: 02, 05

## Question

Which address fields does each form show (Business, Customer, Site), which are optional and behind the more-details link, and their labels and hints. How are Number, Street and Building or complex stored in today's columns (Business address_line1 and address_line2; Customer and Site address_lines), and what happens to Province and Country, which stop being asked? Is a data change needed?

## Answer

Settled with the owner, 2026-12-05. Facts from "How addresses work in Zimbabwe" and "A built-in list of suburbs".

**The fields, in this order, on every address:**

1. **Street address**: number and street in one field, or a stand ("Such as 8 Cambridge Close, or Stand 4521"). Free text.
2. **Building or complex** ("Such as Eastgate, or Unit 4").
3. **Suburb** ("Or township or growth point").
4. **Town or city**.

Province and Country are never asked. No label says "(optional)" (The more-details pattern).

**Which are required, per form:**

- **Customer:** the whole address sits behind "More details" as one group headed "Address", all optional; the summary shows "8 Cambridge Close, Kamfinsa".
- **Site:** Suburb and Town or city show open and are required; Street address and Building or complex sit behind "More details" with the contact person. A new Site starts filled with its Customer's address when there is one.
- **Business** (Set up your business on the card, Settings › Your business › Contact and address): Street address, Suburb and Town or city show open and are required to save; Building or complex sits behind "More details". The quick start asks no address, and a Document can still be issued before the Business has one; the card item is not ticked until the address is saved.

**Filling in from the Suburb:** typing a Suburb suggests matches, such as "Greendale, Harare", from a list built into the app (OpenStreetMap and GeoNames suburbs) and from every Suburb and Town pair the User typed before. Where a name sits in two towns, both are offered. Picking one fills Town or city (shown, changeable) and stores Province and Country unseen. A Suburb not in either list is typed by hand; Town or city then too, and Province stays empty. Works offline.

**Country:** every address stores Zimbabwe unless told otherwise; users in other countries are a later effort with their own list.

**Credit:** Settings gets an "About Mhizha" line: the version, the GPL-3.0 licence and the data credits "© OpenStreetMap contributors" (link to openstreetmap.org/copyright; the OSM data ships as its own ODbL file) and "GeoNames" (CC BY 4.0).

**Storage:** one upgrade step adds a `building` column to Customer and Site. Street address goes in the existing `address_lines` (Customer, Site) and `address_line1` (Business); the Business's `address_line2` holds Building or complex. `province` and `country` stay and are filled automatically. Contacts import maps street to Street address, city to Town or city, region to Province, country to Country.

**Printing and subtitles:** one line in postal order, leaving out empty parts: "Unit 4 Eastgate, 8 Cambridge Close, Kamfinsa, Harare". Province and Country never print, except a Country that differs from the Business's own.

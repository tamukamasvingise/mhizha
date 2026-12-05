# 07: Address and phone fields with Suburb suggestions

**What to build:** The new address fields with Suburb suggestions from the built-in list and past entries, the one-line address format, and the phone-list control with tags, on Customer, Site, Business and You, and on the PDFs and the Customer screen. See the [spec](../../mhizha-ux/spec.md), Addresses and Phones.

**Blocked by:** 01, 03

**Branch:** build/ux-07-address-and-phone

**Status:** ready-for-agent

- [ ] Street address, Building or complex, Suburb, Town or city; Province and Country never asked
- [ ] Required per form as in the spec's table; a new Site starts with its Customer's address
- [ ] Suburb suggestions offline: built-in list (OSM as its own ODbL file, GeoNames) plus past pairs; two-town names offer both; a pick fills Town and stores Province and Country
- [ ] One-line postal-order format on PDFs and subtitles
- [ ] Phone control: Tag chip, + Add another number, ✕; Customer, Business, You
- [ ] Customer screen: a row per number with its tag; Call dials the first
- [ ] PDFs print tags before numbers; "Cell:" goes
- [ ] Contacts import: numbers untagged, address parts mapped

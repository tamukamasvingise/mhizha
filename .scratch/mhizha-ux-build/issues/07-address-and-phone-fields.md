# 07: Address and phone fields with Suburb suggestions

**What to build:** The new address fields with Suburb suggestions from the built-in list and past entries, the one-line address format, and the phone-list control with tags, on Customer, Site, Business and You, and on the PDFs and the Customer screen. See the [spec](../../mhizha-ux/spec.md), Addresses and Phones.

**Blocked by:** 01, 03

**Branch:** build/ux-07-address-and-phone-fields

**Status:** in review

- [x] Street address, Building or complex, Suburb, Town or city; Province and Country never asked
- [x] Required per form as in the spec's table; a new Site starts with its Customer's address
- [x] Suburb suggestions offline: built-in list (OSM as its own ODbL file, GeoNames) plus past pairs; two-town names offer both; a pick fills Town and stores Province and Country
- [x] One-line postal-order format on PDFs and subtitles
- [x] Phone control: Tag chip, + Add another number, ✕; Customer, Business, You
- [x] Customer screen: a row per number with its tag; Call dials the first
- [x] PDFs print tags before numbers; "Cell:" goes
- [x] Contacts import: numbers untagged, address parts mapped

## Comments

- Built on build/ux-07-address-and-phone-fields, merged into build/v1 in PR #11.

# 03: More details

**What to build:** The shared More details component every form uses: the row, the sheet (or second page on forms that are already sheets) and the summary, with validation on Done. Applied first to the Customer form. See the [spec](../../mhizha-ux/spec.md), The more-details pattern.

**Blocked by:** 00

**Branch:** build/ux-03-more-details

**Status:** ready-for-agent

- [ ] Row above the main button; grey line naming what's inside while empty
- [ ] Sheet titled More details with Done; group headings only for groups
- [ ] Summary: one line per filled group, at most 3, then "and N more"
- [ ] Done, ✕ and back keep typing; nothing stored until the form's Save
- [ ] Done validates; an invalid field left on ✕ marks the row "! Check Email" and Save opens the sheet there
- [ ] Second-page mode for sheet forms; never a sheet on a sheet
- [ ] No label says "(optional)" anywhere
- [ ] Customer form: Name and Phone open, the rest behind More details (phone control stays as today until 07)
- [ ] "Fewer details" only if it is little work; say which in the pull request

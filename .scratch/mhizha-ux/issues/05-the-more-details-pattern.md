# The more details pattern

Label: wayfinder:prototype
Type: prototype
Status: resolved
Blocked by: 01

## Question

What does the one shared way to reveal optional fields look like and behave on every form: a link or a button, its words, where it sits, whether it opens the fields in place or a sheet, whether it stays open once a field is filled, and how a filled optional field shows when the form is opened again. Prototype it on the Customer form at 720p, light and dark.

## Answer

Settled with the owner, 2026-12-05. Prototype: `prototypes/more-details/more-details-prototype.html` on the throwaway branch `prototype/more-details` (variants A open in place, B add one at a time, C sheet with a summary). The owner chose **C**.

**The pattern, on every form:**

1. **The row.** Under the required fields, just above the form's main button (Save, Next): one row like a list item, "More details" with a chevron. While nothing optional is filled, a grey line under it names what is inside ("Email, address, tax number, first Site, note"). No label anywhere says "(optional)": everything behind the row is optional, and everything outside it is required.
2. **The sheet.** Tapping the row opens a sheet titled "More details" holding every optional field, with **Done** at the bottom. A small grey heading appears only where fields form a group, such as Address.
3. **The summary.** Once anything is filled, the row shows one line per filled group, in field order, in ordinary text colour: the email; the address as "12 Mbuya Nehanda Street, Avondale"; "Tax BP 123…"; the note. At most 3 lines, then "and 2 more". Tapping the row opens the sheet to see or change them.
4. **Fewer details.** A small "Fewer details" link folds the summary down to the one "More details" row, with "3 added" in grey; tapping the row opens the sheet as before. Built only if it is little work (owner); the summary shows again each time the form opens.
5. **Opening a form again.** A saved record shows its summary; the sheet stays closed until tapped.
6. **Closing and mistakes.** Done, ✕ and the phone's back button all keep what was typed; nothing is stored until the form's own Save. Done checks the sheet's fields (an email that is not an email) and stays open with the error marked. Closed with ✕ while a field is still wrong, the row shows "! Check Email" in `bad`, and Save opens the sheet at that field.
7. **Forms that are already sheets** (Invoice line, Opening balance, New Job): "More details" turns the same sheet into a second page, titled "More details" with a back arrow; Done returns to the first page. Never a sheet on a sheet. Settings pages and full screens open the sheet as on the Customer form.

Which fields sit behind the row on each form is for "Address fields", "Phone numbers and tags" and "Essential fields per form".

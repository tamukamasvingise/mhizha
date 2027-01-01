import { describe, expect, it } from "vitest";
import {
  addedLine,
  emptyLine,
  rowProblem,
  summaryLines,
  type DetailGroup,
} from "./detailsSummary";

const group = (
  name: string,
  summary = "",
  fields = [{ key: name, label: name }],
): DetailGroup => ({ name, summary, fields });

describe("More details", () => {
  it("names what is inside while nothing is filled", () => {
    expect(
      emptyLine([
        group("email"),
        group("address"),
        group("tax number"),
        group("first Site"),
        group("note"),
      ]),
    ).toBe("Email, address, tax number, first Site, note");
  });

  it("shows one line per filled group, in field order", () => {
    const lines = summaryLines([
      group("email", "tendai@example.com"),
      group("address", ""),
      group("tax number", "Tax BP 1234"),
    ]);
    expect(lines).toEqual(["tendai@example.com", "Tax BP 1234"]);
  });

  it("shows at most 3 lines, then says how many more", () => {
    const lines = summaryLines(
      ["a", "b", "c", "d", "e"].map((x) => group(x, `filled ${x}`)),
    );
    expect(lines).toEqual(["filled a", "filled b", "filled c", "and 2 more"]);
  });

  it("shows no summary when nothing is filled", () => {
    expect(summaryLines([group("email"), group("note", "  ")])).toEqual([]);
  });

  it("says how many groups are filled when folded", () => {
    expect(
      addedLine([
        group("a", "x"),
        group("b"),
        group("c", "y"),
        group("d", "z"),
      ]),
    ).toBe("3 added");
    expect(addedLine([group("a", "x")])).toBe("1 added");
  });

  it("marks the row with the first wrong field in the sheet, by its label", () => {
    const groups = [
      group("WhatsApp", "", [{ key: "whatsapp", label: "WhatsApp number" }]),
      group("email", "tendai@", [{ key: "email", label: "Email" }]),
    ];
    expect(rowProblem(groups, { email: "Enter an email address." })).toEqual({
      key: "email",
      text: "Check Email",
    });
    expect(rowProblem(groups, { email: "x", whatsapp: "y" })).toEqual({
      key: "whatsapp",
      text: "Check WhatsApp number",
    });
  });

  it("leaves the row unmarked for problems outside the sheet", () => {
    expect(
      rowProblem([group("email")], { name: "Enter the Customer's name." }),
    ).toBeNull();
  });
});

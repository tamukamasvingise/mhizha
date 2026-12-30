"""Judges the four tab names in a UI tree: tab_names.py <xml> <density> <width> <height>.

Exits 0 when each name is there, inside the width x height screen and one line
high; otherwise prints what is wrong and exits 1. Standard library only, as
pixel.py. A name cut short with "..." keeps its full text in the tree, so that
is left to the screenshot.
"""
import re
import sys
import xml.etree.ElementTree as ET

NAMES = ["Home", "Customers", "Documents", "Money"]
# A line of a tab name: 20 dp, growing up to 1.3 times (`tabName` in src/ui/parts.tsx).
LINE_DP = 20 * 1.3


def problem(root, name, density, width, height):
    """What is wrong with one tab name, or None."""
    texts = [
        text
        for tab in root.iter("node") if tab.get("content-desc") == name
        for text in tab.iter("node") if text.get("text") == name
    ]
    if not texts:
        return f"{name} is not there"
    left, top, right, bottom = map(int, re.findall(r"-?\d+", texts[0].get("bounds", "")))
    if left < 0 or top < 0 or right > width or bottom > height or left >= right or top >= bottom:
        return f"{name} is not inside the screen"
    # Half a line to spare for rounding; two lines are well over it.
    if bottom - top > 1.5 * LINE_DP * density / 160:
        return f"{name} is {bottom - top} px high, more than one line"
    return None


if __name__ == "__main__":
    try:
        tree = ET.parse(sys.argv[1]).getroot()
    except ET.ParseError:
        print("the screen could not be read")
        sys.exit(1)
    found = [p for p in (problem(tree, n, *map(int, sys.argv[2:5])) for n in NAMES) if p]
    print("; ".join(found))
    sys.exit(1 if found else 0)

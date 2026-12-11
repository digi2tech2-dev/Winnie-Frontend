import { describe, expect, it } from "vitest";
import { getCategorySearchResults } from "./catalogSearch";

const categories = [
  { id: "games", name: "Games", parentId: null, isActive: true },
  { id: "pubg", name: "PUBG Mobile", nameAr: "ببجي شدات", parentId: "games", isActive: true },
  { id: "ff", name: "FREE FIRE", nameAr: "", parentId: "games", isActive: true },
];

describe("category search by Arabic search names", () => {
  it("finds a subcategory by any word of its Arabic search names", () => {
    expect(getCategorySearchResults(categories, "ببجي").map((c) => c.id)).toEqual(["pubg"]);
    expect(getCategorySearchResults(categories, "شدات").map((c) => c.id)).toEqual(["pubg"]);
  });

  it("still finds categories by their English name", () => {
    expect(getCategorySearchResults(categories, "free").map((c) => c.id)).toEqual(["ff"]);
  });
});

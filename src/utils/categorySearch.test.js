import { beforeEach, describe, expect, it, vi } from "vitest";

const apiRequest = vi.fn();
vi.mock("../api/client", () => ({ apiRequest: (...args) => apiRequest(...args) }));

import { getAllPublicCatalog } from "../api/catalog";
import { filterCategoriesBySearch, matchesSearchText } from "./catalogSearch";

const page = (pageNumber, pages, ids) => ({
  data: {
    categories: [{ _id: "cat-1", name: "PUBG", parentCategory: "games" }],
    products: ids.map((id) => ({ _id: id, name: `Product ${id}`, category: "cat-1", isActive: true })),
  },
  pagination: { page: pageNumber, limit: 100, total: ids.length * pages, pages },
});

describe("getAllPublicCatalog", () => {
  beforeEach(() => apiRequest.mockReset());

  it("loads every page so categories beyond the first 100 products are not empty", async () => {
    apiRequest.mockImplementation((_endpoint, options = {}) => {
      const pageNumber = options.query?.page;
      return Promise.resolve(pageNumber === 1 ? page(1, 3, ["a"]) : pageNumber === 2 ? page(2, 3, ["b"]) : page(3, 3, ["c"]));
    });

    const result = await getAllPublicCatalog();

    expect(apiRequest).toHaveBeenCalledTimes(3);
    expect(result.products.map((product) => product.name)).toEqual(["Product a", "Product b", "Product c"]);
    expect(result.categories).toHaveLength(1);
  });

  it("makes a single request when everything fits on one page", async () => {
    apiRequest.mockResolvedValue(page(1, 1, ["a"]));
    await getAllPublicCatalog();
    expect(apiRequest).toHaveBeenCalledTimes(1);
  });
});

describe("category page search", () => {
  const subcategories = [
    { id: "pubg", name: "PUBG Mobile", nameAr: "ببجي شدات" },
    { id: "ff", name: "FREE FIRE", nameAr: "فري فاير" },
    { id: "cod", name: "CALL OF DUTY MOBILE" },
  ];

  it("keeps all subcategories when the search box is empty", () => {
    expect(filterCategoriesBySearch(subcategories, "  ")).toHaveLength(3);
  });

  it("filters subcategories by English name or Arabic search names", () => {
    expect(filterCategoriesBySearch(subcategories, "pubg").map((c) => c.id)).toEqual(["pubg"]);
    expect(filterCategoriesBySearch(subcategories, "ببجى").map((c) => c.id)).toEqual(["pubg"]);
    expect(filterCategoriesBySearch(subcategories, "call duty").map((c) => c.id)).toEqual(["cod"]);
  });

  it("matches product text word by word, ignoring case", () => {
    expect(matchesSearchText("PUBG Mobile (Auto) - 60 UC", "60 uc")).toBe(true);
    expect(matchesSearchText("PUBG Mobile (Auto) - 60 UC", "660 uc")).toBe(false);
  });
});

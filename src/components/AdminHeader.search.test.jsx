import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./FavoriteButton", () => ({ default: () => null }));
vi.mock("../context/ThemeContext", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }));

import AdminHeader from "./AdminHeader";

describe("AdminHeader search", () => {
  afterEach(() => cleanup());

  it("loads categories when opened and searches products on the server", async () => {
    const onSearchOpen = vi.fn();
    const onSearch = vi.fn().mockResolvedValue({
      products: [{
        id: "p1",
        name: "PUBG Mobile - 60 UC",
        categoryId: "games",
        isActive: true,
        visibleInStore: true,
        isPurchasable: true,
      }],
      pagination: { page: 1, pages: 1, total: 1 },
    });

    render(
      <MemoryRouter>
        <AdminHeader onSearch={onSearch} onSearchOpen={onSearchOpen} searchCategories={[]} />
      </MemoryRouter>,
    );

    act(() => {
      window.dispatchEvent(new Event("winnie-open-search"));
    });
    expect(onSearchOpen).toHaveBeenCalled();

    await userEvent.setup().type(await screen.findByRole("searchbox"), "pubg");
    expect(await screen.findByText("PUBG Mobile - 60 UC")).toBeInTheDocument();
    expect(onSearch).toHaveBeenCalledWith("pubg", expect.objectContaining({ page: 1 }));
  });
});

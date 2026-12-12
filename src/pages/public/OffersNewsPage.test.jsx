import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiRequest = vi.fn();
vi.mock("../../api/client", () => ({ apiRequest: (...args) => apiRequest(...args) }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ i18n: { language: "ar" }, t: (key) => key }) }));

import OffersNewsPage from "./OffersNewsPage";
import { isSiteLink } from "../../api/announcements";

const items = [
  { id: "1", type: "offer", title: "خصم على شدات ببجي", body: "لفترة محدودة", link: "/categories/pubg", linkLabel: "اشحن الآن", isPinned: true, publishedAt: "2026-12-10T10:00:00Z", expiresAt: "2026-12-20T10:00:00Z" },
  { id: "2", type: "news", title: "طريقة دفع جديدة", body: "", link: "", publishedAt: "2026-12-09T10:00:00Z" },
];

describe("OffersNewsPage", () => {
  beforeEach(() => {
    apiRequest.mockReset();
    apiRequest.mockResolvedValue({ data: { items } });
  });
  afterEach(() => cleanup());

  it("lists offers and news from the public endpoint and filters by type", async () => {
    render(<MemoryRouter><OffersNewsPage /></MemoryRouter>);

    expect(await screen.findByText("خصم على شدات ببجي")).toBeInTheDocument();
    expect(screen.getByText("طريقة دفع جديدة")).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith("/public/announcements", expect.anything());

    const offerCard = screen.getByText("خصم على شدات ببجي").closest("article");
    expect(within(offerCard).getByRole("link", { name: /اشحن الآن/ })).toHaveAttribute("href", "/categories/pubg");
    expect(within(offerCard).getByText("مثبّت")).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("tab", { name: "الأخبار" }));
    expect(screen.queryByText("خصم على شدات ببجي")).not.toBeInTheDocument();
    expect(screen.getByText("طريقة دفع جديدة")).toBeInTheDocument();
  });

  it("keeps category links inside the customer area", async () => {
    render(<MemoryRouter><OffersNewsPage basePath="/customer" /></MemoryRouter>);
    expect(await screen.findByRole("link", { name: /اشحن الآن/ })).toHaveAttribute("href", "/customer/categories/pubg");
  });

  it("shows an empty state when nothing is published", async () => {
    apiRequest.mockResolvedValue({ data: { items: [] } });
    render(<MemoryRouter><OffersNewsPage /></MemoryRouter>);
    expect(await screen.findByText("لا توجد عروض أو أخبار حاليًا")).toBeInTheDocument();
  });

  it("never renders off-site links", async () => {
    apiRequest.mockResolvedValue({ data: { items: [{ ...items[0], link: "https://evil.example" }] } });
    render(<MemoryRouter><OffersNewsPage /></MemoryRouter>);
    await screen.findByText("خصم على شدات ببجي");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("isSiteLink", () => {
  it("accepts only on-site paths", () => {
    expect(isSiteLink("/categories/pubg")).toBe(true);
    expect(isSiteLink("https://evil.example")).toBe(false);
    expect(isSiteLink("//evil.example")).toBe(false);
    expect(isSiteLink("javascript:alert(1)")).toBe(false);
    expect(isSiteLink("")).toBe(false);
  });
});

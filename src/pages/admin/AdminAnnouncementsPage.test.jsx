import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiRequest = vi.fn();
const showToast = vi.fn();
vi.mock("../../api/client", () => ({ apiRequest: (...args) => apiRequest(...args) }));
vi.mock("../../context/AuthContext", () => ({ useAuth: () => ({ token: "admin-token" }) }));
vi.mock("../../components/ToastProvider", () => ({ useToast: () => ({ showToast }) }));

import AdminAnnouncementsPage from "./AdminAnnouncementsPage";

describe("AdminAnnouncementsPage", () => {
  let stored;

  beforeEach(() => {
    stored = [{ id: "a1", type: "news", title: "خبر قديم", isPublished: false, createdAt: "2026-12-01T00:00:00Z" }];
    apiRequest.mockReset();
    showToast.mockReset();
    apiRequest.mockImplementation(async (endpoint, options = {}) => {
      if (endpoint === "/admin/announcements" && !options.method) return { data: { items: stored } };
      if (endpoint === "/admin/announcements" && options.method === "POST") {
        const created = { ...options.body, id: "new" };
        stored = [created, ...stored];
        return { data: { announcement: created } };
      }
      if (endpoint.startsWith("/admin/announcements/") && options.method === "PATCH") {
        stored = stored.map((item) => (item.id === "a1" ? { ...item, ...options.body } : item));
        return { data: { announcement: stored[0] } };
      }
      throw new Error(`unexpected ${options.method || "GET"} ${endpoint}`);
    });
  });
  afterEach(() => cleanup());

  it("creates an offer through the form", async () => {
    const user = userEvent.setup();
    render(<AdminAnnouncementsPage />);
    expect(await screen.findByText("خبر قديم")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /إضافة عرض أو خبر/ }));
    await user.type(screen.getByPlaceholderText("مثال: خصم 10% على شدات ببجي"), "خصم الويكند");
    await user.type(screen.getByPlaceholderText("/categories/pubg"), "/categories/pubg");
    await user.click(screen.getByRole("button", { name: "حفظ" }));

    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
      "/admin/announcements",
      expect.objectContaining({
        method: "POST",
        token: "admin-token",
        body: expect.objectContaining({ type: "offer", title: "خصم الويكند", link: "/categories/pubg", isPublished: true }),
      }),
    ));
    expect(await screen.findByText("خصم الويكند")).toBeInTheDocument();
  });

  it("refuses off-site links before calling the server", async () => {
    const user = userEvent.setup();
    render(<AdminAnnouncementsPage />);
    await screen.findByText("خبر قديم");

    await user.click(screen.getByRole("button", { name: /إضافة عرض أو خبر/ }));
    await user.type(screen.getByPlaceholderText("مثال: خصم 10% على شدات ببجي"), "x");
    await user.type(screen.getByPlaceholderText("/categories/pubg"), "https://evil.example");
    await user.click(screen.getByRole("button", { name: "حفظ" }));

    expect(await screen.findByText(/الرابط لازم يكون صفحة من الموقع/)).toBeInTheDocument();
    expect(apiRequest).not.toHaveBeenCalledWith("/admin/announcements", expect.objectContaining({ method: "POST" }));
  });

  it("publishes a hidden item with one click", async () => {
    const user = userEvent.setup();
    render(<AdminAnnouncementsPage />);
    await screen.findByText("خبر قديم");

    await user.click(screen.getByRole("button", { name: "نشر" }));

    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
      "/admin/announcements/a1",
      expect.objectContaining({ method: "PATCH", body: { isPublished: true } }),
    ));
    expect(await screen.findByRole("button", { name: "إخفاء" })).toBeInTheDocument();
  });
});

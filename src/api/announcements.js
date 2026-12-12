import { apiRequest } from "./client";

// WEB-015 — Latest offers & news.

export const ANNOUNCEMENT_TYPES = ["offer", "news"];

export function normalizeAnnouncement(item = {}) {
  return {
    id: String(item.id || item._id || ""),
    type: ANNOUNCEMENT_TYPES.includes(item.type) ? item.type : "news",
    title: String(item.title || ""),
    titleEn: String(item.titleEn || ""),
    body: String(item.body || ""),
    bodyEn: String(item.bodyEn || ""),
    image: String(item.image || ""),
    link: String(item.link || ""),
    linkLabel: String(item.linkLabel || ""),
    isPinned: item.isPinned === true,
    isPublished: item.isPublished === true,
    publishedAt: item.publishedAt || "",
    expiresAt: item.expiresAt || "",
    createdAt: item.createdAt || "",
  };
}

/** Text for the current language, falling back to Arabic. */
export function localizedAnnouncement(item, isArabic) {
  return {
    title: (!isArabic && item.titleEn) || item.title,
    body: (!isArabic && item.bodyEn) || item.body,
  };
}

/** Only on-site paths ("/..."), never full URLs or other schemes. */
export function isSiteLink(value) {
  return typeof value === "string" && /^\/(?!\/)/.test(value) && !/[\s<>"']/.test(value);
}

export async function getPublicAnnouncements({ type, limit, signal } = {}) {
  const response = await apiRequest("/public/announcements", {
    cacheTtl: 60_000,
    signal,
    query: { ...(type ? { type } : {}), ...(limit ? { limit } : {}) },
  });
  const items = response.data?.items || [];
  return items.map(normalizeAnnouncement);
}

export async function getAdminAnnouncements(token) {
  const response = await apiRequest("/admin/announcements", { token });
  return (response.data?.items || []).map(normalizeAnnouncement);
}

export async function uploadAnnouncementImage(token, file) {
  const formData = new FormData();
  formData.append("image", file);
  const response = await apiRequest("/upload/announcements", { body: formData, token });
  return response.data?.path || "";
}

function toPayload(values) {
  return {
    type: values.type,
    title: values.title.trim(),
    titleEn: values.titleEn.trim(),
    body: values.body.trim(),
    bodyEn: values.bodyEn.trim(),
    image: values.image || "",
    link: values.link.trim(),
    linkLabel: values.linkLabel.trim(),
    isPublished: values.isPublished === true,
    isPinned: values.isPinned === true,
    expiresAt: values.expiresAt ? new Date(values.expiresAt).toISOString() : null,
  };
}

export async function createAdminAnnouncement(token, values) {
  const response = await apiRequest("/admin/announcements", { method: "POST", body: toPayload(values), token });
  return normalizeAnnouncement(response.data?.announcement);
}

export async function updateAdminAnnouncement(token, id, values) {
  const body = typeof values.title === "string" ? toPayload(values) : values;
  const response = await apiRequest(`/admin/announcements/${id}`, { method: "PATCH", body, token });
  return normalizeAnnouncement(response.data?.announcement);
}

export async function deleteAdminAnnouncement(token, id) {
  await apiRequest(`/admin/announcements/${id}`, { method: "DELETE", token });
}

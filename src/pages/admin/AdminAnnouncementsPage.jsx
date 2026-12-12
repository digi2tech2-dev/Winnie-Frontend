import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgePercent,
  Eye,
  EyeOff,
  ImagePlus,
  Megaphone,
  Newspaper,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import {
  createAdminAnnouncement,
  deleteAdminAnnouncement,
  getAdminAnnouncements,
  isSiteLink,
  updateAdminAnnouncement,
  uploadAnnouncementImage,
} from "../../api/announcements";
import EmptyState from "../../components/EmptyState";
import { SkeletonBlock } from "../../components/Skeletons";
import { useToast } from "../../components/ToastProvider";
import { useAuth } from "../../context/AuthContext";

// WEB-015 — the admin publishes offers and news here without a developer.

const typeMeta = {
  offer: { label: "عرض", icon: BadgePercent, className: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  news: { label: "خبر", icon: Newspaper, className: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
};

const filters = [
  { key: "all", label: "الكل" },
  { key: "offer", label: "العروض" },
  { key: "news", label: "الأخبار" },
];

const emptyForm = {
  type: "offer",
  title: "",
  titleEn: "",
  body: "",
  bodyEn: "",
  image: "",
  link: "",
  linkLabel: "",
  isPublished: true,
  isPinned: false,
  expiresAt: "",
};

const inputClassName = "mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-500/15 dark:border-white/10 dark:bg-[#0B1220] dark:text-white";
const labelClassName = "text-[11px] font-black text-slate-600 dark:text-slate-300";

function getErrorMessage(error, fallback) {
  return error?.userMessage || error?.message || fallback;
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" });
}

/** "2026-12-20T18:00" for <input type="datetime-local"> in local time. */
function toLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function isExpired(item) {
  return Boolean(item.expiresAt) && new Date(item.expiresAt) <= new Date();
}

function statusOf(item) {
  if (!item.isPublished) return { label: "مخفي", className: "bg-slate-500/10 text-slate-600 dark:text-slate-300" };
  if (isExpired(item)) return { label: "انتهى", className: "bg-rose-500/10 text-rose-700 dark:text-rose-300" };
  return { label: "منشور", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" };
}

export default function AdminAnnouncementsPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [busyKey, setBusyKey] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      setItems(await getAdminAnnouncements(token));
    } catch (requestError) {
      setError(getErrorMessage(requestError, "تعذر تحميل العروض والأخبار."));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleItems = useMemo(
    () => (filter === "all" ? items : items.filter((item) => item.type === filter)),
    [filter, items],
  );

  const counts = useMemo(() => ({
    total: items.length,
    offers: items.filter((item) => item.type === "offer").length,
    news: items.filter((item) => item.type === "news").length,
    live: items.filter((item) => item.isPublished && !isExpired(item)).length,
  }), [items]);

  const runAction = async (key, action, successTitle) => {
    setBusyKey(key);
    try {
      await action();
      showToast({ type: "success", title: successTitle });
      await load();
    } catch (requestError) {
      showToast({ type: "error", title: "فشل الإجراء", message: getErrorMessage(requestError, "حاول مرة أخرى.") });
    } finally {
      setBusyKey("");
    }
  };

  const togglePublished = (item) => runAction(
    `publish:${item.id}`,
    () => updateAdminAnnouncement(token, item.id, { isPublished: !item.isPublished }),
    item.isPublished ? "تم إخفاء المنشور" : "تم نشر المنشور",
  );

  const togglePinned = (item) => runAction(
    `pin:${item.id}`,
    () => updateAdminAnnouncement(token, item.id, { isPinned: !item.isPinned }),
    item.isPinned ? "تم إلغاء التثبيت" : "تم التثبيت في أول الصفحة",
  );

  const remove = (item) => {
    if (!window.confirm(`حذف "${item.title}" نهائيًا؟`)) return;
    void runAction(`delete:${item.id}`, () => deleteAdminAnnouncement(token, item.id), "تم الحذف");
  };

  const save = async (values, imageFile) => {
    const image = imageFile ? await uploadAnnouncementImage(token, imageFile) : values.image;
    const payload = { ...values, image };
    if (editing?.id) await updateAdminAnnouncement(token, editing.id, payload);
    else await createAdminAnnouncement(token, payload);
    showToast({ type: "success", title: editing?.id ? "تم حفظ التعديلات" : "تمت الإضافة" });
    setEditing(null);
    await load();
  };

  return (
    <div dir="rtl" className="admin-announcements-page space-y-4">
      <header className="flex flex-col gap-3 rounded-[23px] border border-slate-200 bg-white p-4 shadow-[0_10px_26px_rgba(15,23,42,0.04)] dark:border-white/10 dark:bg-[#111827] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-600 text-white shadow-[0_10px_24px_rgba(124,58,237,0.25)]">
            <Megaphone className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-black text-slate-900 dark:text-white">آخر العروض والأخبار</h1>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">اللي تنشره هنا يظهر للزوار في صفحة العروض والأخبار.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-slate-100 px-4 text-xs font-black text-slate-700 transition hover:bg-slate-200 disabled:opacity-60 dark:bg-white/10 dark:text-slate-200">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            تحديث
          </button>
          <button type="button" onClick={() => setEditing({ ...emptyForm })} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-600 px-4 text-xs font-black text-white shadow-[0_10px_24px_rgba(124,58,237,0.20)] transition hover:bg-violet-700">
            <Plus className="h-4 w-4" />
            إضافة عرض أو خبر
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        <Stat label="الإجمالي" value={counts.total} />
        <Stat label="ظاهر للزوار الآن" value={counts.live} />
        <Stat label="العروض" value={counts.offers} />
        <Stat label="الأخبار" value={counts.news} />
      </div>

      <section className="flex flex-wrap gap-2 rounded-[23px] border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#111827]">
        {filters.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={`h-10 rounded-2xl px-4 text-xs font-black transition ${
              filter === item.key
                ? "bg-violet-600 text-white"
                : "bg-slate-50 text-slate-600 hover:bg-violet-50 hover:text-violet-700 dark:bg-[#0B1220] dark:text-slate-300"
            }`}
          >
            {item.label}
          </button>
        ))}
      </section>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-[20px] border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200">
          <p>{error}</p>
          <button type="button" onClick={load} className="h-10 rounded-2xl bg-rose-600 px-4 text-xs font-black text-white">إعادة المحاولة</button>
        </div>
      )}

      {loading && !items.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((key) => <SkeletonBlock key={key} className="h-40 rounded-[23px]" />)}
        </div>
      ) : visibleItems.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {visibleItems.map((item) => (
            <AnnouncementRow
              key={item.id}
              item={item}
              busyKey={busyKey}
              onEdit={() => setEditing({ ...item, expiresAt: toLocalInput(item.expiresAt) })}
              onTogglePublished={() => togglePublished(item)}
              onTogglePinned={() => togglePinned(item)}
              onDelete={() => remove(item)}
            />
          ))}
        </div>
      ) : !error ? (
        <EmptyState
          title="لسه مفيش عروض أو أخبار"
          description="اضغط على «إضافة عرض أو خبر» علشان تنشر أول واحد."
        />
      ) : null}

      {editing && <AnnouncementForm initial={editing} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-[20px] border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#111827]">
      <p className="text-[11px] font-black text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}

function AnnouncementRow({ item, busyKey, onEdit, onTogglePublished, onTogglePinned, onDelete }) {
  const meta = typeMeta[item.type] || typeMeta.news;
  const status = statusOf(item);
  const TypeIcon = meta.icon;
  const busy = Boolean(busyKey);

  return (
    <article className="flex gap-3 rounded-[23px] border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#111827]">
      <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-slate-100 dark:bg-[#0B1220]">
        {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" loading="lazy" /> : <TypeIcon className="h-8 w-8 text-slate-400" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${meta.className}`}>
            <TypeIcon className="h-3 w-3" />
            {meta.label}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${status.className}`}>{status.label}</span>
          {item.isPinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2 py-0.5 text-[10px] font-black text-violet-700 dark:text-violet-300">
              <Pin className="h-3 w-3" />
              مثبّت
            </span>
          )}
        </div>
        <h2 className="mt-1.5 line-clamp-1 text-sm font-black text-slate-900 dark:text-white">{item.title}</h2>
        <p className="mt-0.5 line-clamp-2 text-xs font-bold leading-5 text-slate-500 dark:text-slate-400">{item.body || "بدون وصف"}</p>
        <p className="mt-1 text-[10px] font-bold text-slate-400">
          {item.publishedAt ? `نُشر: ${formatDate(item.publishedAt)}` : "لم يُنشر بعد"}
          {item.expiresAt ? ` · ينتهي: ${formatDate(item.expiresAt)}` : ""}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <RowButton onClick={onEdit} disabled={busy} icon={Pencil}>تعديل</RowButton>
          <RowButton onClick={onTogglePublished} disabled={busy} busy={busyKey === `publish:${item.id}`} icon={item.isPublished ? EyeOff : Eye}>
            {item.isPublished ? "إخفاء" : "نشر"}
          </RowButton>
          <RowButton onClick={onTogglePinned} disabled={busy} busy={busyKey === `pin:${item.id}`} icon={Pin}>
            {item.isPinned ? "إلغاء التثبيت" : "تثبيت"}
          </RowButton>
          <RowButton onClick={onDelete} disabled={busy} busy={busyKey === `delete:${item.id}`} icon={Trash2} danger>حذف</RowButton>
        </div>
      </div>
    </article>
  );
}

function RowButton({ busy, children, danger, disabled, icon: Icon, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-black transition disabled:opacity-45 ${
        danger
          ? "bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300"
          : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200"
      }`}
    >
      {busy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}

function AnnouncementForm({ initial, onClose, onSave }) {
  const [form, setForm] = useState({ ...emptyForm, ...initial });
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(initial.image || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const pickImage = (file) => {
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("اكتب العنوان أولًا.");
      return;
    }
    if (form.link.trim() && !isSiteLink(form.link.trim())) {
      setError("الرابط لازم يكون صفحة من الموقع ويبدأ بـ / مثل: /categories/pubg");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave(form, imageFile);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "تعذر الحفظ. حاول مرة أخرى."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/50 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={initial.id ? "تعديل" : "إضافة عرض أو خبر"}>
      <div dir="rtl" className="w-full max-w-xl overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#111827]">
        <header className="flex items-center justify-between border-b border-slate-100 p-4 dark:border-white/10">
          <h2 className="text-base font-black text-slate-900 dark:text-white">{initial.id ? "تعديل" : "إضافة عرض أو خبر"}</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:bg-white/[0.06] dark:text-slate-300">
            <X className="h-4 w-4" />
          </button>
        </header>

        <form onSubmit={submit} className="max-h-[78dvh] space-y-3 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(typeMeta).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => update("type", key)}
                className={`flex h-11 items-center justify-center gap-2 rounded-2xl text-sm font-black transition ${
                  form.type === key ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
                }`}
              >
                <meta.icon className="h-4 w-4" />
                {meta.label}
              </button>
            ))}
          </div>

          <label className="block">
            <span className={labelClassName}>العنوان (عربي)</span>
            <input value={form.title} onChange={(event) => update("title", event.target.value)} maxLength={160} className={inputClassName} placeholder="مثال: خصم 10% على شدات ببجي" autoFocus />
          </label>
          <label className="block">
            <span className={labelClassName}>التفاصيل (عربي، اختياري)</span>
            <textarea value={form.body} onChange={(event) => update("body", event.target.value)} maxLength={4000} rows={4} className={`${inputClassName} h-auto py-2 leading-6`} />
          </label>

          <details className="rounded-2xl bg-slate-50 p-3 dark:bg-[#0B1220]">
            <summary className="cursor-pointer text-xs font-black text-slate-600 dark:text-slate-300">النسخة الإنجليزية (اختياري)</summary>
            <label className="mt-2 block">
              <span className={labelClassName}>English title</span>
              <input dir="ltr" value={form.titleEn} onChange={(event) => update("titleEn", event.target.value)} maxLength={160} className={inputClassName} />
            </label>
            <label className="mt-2 block">
              <span className={labelClassName}>English details</span>
              <textarea dir="ltr" value={form.bodyEn} onChange={(event) => update("bodyEn", event.target.value)} maxLength={4000} rows={3} className={`${inputClassName} h-auto py-2 leading-6`} />
            </label>
          </details>

          <div className="grid grid-cols-[96px_1fr] gap-3">
            <span className="grid h-24 place-items-center overflow-hidden rounded-2xl border border-dashed border-violet-200 bg-violet-50/60 dark:border-violet-400/20 dark:bg-violet-500/[0.06]">
              {preview ? <img src={preview} alt="معاينة الصورة" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6 text-violet-400" />}
            </span>
            <div className="flex flex-col gap-2">
              <label className="flex flex-1 cursor-pointer flex-col justify-center rounded-2xl border border-slate-200 bg-slate-50 px-3 transition hover:border-violet-300 dark:border-white/10 dark:bg-[#0B1220]">
                <span className="text-[11px] font-black text-slate-700 dark:text-slate-200">صورة (اختياري)</span>
                <span className="mt-1 text-[9px] font-bold text-slate-400">بتتصغّر تلقائيًا بعد الرفع</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => pickImage(event.target.files?.[0])} className="sr-only" />
              </label>
              {preview && (
                <button type="button" onClick={() => { setPreview(""); setImageFile(null); update("image", ""); }} className="h-8 rounded-xl bg-rose-500/10 text-[11px] font-black text-rose-700 dark:text-rose-300">
                  إزالة الصورة
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className={labelClassName}>رابط داخل الموقع (اختياري)</span>
              <input dir="ltr" value={form.link} onChange={(event) => update("link", event.target.value)} maxLength={500} className={inputClassName} placeholder="/categories/pubg" />
            </label>
            <label className="block">
              <span className={labelClassName}>نص زر الرابط</span>
              <input value={form.linkLabel} onChange={(event) => update("linkLabel", event.target.value)} maxLength={60} className={inputClassName} placeholder="اشحن الآن" />
            </label>
          </div>

          <label className="block">
            <span className={labelClassName}>ينتهي في (اختياري — يختفي تلقائيًا بعده)</span>
            <input type="datetime-local" value={form.expiresAt} onChange={(event) => update("expiresAt", event.target.value)} className={inputClassName} />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <Toggle checked={form.isPublished} onChange={(value) => update("isPublished", value)} label="ظاهر للزوار" />
            <Toggle checked={form.isPinned} onChange={(value) => update("isPinned", value)} label="تثبيت في الأول" />
          </div>

          {error && <p className="rounded-xl bg-rose-50 p-2.5 text-xs font-black text-rose-700 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={saving} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-600 text-sm font-black text-white transition hover:bg-violet-700 disabled:opacity-60">
              {saving && <RefreshCw className="h-4 w-4 animate-spin" />}
              حفظ
            </button>
            <button type="button" onClick={onClose} className="h-11 rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-700 dark:bg-white/10 dark:text-slate-200">إلغاء</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Toggle({ checked, label, onChange }) {
  return (
    <label className="flex h-11 cursor-pointer items-center justify-between rounded-2xl bg-slate-50 px-3 text-xs font-black text-slate-700 dark:bg-[#0B1220] dark:text-slate-200">
      {label}
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 accent-violet-600" />
    </label>
  );
}

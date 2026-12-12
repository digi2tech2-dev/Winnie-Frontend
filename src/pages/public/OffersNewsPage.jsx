import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, BadgePercent, CalendarClock, Megaphone, Newspaper, Pin } from "lucide-react";
import { getPublicAnnouncements, isSiteLink, localizedAnnouncement } from "../../api/announcements";
import EmptyState from "../../components/EmptyState";
import { SkeletonBlock } from "../../components/Skeletons";

// WEB-015 — "Latest offers & news", managed from Admin Tools.

const copy = {
  ar: {
    title: "آخر العروض والأخبار",
    subtitle: "عروض الشحن والبطاقات وآخر أخبار ويني هاب في مكان واحد.",
    all: "الكل",
    offer: "العروض",
    news: "الأخبار",
    offerBadge: "عرض",
    newsBadge: "خبر",
    pinned: "مثبّت",
    endsAt: "ينتهي",
    emptyTitle: "لا توجد عروض أو أخبار حاليًا",
    emptyDescription: "تابعنا قريبًا، هننشر هنا كل جديد.",
    loadError: "تعذر تحميل العروض والأخبار. حاول مرة أخرى.",
    open: "عرض التفاصيل",
  },
  en: {
    title: "Latest offers & news",
    subtitle: "Top-up and gift card offers plus the latest Winnie HUB news, in one place.",
    all: "All",
    offer: "Offers",
    news: "News",
    offerBadge: "Offer",
    newsBadge: "News",
    pinned: "Pinned",
    endsAt: "Ends",
    emptyTitle: "No offers or news right now",
    emptyDescription: "Check back soon, everything new will be posted here.",
    loadError: "Could not load offers and news. Please try again.",
    open: "View details",
  },
};

function formatDate(value, isArabic) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(isArabic ? "ar-EG" : "en-US", { day: "numeric", month: "long", year: "numeric" });
}

/** Inside the customer area, category links stay inside it. */
function resolveLink(link, basePath) {
  if (!isSiteLink(link)) return "";
  if (basePath && link.startsWith("/categories")) return `${basePath}${link}`;
  return link;
}

export default function OffersNewsPage({ basePath = "" }) {
  const { i18n } = useTranslation();
  const isArabic = !i18n.language?.startsWith("en");
  const text = copy[isArabic ? "ar" : "en"];
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    getPublicAnnouncements({ signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setItems(result);
      })
      .catch(() => {
        // A cancelled request (page left or re-rendered) is not an error.
        if (!controller.signal.aborted) setError(text.loadError);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [text.loadError]);

  const visible = useMemo(
    () => (filter === "all" ? items : items.filter((item) => item.type === filter)),
    [filter, items],
  );

  const Arrow = isArabic ? ArrowLeft : ArrowRight;

  return (
    <div dir={isArabic ? "rtl" : "ltr"} className={`offers-news-page mx-auto w-full max-w-[1120px] space-y-4 ${basePath ? "" : "px-4 py-6 sm:px-6 lg:px-8"}`}>
      <header className="rounded-[26px] border border-violet-100 bg-gradient-to-br from-violet-50 via-white to-sky-50 p-5 shadow-[0_14px_35px_rgba(124,58,237,0.08)] dark:border-white/10 dark:from-[#1a1433] dark:via-[#0d1525] dark:to-[#0b1a2a]">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-sky-500 text-white shadow-[0_12px_26px_rgba(124,58,237,0.28)]">
            <Megaphone className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-black text-slate-950 dark:text-white sm:text-2xl">{text.title}</h1>
            <p className="mt-1 text-sm font-bold text-slate-500 dark:text-slate-300">{text.subtitle}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="tablist">
          {["all", "offer", "news"].map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={`h-10 rounded-2xl px-4 text-xs font-black transition ${
                filter === key
                  ? "bg-violet-600 text-white shadow-[0_10px_24px_rgba(124,58,237,0.22)]"
                  : "bg-white/80 text-slate-600 hover:bg-violet-50 hover:text-violet-700 dark:bg-white/[0.06] dark:text-slate-300"
              }`}
            >
              {text[key]}
            </button>
          ))}
        </div>
      </header>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => <SkeletonBlock key={key} className="h-72 rounded-[24px]" />)}
        </div>
      ) : error ? (
        <p className="rounded-[20px] border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>
      ) : visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <AnnouncementCard key={item.id} item={item} isArabic={isArabic} text={text} basePath={basePath} Arrow={Arrow} />
          ))}
        </div>
      ) : (
        <EmptyState title={text.emptyTitle} description={text.emptyDescription} />
      )}
    </div>
  );
}

function AnnouncementCard({ item, isArabic, text, basePath, Arrow }) {
  const { title, body } = localizedAnnouncement(item, isArabic);
  const link = resolveLink(item.link, basePath);
  const isOffer = item.type === "offer";
  const TypeIcon = isOffer ? BadgePercent : Newspaper;

  return (
    <article className="flex flex-col overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-[#0f172a]">
      {item.image ? (
        <img src={item.image} alt="" loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover" />
      ) : (
        <div className={`grid aspect-[16/9] w-full place-items-center ${isOffer ? "bg-gradient-to-br from-amber-100 to-rose-100 dark:from-amber-500/10 dark:to-rose-500/10" : "bg-gradient-to-br from-sky-100 to-violet-100 dark:from-sky-500/10 dark:to-violet-500/10"}`}>
          <TypeIcon className={`h-12 w-12 ${isOffer ? "text-amber-500" : "text-sky-500"}`} />
        </div>
      )}

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black ${isOffer ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-sky-500/10 text-sky-700 dark:text-sky-300"}`}>
            <TypeIcon className="h-3.5 w-3.5" />
            {isOffer ? text.offerBadge : text.newsBadge}
          </span>
          {item.isPinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2.5 py-1 text-[11px] font-black text-violet-700 dark:text-violet-300">
              <Pin className="h-3.5 w-3.5" />
              {text.pinned}
            </span>
          )}
          <span className="ms-auto text-[11px] font-bold text-slate-400">{formatDate(item.publishedAt, isArabic)}</span>
        </div>

        <h2 className="mt-2 text-base font-black leading-7 text-slate-950 dark:text-white">{title}</h2>
        {body && <p className="mt-1 whitespace-pre-line text-sm font-bold leading-7 text-slate-600 dark:text-slate-300">{body}</p>}

        {item.expiresAt && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-black text-rose-600 dark:text-rose-300">
            <CalendarClock className="h-3.5 w-3.5" />
            {text.endsAt}: {formatDate(item.expiresAt, isArabic)}
          </p>
        )}

        {link && (
          <Link
            to={link}
            className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 text-sm font-black text-white shadow-[0_10px_24px_rgba(124,58,237,0.22)] transition hover:bg-violet-700"
          >
            {item.linkLabel || text.open}
            <Arrow className="h-4 w-4" />
          </Link>
        )}
      </div>
    </article>
  );
}

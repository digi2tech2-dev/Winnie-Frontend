import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { filterMainCategories, getPublicBestSellingProducts, getPublicCatalog } from "../../api/catalog";
import EmptyState from "../../components/EmptyState";
import BestSellingSection from "../../components/home/BestSellingSection";
import CategoryShowcaseSection from "../../components/home/CategoryShowcaseSection";
import HomeSlide from "../../components/home/HomeSlide";
import PaymentMethodsStrip from "../../components/home/PaymentMethodsStrip";
import RecentAdditionsSection from "../../components/home/RecentAdditionsSection";
import { canPurchaseProduct } from "../../utils/productAvailability";
import { buildItemListSchema, getProductPath } from "../../utils/seo";
import Seo from "../../components/Seo";

const ProductPurchaseModal = lazy(() => import("../../components/ProductPurchaseModal"));
const CustomerReviews = lazy(() => import("../../components/home/CustomerReviews"));

function DeferredReviews() {
  const [visible, setVisible] = useState(false);
  const sectionRef = useRef(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "600px 0px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return <div ref={sectionRef} style={{ minHeight: visible ? undefined : 320 }}>
    {visible && <Suspense fallback={null}><CustomerReviews forceRtl /></Suspense>}
  </div>;
}

export default function PublicHome() {
  const navigate = useNavigate();
  const { t } = useTranslation("home");
  const [catalog, setCatalog] = useState({ categories: [], products: [], bestSellingProducts: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [purchaseItem, setPurchaseItem] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let bestSellingTimer;

    const loadCatalog = async () => {
      setLoading(true);
      setError("");

      try {
        // The primary catalog is needed for the first paint. Load the heavier
        // ranking request during idle time so a slow endpoint cannot block the
        // rest of the homepage from becoming interactive.
        const result = await getPublicCatalog({ page: 1, limit: 12 });
        if (cancelled) return;

        setCatalog((current) => ({
          ...current,
          categories: result.categories,
          products: result.products,
        }));
        setLoading(false);

        const loadBestSelling = async () => {
          try {
            const bestSelling = await getPublicBestSellingProducts({ page: 1, limit: 6 });
            if (!cancelled) {
              setCatalog((current) => ({ ...current, bestSellingProducts: bestSelling.products }));
            }
          } catch {
            // Best sellers are supplementary; keep the primary catalog usable.
            if (!cancelled) setCatalog((current) => ({ ...current, bestSellingProducts: [] }));
          }
        };

        if (typeof window.requestIdleCallback === "function") {
          bestSellingTimer = window.requestIdleCallback(loadBestSelling, { timeout: 1200 });
        } else {
          bestSellingTimer = window.setTimeout(loadBestSelling, 250);
        }
      } catch (requestError) {
        if (!cancelled) {
          setCatalog({ categories: [], products: [], bestSellingProducts: [] });
          setError(requestError.userMessage || t("public.catalogLoadError"));
          setLoading(false);
        }
      }
    };

    void loadCatalog();

    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function" && typeof bestSellingTimer === "number") {
        window.cancelIdleCallback(bestSellingTimer);
      } else if (bestSellingTimer) {
        window.clearTimeout(bestSellingTimer);
      }
    };
  }, [t]);

  const openCategory = (category) => navigate(`/categories/${category.slug || category.id}`);
  const openProducts = () => navigate("/best-selling");
  const openRecentlyAdded = () => navigate("/recently-added");
  const openPurchase = (product, categoryTitle = t("showcase.catalog")) => {
    if (!canPurchaseProduct(product)) return;
    setPurchaseItem({ product, category: categoryTitle });
  };
  const confirmPurchase = () => {
    setPurchaseItem(null);
    navigate("/login", { state: { from: "/customer/dashboard" } });
  };
  const schemas = catalog.products.length
    ? [buildItemListSchema(catalog.products.slice(0, 12), "Winnie HUB digital products")]
    : [];

  return (
    <>
      <Seo schemas={schemas} />
      <motion.div
      dir="rtl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="mx-auto max-w-[1440px] space-y-6 px-4 pb-32 pt-5 sm:px-6 sm:pt-7 lg:space-y-8 lg:px-8 lg:pb-16"
    >
      <h1 className="px-2 text-center text-xl font-black tracking-tight text-slate-950 dark:text-white sm:text-2xl">
        {t("homePage.heroTitle")}
      </h1>
      <HomeSlide categoriesPath="/categories" compactDesktop />
      {loading ? (
        <div className="glass-panel rounded-lg p-8 text-center text-sm font-black text-slate-500 dark:text-slate-400">
          {t("common:states.loadingCatalog")}
        </div>
      ) : error ? (
        <EmptyState title={t("public.catalogEmptyTitle")} description={error} />
      ) : (
        <>
          <CategoryShowcaseSection
            categories={filterMainCategories(catalog.categories)}
            categoryHref={(category) => `/categories/${category.slug || category.id}`}
            forceRtl
            onSelect={openCategory}
          />
          <RecentAdditionsSection
            forceRtl
            items={catalog.products}
            onSelect={(product) => openPurchase(product, product.categoryTitle || t("showcase.catalog"))}
            onViewAll={openRecentlyAdded}
            productHref={getProductPath}
          />
          <BestSellingSection
            forceRtl
            items={catalog.bestSellingProducts}
            onSelect={(product) => openPurchase(product, product.categoryTitle || t("showcase.catalog"))}
            onViewAll={openProducts}
            productHref={getProductPath}
          />
        </>
      )}
      <PaymentMethodsStrip forceRtl />
      <DeferredReviews />
      <AnimatePresence>
        {purchaseItem && (
          <Suspense fallback={null}><ProductPurchaseModal
            product={purchaseItem.product}
            category={purchaseItem.category}
            onClose={() => setPurchaseItem(null)}
            onConfirm={confirmPurchase}
            requireAccountId={false}
          /></Suspense>
        )}
      </AnimatePresence>
      </motion.div>
    </>
  );
}

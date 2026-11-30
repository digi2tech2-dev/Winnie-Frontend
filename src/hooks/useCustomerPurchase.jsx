import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, WalletCards, X } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { buildCustomerOrderPayload, createCustomerOrder, createTamaraOrderCheckout } from "../api/orders";
import ProductPurchaseModal from "../components/ProductPurchaseModal";
import { canPurchaseProduct } from "../utils/productAvailability";
import { isCompletedOrderStatus } from "../utils/purchaseStatus";
import PurchaseSuccessModal from "../components/PurchaseSuccessModal";
import { useToast } from "../components/ToastProvider";

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `order-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getPurchaseFields(product = {}) {
  const dynamicFields = Array.isArray(product.dynamicFields)
    ? product.dynamicFields.map((field) => ({
        key: field.name,
        label: field.label || field.name,
        isActive: field.isActive !== false,
      }))
    : [];

  const orderFields = Array.isArray(product.orderFields)
    ? product.orderFields.map((field) => ({
        key: field.key,
        label: field.label || field.key,
        isActive: field.isActive !== false,
      }))
    : [];
  const requiredFields = Array.isArray(product.requiredFields)
    ? product.requiredFields.map((field) => ({
        key: field.key,
        label: field.label || field.key,
        isActive: field.isActive !== false,
      }))
    : [];

  return [...dynamicFields, ...orderFields, ...requiredFields].filter((field) => field.isActive && field.key);
}

function buildSubmittedFieldList(product, values = {}) {
  const fields = getPurchaseFields(product);
  const labelByKey = new Map(fields.map((field) => [field.key, field.label]));

  return Object.entries(values)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => ({
      label: labelByKey.get(key) || key,
      value,
    }));
}

function buildReceipt({ category, order, purchase, t }) {
  const submittedFields = buildSubmittedFieldList(purchase.product, purchase.orderFieldsValues);
  const fallbackAccount = purchase.accountId
    ? [{ label: t("success.account"), value: purchase.accountId }]
    : [];

  return {
    accountId: purchase.accountId || "",
    category,
    categoryLabel: typeof category === "string" ? category : category?.title || category?.name || t("home:showcase.catalog", { defaultValue: "Catalog" }),
    createdAt: order.dateTimeLabel,
    order,
    orderId: order.displayId || order.id,
    orderRecordId: order.id,
    product: purchase.product,
    productName: order.productName && order.productName !== "Order item" ? order.productName : purchase.product?.name || t("listing.title"),
    quantity: order.quantity || purchase.quantity,
    status: order.status,
    statusLabel: order.statusLabel,
    submittedFields: submittedFields.length ? submittedFields : fallbackAccount,
    totalLabel: order.price || purchase.totalLabel,
  };
}

function isInsufficientFundsError(error = {}) {
  const code = String(error.code || error.payload?.code || "").toUpperCase();
  const message = String(error.userMessage || error.message || error.payload?.message || "").toLowerCase();

  if (code === "XENA_INSUFFICIENT_PROVIDER_BALANCE") {
    return false;
  }

  const hasEnglishAmounts = /required\s*:/.test(message) && /available\s*:/.test(message);
  const hasArabicAmounts = /المطلوب\s*:/.test(message) && /المتاح\s*:/.test(message);

  return code.includes("INSUFFICIENT")
    || message.includes("insufficient funds")
    || message.includes("insufficient balance")
    || message.includes("الرصيد غير كاف")
    || hasEnglishAmounts
    || hasArabicAmounts;
}

function pickAmount(sources, keys) {
  for (const source of sources) {
    if (!source || typeof source !== "object" || Array.isArray(source)) continue;

    for (const key of keys) {
      const value = source[key];
      if (value !== undefined && value !== null && value !== "") {
        return String(value);
      }
    }
  }

  return "";
}

function getInsufficientFundsAmounts(error = {}) {
  const sources = [error.payload?.details, error.details, error.payload, error];
  const message = String(error.userMessage || error.message || error.payload?.message || "");
  const required = pickAmount(sources, ["required", "requiredAmount", "amountRequired", "needed"]);
  const available = pickAmount(sources, ["available", "availableBalance", "balance", "walletBalance"]);

  if (required && available) {
    return { required, available };
  }

  const match = message.match(/(?:required|المطلوب)\s*:\s*([^,،]+)[,،]\s*(?:available|المتاح)\s*:\s*([^,،]+)/i);
  if (!match) return { required, available };

  return {
    required: required || match[1].trim(),
    available: available || match[2].trim(),
  };
}

function parseAmount(value) {
  const normalized = String(value || "")
    .replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit))
    .replace(/٫/g, ".")
    .replace(/٬/g, "")
    .replace(/[^\d.-]/g, "");
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}

function getInsufficientFundsDetails(error = {}) {
  const amounts = getInsufficientFundsAmounts(error);
  const requiredAmount = parseAmount(amounts.required);
  const availableAmount = parseAmount(amounts.available);
  const shortfall = requiredAmount !== null && availableAmount !== null
    ? Math.max(0, requiredAmount - availableAmount)
    : null;

  return { ...amounts, shortfall };
}

function buildInsufficientFundsMessage(error, t) {
  const { required, available } = getInsufficientFundsAmounts(error);

  if (required && available) {
    return t("purchase.insufficientFundsWithAmounts", { required, available });
  }

  return t("purchase.insufficientFunds");
}

export function useCustomerPurchase({ basePath = "/customer", onSuccess, token } = {}) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { t } = useTranslation("products");
  const [purchaseItem, setPurchaseItem] = useState(null);
  const [purchaseError, setPurchaseError] = useState("");
  const [insufficientFundsPrompt, setInsufficientFundsPrompt] = useState(null);
  const [purchaseReceipt, setPurchaseReceipt] = useState(null);
  const [purchaseSubmitting, setPurchaseSubmitting] = useState(false);
  const [quoteRefreshNonce, setQuoteRefreshNonce] = useState(0);
  const purchaseRequestInFlightRef = useRef(false);
  const isCustomerArea = basePath === "/customer" || basePath === "/admin/user";

  const openPurchase = useCallback((product, category = null) => {
    if (!isCustomerArea) {
      showToast({
        type: "info",
        title: t("purchase.customerOnlyTitle"),
        message: t("purchase.customerOnlyMessage"),
      });
      return;
    }

    if (!token) {
      navigate("/login", { state: { from: `${basePath}/dashboard` } });
      return;
    }

    if (!canPurchaseProduct(product)) {
      showToast({
        type: "info",
        title: t("purchase.productUnavailableTitle", { defaultValue: "Product unavailable" }),
        message: t("purchase.productUnavailableMessage", { defaultValue: "This product is currently unavailable for purchase." }),
      });
      return;
    }

    setPurchaseError("");
    setPurchaseItem({ product, category, idempotencyKey: makeIdempotencyKey() });
  }, [basePath, isCustomerArea, navigate, showToast, t, token]);

  const closePurchase = useCallback(() => {
    if (purchaseSubmitting) return;
    setInsufficientFundsPrompt(null);
    setPurchaseItem(null);
    setPurchaseError("");
  }, [purchaseSubmitting]);

  const closeInsufficientFundsPrompt = useCallback(() => {
    setInsufficientFundsPrompt(null);
  }, []);

  const goToAddBalance = useCallback(() => {
    const fundingDetails = insufficientFundsPrompt
      ? {
          message: insufficientFundsPrompt.message,
          required: insufficientFundsPrompt.required,
          available: insufficientFundsPrompt.available,
          shortfall: insufficientFundsPrompt.shortfall,
        }
      : null;

    setInsufficientFundsPrompt(null);
    setPurchaseItem(null);
    setPurchaseError("");
    navigate(`${basePath}/wallet`, {
      state: fundingDetails ? { insufficientFunds: fundingDetails } : undefined,
    });
  }, [basePath, insufficientFundsPrompt, navigate]);

  const showQuoteInsufficientFunds = useCallback((quote = {}) => {
    const required = Number(quote.chargedAmount ?? quote.payableAmount ?? 0);
    const available = Number(quote.walletBalance ?? 0);
    const shortfall = Math.max(0, required - available);
    const currency = String(quote.currency || "").toUpperCase();

    setPurchaseError("");
    setInsufficientFundsPrompt({
      message: shortfall > 0 ? "" : t("purchase.insufficientFunds"),
      required,
      available,
      shortfall,
      shortfallLabel: formatCurrencyAmount(shortfall, currency),
    });
  }, [t]);

  const submitPurchase = useCallback(async (purchase) => {
    // State updates are not synchronous, so fast taps could previously enter
    // this function more than once before the disabled button was rendered.
    if (purchaseRequestInFlightRef.current) return;

    const payload = buildCustomerOrderPayload(purchase);
    if (!payload.productId) {
      setPurchaseError(t("purchase.missingProductId"));
      return;
    }
    if (!payload.quoteId) {
      setPurchaseError(t("purchase.quoteFailed", { defaultValue: "Please review the current price before ordering." }));
      return;
    }

    purchaseRequestInFlightRef.current = true;
    setPurchaseSubmitting(true);
    setPurchaseError("");

    try {
      if (purchase.paymentMethod === "TAMARA") {
        const checkout = await createTamaraOrderCheckout(token, {
          ...payload,
          shippingAddress: purchase.shippingAddress,
          locale: document.documentElement.lang?.startsWith("en") ? "en_US" : "ar_SA",
          isMobile: window.matchMedia?.("(max-width: 767px)").matches === true,
        }, { idempotencyKey: purchaseItem?.idempotencyKey || makeIdempotencyKey() });
        if (!checkout.checkoutUrl) throw new Error("Tamara checkout URL was not returned.");
        window.location.assign(checkout.checkoutUrl);
        return;
      }

      const result = await createCustomerOrder(token, payload, {
        idempotencyKey: purchaseItem?.idempotencyKey || makeIdempotencyKey(),
      });
      const receipt = buildReceipt({
        category: purchaseItem?.category,
        order: result.order,
        purchase,
        t,
      });

      setPurchaseItem(null);
      setPurchaseReceipt(receipt);
      await onSuccess?.(result.order);

      const completed = isCompletedOrderStatus(result.order.status);
      showToast({
        type: completed ? "success" : "info",
        title: completed ? t("purchase.orderCreated") : "طلبك قيد التنفيذ",
        message: `${receipt.orderId} - ${receipt.statusLabel}`,
      });
    } catch (error) {
      const code = String(error.code || error.payload?.code || "").toUpperCase();
      if (["QUOTE_PRICE_CHANGED", "QUOTE_EXPIRED", "QUOTE_INVALID", "QUOTE_ALREADY_USED"].includes(code)) {
        setQuoteRefreshNonce((value) => value + 1);
        setPurchaseError(error.userMessage || "The price has changed. Please review and confirm the updated price.");
        return;
      }
      if (isInsufficientFundsError(error)) {
        const details = getInsufficientFundsDetails(error);
        const message = buildInsufficientFundsMessage(error, t);
        setPurchaseError(message);
        setInsufficientFundsPrompt({ message, ...details });
        return;
      }

      setPurchaseError(error.userMessage || t("purchase.orderCreateFailed"));
    } finally {
      purchaseRequestInFlightRef.current = false;
      setPurchaseSubmitting(false);
    }
  }, [onSuccess, purchaseItem?.category, purchaseItem?.idempotencyKey, showToast, t, token]);

  const purchaseModals = useMemo(() => (
    <>
      <AnimatePresence>
        {purchaseItem && (
        <ProductPurchaseModal
          product={purchaseItem.product}
          category={purchaseItem.category}
          onClose={closePurchase}
          onConfirm={submitPurchase}
          onInsufficientFunds={showQuoteInsufficientFunds}
          requireAccountId={false}
          submitError={purchaseError}
          submitting={purchaseSubmitting}
          token={token}
          quoteRefreshNonce={quoteRefreshNonce}
        />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {purchaseReceipt && (
        <PurchaseSuccessModal
          receipt={purchaseReceipt}
          onClose={() => setPurchaseReceipt(null)}
          onViewOrder={() => {
            setPurchaseReceipt(null);
            navigate(`${basePath}/order/${purchaseReceipt.orderRecordId}`);
          }}
        />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {insufficientFundsPrompt && (
        <InsufficientFundsPrompt
          message={insufficientFundsPrompt.message}
          shortfall={insufficientFundsPrompt.shortfall}
          shortfallLabel={insufficientFundsPrompt.shortfallLabel}
          onCancel={closeInsufficientFundsPrompt}
          onConfirm={goToAddBalance}
          t={t}
        />
        )}
      </AnimatePresence>
    </>
  ), [basePath, closeInsufficientFundsPrompt, closePurchase, goToAddBalance, navigate, purchaseError, purchaseItem, purchaseReceipt, purchaseSubmitting, quoteRefreshNonce, insufficientFundsPrompt, showQuoteInsufficientFunds, submitPurchase, t, token]);

  return {
    openPurchase,
    purchaseModals,
  };
}

function InsufficientFundsPrompt({ message, shortfall, shortfallLabel, onCancel, onConfirm, t }) {
  const modal = (
    <motion.div
      className="fixed inset-0 z-[100100] grid place-items-center bg-slate-950/70 px-3 text-right backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="insufficient-funds-title"
      onClick={onCancel}
    >
      <motion.section
        dir="rtl"
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.96 }}
        transition={{ duration: 0.24, ease: "easeOut" }}
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-[320px] overflow-hidden rounded-[20px] border border-amber-200/80 bg-white p-3.5 text-slate-950 shadow-[0_24px_70px_rgba(15,23,42,0.32)] dark:border-amber-300/20 dark:bg-[#101827] dark:text-white dark:shadow-[0_0_32px_rgba(245,158,11,0.15)]"
      >
        <div className="absolute inset-x-0 top-0 h-0.5 bg-[linear-gradient(90deg,#F59E0B,#A855F7,#38BDF8)]" />
        <button
          type="button"
          onClick={onCancel}
          className="absolute left-3 top-3 grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10"
          aria-label={t("purchase.insufficientFundsCancel")}
          title={t("purchase.insufficientFundsCancel")}
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-600 shadow-[0_10px_24px_rgba(245,158,11,0.16)] dark:bg-amber-400/14 dark:text-amber-300">
          <AlertTriangle className="h-5 w-5" />
        </div>

        <h2 id="insufficient-funds-title" className="mt-2.5 text-base font-black leading-6">
          {t("purchase.insufficientFundsTitle")}
        </h2>
        {message ? (
          <p className="mt-1 text-[10px] font-bold leading-5 text-slate-600 dark:text-white/68">
            {message}
          </p>
        ) : null}
        {shortfall > 0 && (
          <p className="mt-2 rounded-xl border border-violet-300/50 bg-violet-50 px-2.5 py-1.5 text-[10px] font-black leading-5 text-violet-800 dark:border-violet-300/20 dark:bg-violet-300/10 dark:text-violet-200">
            {t("purchase.insufficientFundsShortfall", { amount: shortfallLabel || formatAmount(shortfall) })}
          </p>
        )}
        <p className="mt-2 rounded-xl border border-amber-300/50 bg-amber-50 px-2.5 py-1.5 text-[10px] font-black leading-5 text-amber-800 dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-200">
          {t("purchase.insufficientFundsConfirmQuestion")}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-xl border border-slate-200 bg-white text-[10px] font-black text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-white/70 dark:hover:bg-white/10"
          >
            {t("purchase.insufficientFundsCancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,#7C3AED,#38BDF8)] px-3 text-[10px] font-black text-white shadow-[0_10px_24px_rgba(124,58,237,0.24)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(124,58,237,0.32)]"
          >
            <WalletCards className="h-3.5 w-3.5" />
            {t("purchase.insufficientFundsConfirm")}
          </button>
        </div>
      </motion.section>
    </motion.div>
  );

  return typeof document === "undefined" ? modal : createPortal(modal, document.body);
}

function formatAmount(value) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatCurrencyAmount(value, currency) {
  if (!currency) return formatAmount(value);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

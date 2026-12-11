import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

// WEB-003: display-only strip of supported payment brands on the homepage.
// Logos live in /public/payment-logos so they load as plain images (no bundle cost).
// Network International has no logo file yet: it shows as a text badge until the
// official asset from the client's merchant kit is added (set `logo` below).
const paymentBrands = [
  { key: "network-international", name: "Network International", logo: null },
  { key: "visa", name: "Visa", logo: "/payment-logos/visa.svg", className: "h-9 sm:h-10" },
  { key: "mastercard", name: "Mastercard", logo: "/payment-logos/mastercard.svg", className: "h-6 sm:h-7" },
  { key: "apple-pay", name: "Apple Pay", logo: "/payment-logos/applepay.svg", className: "h-8 sm:h-9" },
  { key: "google-pay", name: "Google Pay", logo: "/payment-logos/googlepay.svg", className: "h-9 sm:h-10" },
];

export default function PaymentMethodsStrip({ forceRtl = false }) {
  const { t, i18n } = useTranslation("home");
  const isRtl = forceRtl || i18n.language?.startsWith("ar");

  return (
    <section
      id="payment-methods"
      dir={isRtl ? "rtl" : "ltr"}
      aria-labelledby="payment-methods-title"
      className="rounded-[22px] border border-slate-200/70 bg-white/60 px-4 py-4 shadow-[0_3px_10px_rgba(15,23,42,0.04)] backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.03] sm:px-6"
    >
      <div className="flex flex-col items-center gap-3 lg:flex-row lg:justify-between">
        <h2
          id="payment-methods-title"
          className="inline-flex items-center gap-2 text-sm font-black text-slate-700 dark:text-slate-200 sm:text-base"
        >
          <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          {t("paymentMethods.title")}
        </h2>
        <ul className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" dir="ltr">
          {paymentBrands.map((brand) => (
            <li
              key={brand.key}
              className="flex h-10 min-w-[64px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 sm:h-11 sm:min-w-[76px]"
              title={brand.name}
            >
              {brand.logo ? (
                <img
                  src={brand.logo}
                  alt={brand.name}
                  loading="lazy"
                  decoding="async"
                  className={`w-auto ${brand.className}`}
                />
              ) : (
                <span className="whitespace-nowrap text-[11px] font-black text-slate-700 sm:text-xs">{brand.name}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

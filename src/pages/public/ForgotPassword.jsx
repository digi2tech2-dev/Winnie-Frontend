import { useState } from "react";
import { apiRequest } from "../../api/client";
import { Link, useNavigate } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import Brand from "../../components/Brand";
import { useToast } from "../../components/ToastProvider";

export default function ForgotPassword() {
  const { showToast } = useToast();
  const { t } = useTranslation("auth");

  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldClass = "h-12 w-full rounded-lg border border-slate-200 bg-white/80 px-4 outline-none focus:border-pulse dark:border-white/10 dark:bg-white/[0.065]";

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      if (codeSent) {
        await apiRequest("/auth/reset-password", { method: "POST", body: { email, recoveryToken: code, password } });
        showToast({ type: "success", title: t("forgot.done") });
        navigate("/login", { replace: true });
      } else {
        await apiRequest("/auth/forgot-password", { method: "POST", body: { email } });
        setCodeSent(true);
      }
    } catch (err) {
      setError(t(err.status === 429 ? "forgot.rateLimit" : err.code === "INVALID_RECOVERY_CODE" ? "forgot.invalidCode" : "forgot.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-92px)] max-w-[1320px] place-items-center px-4 py-8">
      <div className="glass-panel w-full max-w-[520px] rounded-lg p-6 sm:p-8">
        <div className="text-center">
          <Brand />
          <span className="mx-auto mt-8 grid h-14 w-14 place-items-center rounded-lg bg-gradient-to-br from-royal to-pulse text-white shadow-glow">
            <KeyRound className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-3xl font-black">{t("forgot.title")}</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{t(codeSent ? "forgot.sent" : "forgot.subtitle")}</p>
        </div>
        <form onSubmit={submit} className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-black text-slate-600 dark:text-slate-300">{t("forgot.emailLabel")}</span>
            <input type="email" autoComplete="email" required readOnly={codeSent} disabled={busy} value={email}
              onChange={event => setEmail(event.target.value)} className={fieldClass} />
          </label>
          {codeSent && <>
            <label className="block">
              <span className="mb-2 block text-sm font-black">{t("forgot.code")}</span>
              <input required autoComplete="one-time-code" inputMode="numeric" dir="ltr" pattern="[0-9]{6}"
                maxLength={6} value={code} onChange={event => setCode(event.target.value)} className={fieldClass} />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-black">{t("forgot.password")}</span>
              <input type="password" autoComplete="new-password" required minLength={8}
                pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}" value={password}
                onChange={event => setPassword(event.target.value)} className={fieldClass} />
              <span className="text-sm">{t("forgot.policy")}</span>
            </label>
          </>}
          {error && <p role="alert">{error}</p>}
          <button
            type="submit" disabled={busy}
            className="interactive-ring h-12 w-full rounded-lg bg-gradient-to-r from-royal to-pulse text-sm font-black text-white shadow-glow"
          >
            {t(codeSent ? "forgot.reset" : "forgot.submit")}
          </button>
          {codeSent && <button type="button" disabled={busy} className="font-black text-royal dark:text-pulse"
            onClick={() => { setCodeSent(false); setCode(""); setPassword(""); setError(""); }}>
            {t("forgot.again")}
          </button>}
        </form>
        <p className="mt-7 text-center text-sm text-slate-500 dark:text-slate-400">
          {t("forgot.remembered")} <Link to="/login" className="font-black text-royal dark:text-pulse">{t("forgot.login")}</Link>
        </p>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { exchangeGoogleCode } from "../../api/auth";
import { useToast } from "../../components/ToastProvider";
import { useAuth } from "../../context/AuthContext";
import { getDefaultRouteForRole } from "../../utils/authRoles";
import { shouldCompleteGoogleProfile } from "../../utils/googleOnboarding";
import Login from "../public/Login";

function getQueryParam(params, key) {
  return String(params.get(key) || "").trim();
}

export default function GoogleCallback() {
  const [message, setMessage] = useState("Completing Google login...");
  const [challenge, setChallenge] = useState(null);
  const exchangeRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { refreshCurrentUser } = useAuth();

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(location.search);
    const error = getQueryParam(params, "error");
    const status = getQueryParam(params, "status");
    const responseMessage = getQueryParam(params, "message");
    const code = getQueryParam(params, "code");

    const fail = (nextMessage) => {
      if (cancelled) return;
      setMessage(nextMessage);
      showToast({ type: "error", title: "Google login failed", message: nextMessage });
      navigate("/login", { replace: true });
    };

    if (error) {
      fail(responseMessage || error);
      return () => {
        cancelled = true;
      };
    }

    if (!code) {
      fail(responseMessage || (status === "pending" ? "Your account is awaiting approval." : "Google login did not return a valid session."));
      return () => {
        cancelled = true;
      };
    }

    const completeLogin = async () => {
      try {
        if (exchangeRef.current?.code !== code) {
          exchangeRef.current = { code, result: exchangeGoogleCode(code) };
        }
        const exchange = await exchangeRef.current.result;
        if (cancelled) return;

        window.history.replaceState(window.history.state, document.title, location.pathname);
        if (exchange.requires2FA && (exchange.tempToken || exchange.requestId)) {
          setChallenge({
            tempToken: exchange.tempToken,
            requestId: exchange.requestId,
            maskedEmail: exchange.maskedEmail,
          });
          return;
        }
        if (!exchange.token) {
          fail(exchange.message || "Google login did not return a valid session.");
          return;
        }

        const result = await refreshCurrentUser(exchange.token);
        if (cancelled) return;

        if (!result.ok) {
          fail(result.message || "Google login did not return a valid session.");
          return;
        }

        if (shouldCompleteGoogleProfile(result.user, params)) {
          navigate("/auth/google/complete", { replace: true });
          return;
        }

        showToast({ type: "success", title: "Google login", message: "Logged in successfully." });
        navigate(getDefaultRouteForRole(result.user?.role), { replace: true });
      } catch (requestError) {
        fail(requestError.userMessage || requestError.message || "Google login did not return a valid session.");
      }
    };

    void completeLogin();

    return () => {
      cancelled = true;
    };
  }, [location.pathname, location.search, navigate, refreshCurrentUser, showToast]);

  if (challenge) {
    return (
      <Login
        initialChallenge={challenge}
        onCancelChallenge={() => navigate("/login", { replace: true })}
        onVerified={(result) => {
          const params = new URLSearchParams(location.search);
          const destination = shouldCompleteGoogleProfile(result.user, params)
            ? "/auth/google/complete"
            : getDefaultRouteForRole(result.user.role);
          navigate(destination, { replace: true });
        }}
      />
    );
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-92px)] max-w-[720px] place-items-center px-4 py-8 text-center">
      <div className="w-full rounded-2xl border border-white/70 bg-white/[0.82] p-6 shadow-[0_18px_44px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-white/[0.075]">
        <p className="text-sm font-black text-slate-700 dark:text-slate-200">{message}</p>
      </div>
    </div>
  );
}

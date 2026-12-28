import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Button } from "../../design-system";
import { useAuth } from "../../hooks/useAuth";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { authService } from "../../services/authService";
import { wikiTarget } from "../../utils/wikiPath";

const LAST_ENTRY_KEY = "wikiEntryAt";
const LOOP_WINDOW_MS = 10_000;

// 쿠키를 받아 위키로 보냈는데 곧바로 되돌아왔으면 브라우저가 쿠키를 저장하지 못한 것이다. 그대로 두면 끝없이 오간다.
function justBounced() {
  const last = Number(sessionStorage.getItem(LAST_ENTRY_KEY));
  sessionStorage.removeItem(LAST_ENTRY_KEY);
  return Date.now() - last < LOOP_WINDOW_MS;
}

/** 위키(/wiki/)로 넘어가기 전에 열람 쿠키를 받는 화면. 위키 주소를 바로 열었을 때도 nginx가 여기로 보낸다. */
export default function WikiEntryPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { search, hash } = useLocation();
  const [errorKey, setErrorKey] = useState("");
  const isAdmin = user?.role === "ADMIN";
  useDocumentTitle(t("shell.wiki"));

  useEffect(() => {
    if (!isAdmin) return;
    if (justBounced()) {
      setErrorKey("wiki.cookieBlocked");
      return;
    }
    authService.openWikiSession()
      .then(() => {
        sessionStorage.setItem(LAST_ENTRY_KEY, String(Date.now()));
        window.location.replace(wikiTarget(search, hash, window.location.origin));
      })
      .catch(() => setErrorKey("wiki.openFailed"));
  }, [isAdmin, search, hash]);

  const messageKey = isAdmin ? errorKey : "wiki.adminOnly";
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      {messageKey ? (
        <div className="w-full max-w-md space-y-4">
          <Alert type={isAdmin ? "error" : "warning"}>{t(messageKey)}</Alert>
          <div className="flex items-center gap-4">
            {isAdmin ? <Button variant="primary" onClick={() => window.location.reload()}>{t("wiki.retry")}</Button> : null}
            <Link to="/" className="text-sm font-medium text-brand-500 hover:text-brand-600">{t("common.backHome")}</Link>
          </div>
        </div>
      ) : <div className="text-gray-500">{t("common.loading")}</div>}
    </div>
  );
}

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Container, Header, StatusIndicator } from "../../design-system";
import api from "../../services/api";

const endpoint = "/api/admin/wiki/github";
const attempts = endpoint + "/attempts";
const errors = {
  GITHUB_LINK_DENIED: "denied",
  GITHUB_LINK_EXPIRED: "expired",
  GITHUB_LINK_CONFLICT: "conflict",
  GITHUB_LINK_WAIT: "wait",
};

function Profile({ login }) {
  return (
    <a href={"https://github.com/" + encodeURIComponent(login)} target="_blank" rel="noopener noreferrer"
      className="font-semibold text-(--decs-text-link) underline break-all">
      @{login}
    </a>
  );
}

export default function GitHubAccount() {
  const { t } = useTranslation();
  const [status, setStatus] = useState(null);
  const [flow, setFlow] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const label = key => t("githubAccount." + key);

  useEffect(() => {
    let active = true;
    api.get(endpoint).then(({ data }) => {
      if (active) setStatus(data.data);
    }).catch(() => { if (active) setError("loadError"); });
    return () => { active = false; };
  }, [refresh]);

  // Only the short user code is visible here. The backend holds the device code.
  useEffect(() => {
    if (!flow) return;
    let active = true;
    let timer;
    function fail(key) {
      setError(key);
      setFlow(null);
    }
    async function poll() {
      try {
        const { data } = await api.post(attempts + "/" + flow.attempt + "/poll");
        if (!active) return;
        if (data.data.login) {
          setFlow({ ...flow, login: data.data.login });
        } else {
          timer = setTimeout(poll, data.data.interval * 1000);
        }
      } catch (e) {
        if (active) fail(errors[e.code] || "failed");
      }
    }
    if (!flow.login) timer = setTimeout(poll, flow.interval * 1000);
    const expiry = setTimeout(() => fail("expired"), Math.max(0, flow.until - Date.now()));
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(expiry);
    };
  }, [flow]);

  async function connect() {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const { data } = await api.post(attempts);
      setFlow({ ...data.data, until: Date.now() + data.data.expiresIn * 1000 });
    } catch (e) {
      setError(errors[e.code] || "failed");
      setRefresh(value => value + 1);
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    setFlow(null);
    setError(null);
    // No link is stored before explicit confirmation. Abandoned attempts also expire server-side.
    api.delete(attempts + "/" + flow.attempt).catch(() => {});
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      if (unlinking) {
        await api.delete(endpoint);
        setStatus({ ...status, login: null });
      } else {
        const { data } = await api.post(attempts + "/" + flow.attempt + "/confirm");
        setStatus(data.data);
      }
    } catch (e) {
      setError(errors[e.code] || "failed");
      setRefresh(value => value + 1);
    } finally {
      setUnlinking(false);
      setFlow(null);
      setBusy(false);
    }
  }

  async function copy() {
    try {
      setError(null);
      await navigator.clipboard.writeText(flow.userCode);
      setCopied(true);
    } catch {
      setError("copyError");
    }
  }

  return (
    <Container header={<Header variant="h2" description={label("help")}>{label("title")}</Header>}>
      <div className="space-y-3" aria-live="polite">
        {error && <Alert type="error" dismissible={!!status} onDismiss={() => setError(null)}>{label(error)}</Alert>}
        {!status ? (
          error ? <Button onClick={() => { setError(null); setRefresh(value => value + 1); }}>{label("retry")}</Button>
            : <StatusIndicator type="loading">{t("common.loading")}</StatusIndicator>
        ) : unlinking ? (
          <>
            <p><Profile login={status.login} /> {label("unlinkNotice")}</p>
            <div className="flex gap-2 flex-wrap">
              <Button disabled={busy} onClick={() => setUnlinking(false)}>{t("common.cancel")}</Button>
              <Button variant="primary" loading={busy} onClick={save}>{label("unlinkConfirm")}</Button>
            </div>
          </>
        ) : status.login ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center flex-wrap gap-2">
              <StatusIndicator type="success">{label("linked")}</StatusIndicator>
              <Profile login={status.login} />
            </div>
            <Button onClick={() => setUnlinking(true)}>{label("unlink")}</Button>
          </div>
        ) : !status.enabled ? (
          <div className="space-y-1">
            <StatusIndicator type="pending">{label("disabled")}</StatusIndicator>
            <p className="text-sm text-(--decs-text-secondary)">{label("setupHelp")}</p>
          </div>
        ) : flow?.login ? (
          <>
            <p><Profile login={flow.login} /> {label("confirmHelp")}</p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={cancel}>{t("common.cancel")}</Button>
              <Button variant="primary" loading={busy} onClick={save}>{label("confirm")}</Button>
            </div>
          </>
        ) : flow ? (
          <>
            <p>{label("instructions")}</p>
            <div className="flex flex-wrap items-center gap-3">
              <code className="select-all text-2xl tracking-wider font-semibold">{flow.userCode}</code>
              {navigator.clipboard && <Button onClick={copy}>{label(copied ? "copied" : "copy")}</Button>}
              <a className="font-semibold underline text-(--decs-text-link)" target="_blank" rel="noopener noreferrer"
                href="https://github.com/login/device">{label("open")}</a>
            </div>
            <p className="text-sm text-(--decs-text-secondary)">{label("notice")}</p>
            <div className="flex flex-wrap justify-between items-center gap-2">
              <StatusIndicator type="in-progress">{label("waiting")}</StatusIndicator>
              <Button onClick={cancel}>{t("common.cancel")}</Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StatusIndicator type="stopped">{label("unlinked")}</StatusIndicator>
            <Button variant="primary" loading={busy} onClick={connect}>{label("connect")}</Button>
          </div>
        )}
      </div>
    </Container>
  );
}

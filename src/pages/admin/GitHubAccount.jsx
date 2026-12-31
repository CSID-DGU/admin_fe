import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Container, FormField, Header, Input, StatusIndicator } from "../../design-system";
import api from "../../services/api";

const endpoint = "/api/admin/wiki/github";
const attempts = endpoint + "/attempts";
const errors = {
  GITHUB_GIST_URL: "invalidUrl",
  GITHUB_GIST_NOT_FOUND: "missing",
  GITHUB_GIST_PUBLIC: "publicGist",
  GITHUB_GIST_CONTENT: "invalidContent",
  GITHUB_GIST_LIMIT: "limit",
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

function Code({ value }) {
  const { t } = useTranslation();
  const [result, setResult] = useState("copy");
  const code = useRef(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setResult("copied");
    } catch {
      // Some browsers disable the clipboard API on an IP with a self-signed certificate.
      if (!code.current) return;
      const range = document.createRange();
      range.selectNodeContents(code.current);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      setResult("copyError");
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <code ref={code} className="select-all break-all rounded-md bg-(--decs-surface-hover) px-3 py-2 text-sm">{value}</code>
        <Button onClick={copy}>{t(result === "copied" ? "githubAccount.copied" : "githubAccount.copy")}</Button>
      </div>
      {result === "copyError" && <p role="status">{t("githubAccount.copyError")}</p>}
    </>
  );
}

export default function GitHubAccount() {
  const { t } = useTranslation();
  const [status, setStatus] = useState(null);
  const [flow, setFlow] = useState(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [unlinking, setUnlinking] = useState(false);
  const [justLinked, setJustLinked] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const label = key => t("githubAccount." + key);

  useEffect(() => {
    let active = true;
    api.get(endpoint).then(({ data }) => {
      if (active) setStatus(data.data);
    }).catch(() => { if (active) setError("loadError"); });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    if (!flow || busy) return;
    const timer = setTimeout(() => {
      setError("expired");
      setFlow(null);
      setUrl("");
    }, Math.max(0, flow.until - Date.now()));
    return () => clearTimeout(timer);
  }, [flow, busy]);

  async function connect() {
    setBusy(true);
    setError(null);
    setJustLinked(false);
    setUrl("");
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
    setUrl("");
    setError(null);
    api.delete(attempts + "/" + flow.attempt).catch(() => {});
  }

  async function verify(event) {
    event.preventDefault();
    if (busy) return;
    const link = url.trim();
    if (!/^https:\/\/gist\.github\.com\/[A-Za-z0-9-]{1,39}\/[0-9a-f]{20,64}\/?(?:#[^\s]*)?$/.test(link) || link.length > 512) {
      setError("invalidUrl");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post(attempts + "/" + flow.attempt + "/verify", { url: link });
      setFlow({ attempt: flow.attempt, until: flow.until, login: data.data.login });
      setUrl("");
    } catch (e) {
      const message = errors[e.code] || "failed";
      setError(message);
      if (message === "expired" || message === "publicGist") {
        setFlow(null);
        setUrl("");
      }
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      if (unlinking) {
        await api.delete(endpoint);
        setStatus({ ...status, login: null });
        setJustLinked(false);
      } else {
        const { data } = await api.post(attempts + "/" + flow.attempt + "/confirm");
        setStatus(data.data);
        setJustLinked(true);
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
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center flex-wrap gap-2">
                <StatusIndicator type="success">{label("linked")}</StatusIndicator>
                <Profile login={status.login} />
              </div>
              <Button onClick={() => setUnlinking(true)}>{label("unlink")}</Button>
            </div>
            {justLinked && <p className="text-sm text-(--decs-text-secondary)">{label("deleteGist")}</p>}
          </>
        ) : !status.enabled ? (
          <StatusIndicator type="pending">{label("disabled")}</StatusIndicator>
        ) : flow?.login ? (
          <>
            <p><Profile login={flow.login} /> {label("confirmHelp")}</p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={cancel}>{t("common.cancel")}</Button>
              <Button variant="primary" loading={busy} onClick={save}>{label("confirm")}</Button>
            </div>
          </>
        ) : flow ? (
          <form className="space-y-4" onSubmit={verify} autoComplete="off" noValidate>
            <div className="space-y-2">
              <p className="font-semibold">{label("stepCode")}</p>
              <Code value={flow.userCode} />
            </div>
            <div className="space-y-1">
              <a href="https://gist.github.com/" target="_blank" rel="noopener noreferrer"
                className="font-semibold underline text-(--decs-text-link)">{label("stepGist")}</a>
              <p>{label("instructions")}</p>
              <p className="text-sm text-(--decs-text-secondary)">{label("notice")}</p>
            </div>
            <FormField label={label("stepUrl")} htmlFor="github-gist-url">
              <Input id="github-gist-url" type="url" value={url} disabled={busy}
                invalid={["invalidUrl", "missing", "invalidContent"].includes(error)}
                onChange={value => { setUrl(value); setError(null); }}
                placeholder="https://gist.github.com/username/…" />
            </FormField>
            <div className="flex flex-wrap justify-end items-center gap-2">
              <Button disabled={busy} onClick={cancel}>{t("common.cancel")}</Button>
              <Button variant="primary" type="submit" disabled={!url.trim()} loading={busy}>{label("verify")}</Button>
            </div>
          </form>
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

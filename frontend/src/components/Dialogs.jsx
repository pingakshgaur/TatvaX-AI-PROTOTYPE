import { useEffect, useState } from "react";

import { applyTheme, useApp } from "../context/AppContext.jsx";
import { api } from "../lib/api.js";
import Settings from "./Settings.jsx";
import { Dialog } from "./ui.jsx";

function useSubmit(handler) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await handler(Object.fromEntries(new FormData(event.currentTarget)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

function SignInForm({ onDone }) {
  const { t, setUser, notify } = useApp();
  const { error, busy, submit } = useSubmit(async (data) => {
    const res = await api("/api/auth/login", { method: "POST", body: data });
    setUser(res.user);
    applyTheme(res.user.theme);
    notify(`Signed in as ${res.user.name}`, { kind: "success" });
    onDone();
  });
  return (
    <form onSubmit={submit} noValidate>
      <div className="field"><label className="label" htmlFor="login-email">{t("email")}</label>
        <input className="input" id="login-email" name="email" type="email" autoComplete="email" required /></div>
      <div className="field"><label className="label" htmlFor="login-password">{t("password")}</label>
        <input className="input" id="login-password" name="password" type="password" autoComplete="current-password" required /></div>
      <p className="form-error" role="alert">{error}</p>
      <button className="btn btn-block btn-lg" type="submit" disabled={busy}>{t("sign_in")}</button>
    </form>
  );
}

function RegisterForm({ onDone }) {
  const { t, lang, setUser, notify } = useApp();
  const { error, busy, submit } = useSubmit(async (data) => {
    const res = await api("/api/auth/register", { method: "POST", body: { ...data, language: lang } });
    setUser(res.user);
    notify(res.user.is_owner ? "Account created. You're the Owner, with every permission."
      : res.user.top_role && res.user.roles?.length ? `Welcome, ${res.user.name} (${res.user.top_role.name})` : `Welcome, ${res.user.name}`,
    { kind: "success" });
    onDone();
  });
  return (
    <form onSubmit={submit} noValidate>
      <div className="field"><label className="label" htmlFor="reg-name">{t("name")}</label>
        <input className="input" id="reg-name" name="name" autoComplete="name" maxLength={40} required /></div>
      <div className="field"><label className="label" htmlFor="reg-email">{t("email")}</label>
        <input className="input" id="reg-email" name="email" type="email" autoComplete="email" required /></div>
      <div className="field"><label className="label" htmlFor="reg-password">{t("password")}</label>
        <input className="input" id="reg-password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <span className="hint">At least 8 characters.</span></div>
      <div className="field"><label className="label" htmlFor="reg-code">{t("teacher_code")}</label>
        <input className="input" id="reg-code" name="teacher_code" autoComplete="off" />
        <span className="hint">Only for staff. The first account on a new installation becomes the administrator.</span></div>
      <p className="form-error" role="alert">{error}</p>
      <button className="btn btn-block btn-lg" type="submit" disabled={busy}>{t("create_account")}</button>
    </form>
  );
}

export function AccountDialog({ open, onClose, initialTab, onFeedback }) {
  const { t, user } = useApp();
  const registered = user && !user.is_guest;
  const tabs = registered ? ["settings"] : ["login", "register", "settings"];
  const [tab, setTab] = useState(tabs[0]);
  useEffect(() => {
    if (open) setTab(initialTab && tabs.includes(initialTab) ? initialTab : tabs[0]);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const labels = { login: t("sign_in"), register: t("create_account"), settings: t("settings") };

  return (
    <Dialog open={open} onClose={onClose} title={registered ? t("settings") : t("account")} className={tab === "settings" ? "settings-dialog" : ""}>
      {!registered && <p className="hint" style={{ marginTop: 0 }}>{t("guest_note")}</p>}
      {tabs.length > 1 && (
        <div className="segmented" role="group" style={{ marginBottom: 18, display: "flex" }}>
          {tabs.map((name) => (
            <button key={name} type="button" style={{ flex: 1 }} aria-pressed={tab === name} onClick={() => setTab(name)}>{labels[name]}</button>
          ))}
        </div>
      )}
      {tab === "login" && <SignInForm onDone={onClose} />}
      {tab === "register" && <RegisterForm onDone={onClose} />}
      {tab === "settings" && <Settings onDone={onClose} onFeedback={onFeedback} />}
    </Dialog>
  );
}

export function FeedbackDialog({ open, onClose }) {
  const { t, user, notify } = useApp();
  const [rating, setRating] = useState(null);
  const { error, busy, submit } = useSubmit(async (data) => {
    await api("/api/feedback", { method: "POST", body: { message: data.message, name: data.name, rating, page: location.pathname } });
    notify(t("feedback_thanks"), { kind: "success" });
    setRating(null);
    onClose();
  });
  return (
    <Dialog open={open} onClose={onClose} title={t("feedback_title")}>
      <form onSubmit={submit} noValidate>
        <div className="field"><span className="label">Rating</span>
          <div className="rating" role="group" aria-label="Rating out of 5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-pressed={rating === n} onClick={() => setRating(n)}>{n}</button>
            ))}
          </div></div>
        <div className="field"><label className="label" htmlFor="fb-message">{t("feedback_message")}</label>
          <textarea className="textarea" id="fb-message" name="message" required maxLength={3000} /></div>
        <div className="field"><label className="label" htmlFor="fb-name">{t("name")} <span className="hint">(optional)</span></label>
          <input className="input" id="fb-name" name="name" maxLength={80} defaultValue={user && !user.is_guest ? user.name : ""} /></div>
        <p className="form-error" role="alert">{error}</p>
        <div className="dialog-footer"><button className="btn" type="submit" disabled={busy}>Send feedback</button></div>
      </form>
    </Dialog>
  );
}

// Settings: four sections in a wide, short dialog (sections down the left; across the top on a
// phone). Everything saves as it changes. Account choices go to the server; display and sound
// choices stay on this device (see lib/prefs.js). The colour theme lives in the sidebar.
import {
  Check, Download, GraduationCap, KeyRound, Languages, LogOut, MessageSquareText, MonitorSmartphone, ShieldCheck, Trash2, UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";

import ExportMenu from "./ExportMenu.jsx";
import { useApp } from "../context/AppContext.jsx";
import { api } from "../lib/api.js";
import { AVATAR_COLORS } from "../lib/avatar.js";
import { translate } from "../lib/i18n.js";
import { canVibrate, hapticsOn, setHaptics } from "../lib/mobile.js";
import { getPrefs, setPref, TEXT_SIZES } from "../lib/prefs.js";
import { CAN_TRANSLITERATE } from "../lib/transliterate.js";
import { AvatarRing } from "./ProfileMenu.jsx";

const SECTIONS = [
  ["profile", UserRound, "Profile"],
  ["learning", GraduationCap, "Learning"],
  ["display", MonitorSmartphone, "Display & sound"],
  ["privacy", ShieldCheck, "Privacy & account"],
];

function Toggle({ label, hint, checked, onChange }) {
  return (
    <div className="setting-row">
      <div>
        <span className="setting-label">{label}</span>
        {hint && <span className="hint">{hint}</span>}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
        <span />
      </button>
    </div>
  );
}

function Choice({ label, hint, options, value, onChange }) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="choice" role="radiogroup" aria-label={label}>
        {options.map(([key, text]) => (
          <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => onChange(key)}>{text}</button>
        ))}
      </div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

function ProfileSection({ save }) {
  const { t, user } = useApp();
  const registered = user && !user.is_guest;
  const [name, setName] = useState(user?.name || "");
  const initial = registered ? user.name.trim().charAt(0).toUpperCase() : "G";
  const saveName = () => { if (registered && name.trim() && name.trim() !== user.name) save({ name: name.trim() }); };
  return (
    <div className="settings-grid">
      <div className="field avatar-field">
        <span className="label">Profile colour</span>
        <div className="avatar-picker">
          <AvatarRing progress={user?.progress ?? 0} initial={initial} color={user?.avatar_color} />
          <div className="swatches-row" role="radiogroup" aria-label="Profile colour">
            <button type="button" role="radio" aria-checked={!user?.avatar_color} aria-label="Default" className="swatch default"
              onClick={() => save({ avatar_color: null })} />
            {Object.entries(AVATAR_COLORS).map(([key, colour]) => (
              <button key={key} type="button" role="radio" aria-checked={user?.avatar_color === key} aria-label={key}
                className="swatch" style={{ background: colour }} onClick={() => save({ avatar_color: key })}>
                {user?.avatar_color === key && <Check size={13} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="field">
        <label className="label" htmlFor="set-name">{t("name")}</label>
        {registered
          ? <input className="input" id="set-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)}
              onBlur={saveName} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />
          : <p className="hint" style={{ margin: 0 }}>Create a free account to set your name and keep your progress on any device.</p>}
      </div>
      <div className="field">
        <label className="label" htmlFor="set-grade">{t("class_grade")}</label>
        <select className="select" id="set-grade" value={user?.grade ?? ""}
          onChange={(e) => save({ grade: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Not specified</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>Class {g}</option>)}
        </select>
        <span className="hint">TatvAI explains at this level.</span>
      </div>
      {registered && (
        <div className="field">
          <span className="label">{t("email")}</span>
          <p className="setting-value">{user.email}</p>
          {user.top_role && <span className="tag" style={{ borderColor: user.top_role.color, color: user.top_role.color }}>{user.top_role.name}</span>}
        </div>
      )}
    </div>
  );
}

function LearningSection({ save, prefs, updatePref }) {
  const { t, app, user, lang, setLang, script, setScript, languageInfo } = useApp();
  return (
    <div className="settings-grid">
      <div className="field">
        <label className="label" htmlFor="set-language"><Languages size={14} /> {t("language")}</label>
        <select className="select" id="set-language" value={lang} onChange={(e) => setLang(e.target.value)}>
          {app.languages.map((l) => <option key={l.code} value={l.code}>{l.native}{l.code !== "en" ? ` (${l.name})` : ""}</option>)}
        </select>
        <span className="hint">For the app, TatvAI's answers and assessments.</span>
      </div>
      {CAN_TRANSLITERATE.has(lang) ? (
        <Choice label="Write the interface in" value={script} onChange={setScript}
          options={[["native", `${translate(lang, "nav_overview")} · ${languageInfo().native}`],
            ["latin", `${translate(lang, "nav_overview", {}, true)} · English letters`]]} />
      ) : <div />}
      <div className="field">
        <label className="label" htmlFor="set-goal">Daily learning goal</label>
        <select className="select" id="set-goal" value={user?.daily_goal ?? 5} onChange={(e) => save({ daily_goal: Number(e.target.value) })}>
          {/* The person's own goal is listed even when it isn't one of the usual steps (a 6 stays 6). */}
          {[...new Set([1, 2, 3, 5, 8, 10, 15, 20, 30, user?.daily_goal ?? 5])].sort((a, b) => a - b)
            .map((n) => <option key={n} value={n}>{n} activit{n === 1 ? "y" : "ies"} a day</option>)}
        </select>
        <span className="hint">Questions and finished assessments count.</span>
      </div>
      <Choice label="TatvAI's answers" value={user?.answer_style || "balanced"} onChange={(value) => save({ answer_style: value })}
        options={[["short", "Short"], ["balanced", "Balanced"], ["detailed", "Detailed"]]}
        hint="Asking for more or less in a question still works." />
      <Toggle label="Read answers aloud" hint="TatvAI speaks each new answer as it arrives."
        checked={prefs.autoRead} onChange={(on) => updatePref("autoRead", on)} />
    </div>
  );
}

function DisplaySection({ prefs, updatePref }) {
  const { sound, setSound } = useApp();
  const [haptics, setHapticsState] = useState(hapticsOn);
  return (
    <div className="settings-grid">
      <Choice label="Text size" value={prefs.textSize} onChange={(value) => updatePref("textSize", value)}
        options={TEXT_SIZES.map((size) => [size, { small: "Small", normal: "Normal", large: "Large", larger: "Larger" }[size]])} />
      <Toggle label="Reduce motion" hint="Fewer animations and no confetti."
        checked={prefs.reduceMotion} onChange={(on) => updatePref("reduceMotion", on)} />
      <Toggle label="Celebration sounds" hint="A chime for achievements and level-ups." checked={sound} onChange={setSound} />
      <Toggle label="To-do reminders" hint="Once a day, what's due today or overdue."
        checked={prefs.reminders} onChange={(on) => updatePref("reminders", on)} />
      {canVibrate && (
        <Toggle label="Vibration" hint="A buzz for answers and achievements." checked={haptics}
          onChange={(on) => { setHaptics(on); setHapticsState(on); }} />
      )}
      <p className="hint settings-note">The colour theme is at the bottom of the menu. Display and sound settings apply to this device.</p>
    </div>
  );
}

function PrivacySection({ save, onDone, onFeedback }) {
  const { t, user, signOut, notify } = useApp();
  const registered = user && !user.is_guest;
  const [confirmClear, setConfirmClear] = useState(false);
  const [password, setPassword] = useState({ current: "", next: "" });
  const [passwordError, setPasswordError] = useState("");

  const clearChats = async () => {
    try {
      const { deleted } = await api("/api/conversations", { method: "DELETE" });
      notify(deleted ? `Deleted ${deleted} chat${deleted === 1 ? "" : "s"}` : "There were no chats to delete", { kind: "success" });
    } catch (err) {
      notify(err.message, { kind: "error" });
    }
    setConfirmClear(false);
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordError("");
    try {
      await api("/api/me/password", { method: "POST", body: { current: password.current, new: password.next } });
      setPassword({ current: "", next: "" });
      notify("Password changed", { kind: "success" });
    } catch (err) {
      setPasswordError(err.message);
    }
  };

  return (
    <div className="settings-grid">
      {registered && (
        <Toggle label={t("show_leaderboard")} hint="Others in your class see your name and weekly XP."
          checked={user.leaderboard} onChange={(on) => save({ leaderboard: on })} />
      )}
      <div className="setting-row">
        <div><span className="setting-label">Progress report</span><span className="hint">Level, activity and results in PDF, Word, Markdown or PNG.</span></div>
        <ExportMenu kind="report" label="Export" className="btn btn-secondary btn-sm" />
      </div>
      <div className="setting-row">
        <div><span className="setting-label">TatvAI chat history</span><span className="hint">Deletes every chat. Progress and XP stay.</span></div>
        {confirmClear ? (
          <span className="confirm-pair">
            <button type="button" className="btn btn-danger btn-sm" onClick={clearChats}><Trash2 size={14} /> Delete all</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmClear(false)}>{t("cancel")}</button>
          </span>
        ) : <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmClear(true)}><Trash2 size={14} /> Clear</button>}
      </div>
      {registered && (
        <form className="field password-form" onSubmit={changePassword}>
          <span className="label"><KeyRound size={14} /> Change password</span>
          <div className="password-row">
            <input className="input" type="password" autoComplete="current-password" placeholder="Current password" aria-label="Current password"
              value={password.current} onChange={(e) => setPassword((p) => ({ ...p, current: e.target.value }))} />
            <input className="input" type="password" autoComplete="new-password" placeholder="New password (8+ characters)" aria-label="New password"
              minLength={8} value={password.next} onChange={(e) => setPassword((p) => ({ ...p, next: e.target.value }))} />
            <button className="btn btn-sm" type="submit" disabled={!password.current || password.next.length < 8}>Change</button>
          </div>
          {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
        </form>
      )}
      <div className="setting-row actions-row">
        {onFeedback && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { onDone(); onFeedback(); }}>
            <MessageSquareText size={15} /> Send feedback
          </button>
        )}
        {registered && (
          <button type="button" className="btn btn-ghost btn-sm danger-text"
            onClick={async () => { await signOut(); notify("Signed out"); onDone(); }}>
            <LogOut size={15} /> {t("sign_out")}
          </button>
        )}
      </div>
    </div>
  );
}

export default function Settings({ onDone, onFeedback }) {
  const { setUser, notify } = useApp();
  const [section, setSection] = useState("profile");
  const [status, setStatus] = useState("");
  const [prefs, setPrefs] = useState(getPrefs);

  useEffect(() => {
    const sync = () => setPrefs(getPrefs());
    window.addEventListener("tatvax-prefs", sync);
    return () => window.removeEventListener("tatvax-prefs", sync);
  }, []);

  useEffect(() => {
    if (status !== "saved") return undefined;
    const timer = setTimeout(() => setStatus(""), 1800);
    return () => clearTimeout(timer);
  }, [status]);

  const save = async (body) => {
    setStatus("saving");
    try {
      const res = await api("/api/me", { method: "PATCH", body });
      setUser(res.user);
      setStatus("saved");
    } catch (err) {
      setStatus("");
      notify(err.message, { kind: "error" });
    }
  };
  const updatePref = (name, value) => { setPref(name, value); setStatus("saved"); };

  return (
    <div className="settings">
      <nav className="settings-nav" role="tablist" aria-label="Settings sections">
        {SECTIONS.map(([key, Icon, label]) => (
          <button key={key} type="button" role="tab" aria-selected={section === key} onClick={() => setSection(key)}>
            <Icon size={16} aria-hidden="true" /> <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="settings-panel" role="tabpanel" aria-label={SECTIONS.find(([key]) => key === section)[2]}>
        {section === "profile" && <ProfileSection save={save} />}
        {section === "learning" && <LearningSection save={save} prefs={prefs} updatePref={updatePref} />}
        {section === "display" && <DisplaySection prefs={prefs} updatePref={updatePref} />}
        {section === "privacy" && <PrivacySection save={save} onDone={onDone} onFeedback={onFeedback} />}
      </div>
      <div className="settings-footer">
        <span className="hint" role="status">
          {status === "saving" ? "Saving…" : status === "saved" ? <><Check size={13} aria-hidden="true" /> Saved</> : "Changes save as you make them."}
        </span>
        <button type="button" className="btn btn-sm" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}

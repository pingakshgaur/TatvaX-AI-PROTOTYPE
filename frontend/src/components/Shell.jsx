import {
  BookOpen, Brain, ClipboardCheck, ClipboardList, Languages, LayoutGrid, Library, ListChecks, Menu, MessageSquareText, ShieldCheck, Smartphone, Sparkles,
} from "lucide-react";
import { createContext, Suspense, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { useApp } from "../context/AppContext.jsx";
import { api } from "../lib/api.js";
import { schoolToday } from "../lib/format.js";
import { useIsPhone, useSwipe, vibrate, watchKeyboard } from "../lib/mobile.js";
import { getPrefs } from "../lib/prefs.js";
import { stopSpeaking } from "../lib/voice.js";
import Celebration from "./Celebration.jsx";
import DemoBar from "./DemoBar.jsx";
import { AccountDialog, FeedbackDialog } from "./Dialogs.jsx";
import MobileNav from "./MobileNav.jsx";
import PhoneDialog from "./PhoneDialog.jsx";
import ProfileMenu from "./ProfileMenu.jsx";
import ThemeSwitch from "./ThemeSwitch.jsx";
import { Loading, Toasts } from "./ui.jsx";

const ShellContext = createContext(null);

export function useShell() {
  return useContext(ShellContext);
}

// Pages declare their breadcrumb trail: [{ label, to? }, ...]
export function useCrumbs(crumbs) {
  const { setCrumbs } = useShell();
  const key = JSON.stringify(crumbs);
  useEffect(() => { setCrumbs(JSON.parse(key)); }, [key, setCrumbs]);
}

// Small counts next to sidebar links: review cards due, unfinished assignments, to-dos due today or overdue.
function useCounts(user, version, path) {
  const [counts, setCounts] = useState({ review: 0, assignments: 0, todos: 0 });
  useEffect(() => {
    if (!user) { setCounts({ review: 0, assignments: 0, todos: 0 }); return undefined; }
    let live = true;
    Promise.all([
      api("/api/review").then((r) => r.summary.due).catch(() => 0),
      user.is_guest ? 0 : api("/api/assignments").then((r) => r.assignments.filter((a) => a.status.state !== "done").length).catch(() => 0),
      api("/api/todos/summary").then((r) => r.today + r.overdue).catch(() => 0),
    ]).then(([review, assignments, todos]) => live && setCounts({ review, assignments, todos }));
    return () => { live = false; };
  }, [user?.id, user?.is_guest, version, path]); // eslint-disable-line react-hooks/exhaustive-deps
  return counts;
}

function Sidebar({ open, counts, onNavigate, onPhone, onFeedback }) {
  const { t, user, app } = useApp();
  const location = useLocation();
  const learnActive = location.pathname.startsWith("/learn") || location.pathname === "/subjects";
  const link = (to, Icon, label, color, { end = false, active, badge } = {}) => (
    <NavLink to={to} end={end} onClick={onNavigate} style={{ "--nav-color": color }}
      className={({ isActive }) => `nav-link${(active ?? isActive) ? " active" : ""}`}>
      <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
      {badge > 0 && <span className="nav-badge" aria-label={`${badge} waiting`}>{badge > 99 ? "99+" : badge}</span>}
    </NavLink>
  );

  return (
    <aside id="primary-nav" className={`sidebar${open ? " open" : ""}`} aria-label="Primary">
      <Link to="/" className="sidebar-brand" onClick={onNavigate}>
        <span className="brand-mark" aria-hidden="true">त</span>
        <span className="brand-name">TatvaX</span>
        <span className="brand-version">v{app.version}</span>
      </Link>
      <nav className="sidebar-nav">
        <div className="nav-group">
          <span className="eyebrow">{t("group_learn")}</span>
          {link("/", LayoutGrid, t("nav_overview"), "var(--c-teal)", { end: true })}
          {link("/subjects", Library, t("nav_subjects"), "var(--c-indigo)", { active: learnActive })}
          {link("/tatvai", Sparkles, t("nav_helpdesk"), "var(--c-plum)")}
          {user && !user.is_guest && !user.staff
            && link("/assignments", ClipboardList, t("nav_assignments"), "var(--c-saffron)", { badge: counts.assignments })}
        </div>
        <div className="nav-group">
          <span className="eyebrow">{t("group_practice")}</span>
          {link("/assessments", ClipboardCheck, t("nav_quiz"), "var(--c-coral)")}
          {link("/review", Brain, t("nav_review"), "var(--c-plum)", { badge: counts.review })}
          {link("/notes", BookOpen, t("nav_library"), "var(--c-saffron)")}
          {link("/translate", Languages, t("nav_translate"), "var(--c-leaf)")}
          {link("/todos", ListChecks, t("nav_todos"), "var(--c-indigo)", { badge: counts.todos })}
        </div>
        {user?.staff && (
          <div className="nav-group">
            <span className="eyebrow">{t("group_admin")}</span>
            {link("/teacher", ShieldCheck, t("nav_teacher"), "var(--c-teal)")}
          </div>
        )}
      </nav>
      {app.lan_mode && !app.demo && (
        <button type="button" className="nav-link sidebar-phone" style={{ "--nav-color": "var(--c-leaf)" }} onClick={() => { onNavigate(); onPhone(); }}>
          <Smartphone size={17} strokeWidth={1.75} aria-hidden="true" />
          <span>{t("on_your_phone")}</span>
        </button>
      )}
      <button type="button" className="nav-link sidebar-phone" style={{ "--nav-color": "var(--c-coral)" }} onClick={() => { onNavigate(); onFeedback(); }}>
        <MessageSquareText size={17} strokeWidth={1.75} aria-hidden="true" />
        <span>{t("feedback")}</span>
      </button>
      <ThemeSwitch />
    </aside>
  );
}

export default function Shell() {
  const { t, app, online, progressVersion } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [crumbs, setCrumbsState] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState(null); // { name, tab }
  const isPhone = useIsPhone();
  const shellRef = useRef(null);

  const setCrumbs = useCallback((next) => setCrumbsState(next), []);
  const openAccount = useCallback((tab) => setDialog({ name: "account", tab }), []);
  const openFeedback = useCallback(() => setDialog({ name: "feedback" }), []);
  const openPhone = useCallback(() => setDialog({ name: "phone" }), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  useEffect(() => watchKeyboard(), []);

  // Touch screens: swipe in from the left edge to open the navigation drawer, swipe left to close it.
  useSwipe(shellRef, (direction, startX) => {
    if (direction === "right" && !menuOpen && startX < 28) { vibrate("tap"); setMenuOpen(true); }
    else if (direction === "left" && menuOpen) setMenuOpen(false);
  });

  // The drawer is a modal on small screens: Escape closes it and the page behind can't scroll.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("drawer-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("drawer-open");
    };
  }, [menuOpen]);

  useEffect(() => {
    stopSpeaking();
    setMenuOpen(false);
  }, [location.pathname]);

  // Once a day, remind the learner about to-dos that are due today or overdue.
  const { notify, user } = useApp();
  const counts = useCounts(user, progressVersion, location.pathname);
  useEffect(() => {
    if (!user || !getPrefs().reminders) return; // Settings > Display & sound > Reminders
    const day = schoolToday();
    try { if (localStorage.getItem("tatvax.reminded") === day) return; } catch { return; }
    api("/api/todos/summary").then((s) => {
      const due = s.today + s.overdue;
      try { localStorage.setItem("tatvax.reminded", day); } catch { /* storage unavailable */ }
      if (!due) return;
      notify(`${due} task${due === 1 ? " is" : "s are"} due${s.overdue ? ` (${s.overdue} overdue)` : " today"}`, {
        detail: s.next[0]?.title, duration: 8000, action: { label: "Open list", onClick: () => navigate("/todos") },
      });
    }).catch(() => {});
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        navigate("/translate");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navigate]);

  const fullBleed = location.pathname.startsWith("/learn") || location.pathname.startsWith("/tatvai");

  return (
    <ShellContext.Provider value={{ setCrumbs, openAccount, openFeedback, openPhone }}>
      <a className="skip-link" href="#main">Skip to content</a>
      <div className={`shell${fullBleed ? " full-bleed" : ""}`} ref={shellRef}>
        <Sidebar open={menuOpen} counts={counts} onNavigate={() => setMenuOpen(false)} onPhone={openPhone} onFeedback={openFeedback} />
        {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
        <div className={`main-column${app.demo ? " has-demo" : ""}`}>
          <header className="topbar">
            <button className="icon-btn menu-button" type="button" aria-label="Open navigation" aria-expanded={menuOpen}
              aria-controls="primary-nav" onClick={() => setMenuOpen(true)}><Menu size={18} /></button>
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <Link to="/">TatvaX</Link>
              {crumbs.map((crumb, i) => (
                <span key={i} style={{ display: "contents" }}>
                  <span aria-hidden="true">/</span>
                  {crumb.to && i < crumbs.length - 1
                    ? <Link to={crumb.to}>{crumb.label}</Link>
                    : <span className="current" aria-current={i === crumbs.length - 1 ? "page" : undefined}>{crumb.label}</span>}
                </span>
              ))}
            </nav>
            <div className="topbar-actions">
              <span className={`status-indicator${app.ai_enabled && online ? " online" : ""}`}
                title={app.ai_enabled ? (app.ai_locked ? "AI Companion online" : `Model: ${app.ai_model}`) : "Answers come from the study notes"}>
                <span className="dot" aria-hidden="true" />
                <span className="label">{app.ai_enabled ? t("ai_online") : t("ai_offline")}</span>
              </span>
              <ProfileMenu onAccount={openAccount} onPhone={openPhone} onFeedback={openFeedback} />
            </div>
          </header>
          {app.demo && <DemoBar />}
          {!online && <div className="offline-bar" role="status">{t("offline")}</div>}
          <main id="main" tabIndex={-1} className={fullBleed ? "" : "page"}>
            <div className={fullBleed ? "" : "page-enter"} key={`${user?.id ?? "guest"}-${fullBleed ? "chat" : location.pathname}`}>
              <Suspense fallback={<Loading />}><Outlet /></Suspense>
            </div>
          </main>
        </div>
      </div>
      {isPhone && <MobileNav counts={counts} menuOpen={menuOpen} onMore={() => setMenuOpen((open) => !open)} />}
      <AccountDialog open={dialog?.name === "account"} initialTab={dialog?.tab} onClose={closeDialog} onFeedback={openFeedback} />
      <FeedbackDialog open={dialog?.name === "feedback"} onClose={closeDialog} />
      {app.lan_mode && !app.demo && <PhoneDialog open={dialog?.name === "phone"} onClose={closeDialog} />}
      <Toasts />
      <Celebration />
    </ShellContext.Provider>
  );
}

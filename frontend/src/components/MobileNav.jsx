// Phones: a tab bar along the bottom edge, within reach of a thumb, for the places learners go
// most. "More" opens the full navigation drawer.
import { ClipboardCheck, LayoutGrid, Library, Menu, Sparkles } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";

import { useApp } from "../context/AppContext.jsx";
import { vibrate } from "../lib/mobile.js";

export default function MobileNav({ counts, menuOpen, onMore }) {
  const { t } = useApp();
  const { pathname } = useLocation();
  const practice = counts.review + counts.assignments;
  const tabs = [
    { to: "/", Icon: LayoutGrid, label: t("nav_overview"), active: pathname === "/" },
    { to: "/subjects", Icon: Library, label: t("nav_subjects"), active: pathname === "/subjects" || pathname.startsWith("/learn") },
    { to: "/tatvai", Icon: Sparkles, label: "TatvAI", active: pathname.startsWith("/tatvai") },
    { to: "/assessments", Icon: ClipboardCheck, label: t("nav_quiz"), badge: practice,
      active: pathname.startsWith("/assessments") || pathname === "/review" || pathname === "/assignments" },
  ];

  return (
    <nav className="mobile-nav" aria-label="Main">
      {tabs.map(({ to, Icon, label, active, badge }) => (
        <NavLink key={to} to={to} className={`mobile-tab${active ? " active" : ""}`} aria-current={active ? "page" : undefined}
          onClick={() => vibrate("tap")}>
          <span className="mobile-tab-icon">
            <Icon size={21} strokeWidth={active ? 2.1 : 1.75} aria-hidden="true" />
            {badge > 0 && <span className="mobile-tab-badge" aria-label={`${badge} waiting`}>{badge > 99 ? "99+" : badge}</span>}
          </span>
          <span className="mobile-tab-label">{label}</span>
        </NavLink>
      ))}
      <button type="button" className={`mobile-tab${menuOpen ? " active" : ""}`} aria-expanded={menuOpen} aria-label="More: all pages and settings"
        onClick={() => { vibrate("tap"); onMore(); }}>
        <span className="mobile-tab-icon">
          <Menu size={21} strokeWidth={1.75} aria-hidden="true" />
          {counts.todos > 0 && <span className="mobile-tab-badge" aria-hidden="true">{counts.todos > 99 ? "99+" : counts.todos}</span>}
        </span>
        <span className="mobile-tab-label">{t("nav_more")}</span>
      </button>
    </nav>
  );
}

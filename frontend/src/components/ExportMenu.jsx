// Compact same-page Export dropdown: downloads watermarked PDF, Word (.doc), Markdown (.md),
// or PNG image card directly without opening a print tab.
import { ChevronDown, FileCode2, FileDown, FileImage, FileText, FileType2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useApp } from "../context/AppContext.jsx";
import { exportDocument } from "../lib/exportDoc.js";

const FORMATS = [
  { id: "pdf", label: "PDF Document", ext: ".pdf", Icon: FileText },
  { id: "doc", label: "Word Document", ext: ".doc", Icon: FileType2 },
  { id: "md", label: "Markdown", ext: ".md", Icon: FileCode2 },
  { id: "png", label: "Image Card", ext: ".png", Icon: FileImage },
];

export default function ExportMenu({
  kind,
  slug,
  id,
  label = "Export",
  className = "btn btn-secondary",
  compact = false,
  align = "right",
}) {
  const { notify } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const run = async (fmt) => {
    setBusy(fmt);
    try {
      await exportDocument(kind, fmt, { slug, id });
      setOpen(false);
      notify(`Exported as ${fmt.toUpperCase()}`, { kind: "success" });
    } catch (err) {
      notify(err.message || "Export failed", { kind: "error" });
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="export-wrap" ref={ref}>
      <button
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        disabled={Boolean(busy)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        {busy ? <span className="spinner" aria-hidden="true" /> : <FileDown size={15} />}
        {!compact && (
          <>
            <span>{label}</span>
            <ChevronDown size={13} aria-hidden="true" />
          </>
        )}
      </button>

      {open && (
        <div className={`export-menu${align === "left" ? " align-left" : ""}`} role="menu" aria-label="Export format">
          <div className="export-menu-head">Download format</div>
          {FORMATS.map(({ id: fid, label: flabel, ext, Icon }) => (
            <button
              key={fid}
              type="button"
              role="menuitem"
              className="export-menu-item"
              disabled={Boolean(busy)}
              onClick={() => run(fid)}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{flabel}</span>
              <span className="export-ext">{busy === fid ? "…" : ext}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

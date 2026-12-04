// Client-side multi-format exporter (PDF, Word .doc, Markdown .md, PNG image card).
// Every exported file downloads directly on the same page (no new tab / Ctrl+P) and embeds
// TatvaX AI + deployment URL watermarks.

import { api } from "./api.js";

export const WATERMARK_BRAND = "TatvaX AI";
export const WATERMARK_URL = "https://tatvax.vercel.app";
export const WATERMARK_TEXT = `${WATERMARK_BRAND} · ${WATERMARK_URL}`;

const LETTERS = ["A", "B", "C", "D"];

function safeSlug(text) {
  return String(text || "tatvax-export")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "tatvax-export";
}

function stripMd(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```[^\n]*\n?|\n?```/g, ""))
    .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
    .replace(/\$([^$\n]+)\$/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function escHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// --------------------------------------------------------------------------- data loaders

async function loadExportPayload(kind, { slug, id } = {}) {
  const today = new Date().toISOString().slice(0, 10);

  if (kind === "notes") {
    const { document: doc } = await api(`/api/library/${encodeURIComponent(slug)}`);
    const lines = doc.body.split("\n");
    const blocks = [];
    let current = { heading: doc.title, lines: [] };
    for (const line of lines) {
      const m = line.match(/^#{1,3}\s+(.*)/);
      if (m) {
        if (current.lines.length) blocks.push(current);
        current = { heading: m[1].trim(), lines: [] };
      } else {
        current.lines.push(line);
      }
    }
    if (current.lines.length) blocks.push(current);
    return {
      filename: `${safeSlug(doc.slug || doc.title)}-notes`,
      title: doc.title,
      subtitle: doc.description || "Study Notes",
      meta: `TatvaX Study Notes · Exported ${today}`,
      kpis: [
        { label: "Document", value: doc.title },
        { label: "Sections", value: String(blocks.length) },
        { label: "Exported", value: today },
      ],
      sections: blocks.map((b) => ({
        heading: b.heading,
        body: stripMd(b.lines.join("\n")),
      })).filter((b) => b.body),
      markdown: `# ${doc.title}\n\n${doc.description ? `_${doc.description}_\n\n` : ""}${doc.body.trim()}`,
    };
  }

  if (kind === "assessment") {
    const { quiz } = await api(`/api/quiz/${id}`);
    const done = Boolean(quiz.completed_at);
    const pct = done && quiz.total ? Math.round((100 * quiz.score) / quiz.total) : null;
    const title = quiz.subject_title || quiz.subject || "Assessment";
    const sections = (quiz.questions || []).map((q, idx) => {
      const chosen = quiz.answers?.[String(idx)];
      const opts = (q.options || []).map((o, oi) => {
        const mark = done
          ? (oi === q.answer_index ? " [Correct]" : oi === chosen ? " [Your choice]" : "")
          : "";
        return `  ${LETTERS[oi]}. ${stripMd(o)}${mark}`;
      }).join("\n");
      const exp = done && q.explanation ? `\nExplanation: ${stripMd(q.explanation)}` : "";
      return {
        heading: `Question ${idx + 1}: ${stripMd(q.question)}`,
        body: `${opts}${exp}`,
      };
    });
    const mdLines = [
      `# ${title} — Assessment ${done ? "Report" : "Paper"}`,
      "",
      `- **Mode:** ${quiz.mode} · **Difficulty:** ${quiz.difficulty} · **Questions:** ${quiz.total}`,
      ...(done ? [`- **Score:** ${quiz.score}/${quiz.total} (${pct}%)`] : []),
      "",
      ...sections.flatMap((s) => [`### ${s.heading}`, "", s.body, ""]),
    ];
    return {
      filename: `${safeSlug(title)}-assessment-${quiz.id}`,
      title: `${title} — Assessment ${done ? "Report" : "Paper"}`,
      subtitle: quiz.topic ? `Topic: ${quiz.topic}` : `${quiz.mode} mode · ${quiz.difficulty} difficulty`,
      meta: `Assessment #${quiz.id} · ${done ? `Score ${quiz.score}/${quiz.total} (${pct}%)` : "Question Paper"} · ${today}`,
      kpis: [
        { label: "Score", value: done ? `${quiz.score}/${quiz.total} (${pct}%)` : `${quiz.total} Qs` },
        { label: "Mode", value: String(quiz.mode || "practice") },
        { label: "Difficulty", value: String(quiz.difficulty || "medium") },
      ],
      sections,
      markdown: mdLines.join("\n"),
    };
  }

  // kind === "report" | "student-report"
  const endpoint = kind === "student-report" ? `/api/admin/students/${id}/report` : "/api/report";
  const { report: r } = await api(endpoint);
  const studentName = r.student?.name || "Learner";
  const grade = r.student?.grade ? `Class ${r.student.grade}` : "No class set";
  const subjectLines = (r.subjects || []).map((s) =>
    `${s.title}: ${s.questions} questions · ${s.assessments} assessments · Avg ${s.average ?? "—"}% · ${s.to_review} to review`,
  );
  const recentLines = (r.recent || []).map((q) =>
    `${q.subject}${q.topic ? ` (${q.topic})` : ""}: ${q.score}/${q.total} (${Math.round((100 * q.score) / Math.max(q.total, 1))}%) — ${String(q.completed_at || "").slice(0, 10)}`,
  );
  const badgeLines = (r.badges || []).map((b) => `${b.name} (${b.rarity}) — ${b.description}`);
  const sections = [
    {
      heading: "30-Day Summary",
      body: [
        `Level ${r.level} (${r.xp} XP) · Current streak: ${r.streak?.current ?? 0} days (Best: ${r.streak?.best ?? 0})`,
        `Questions asked: ${r.totals?.questions ?? 0} · Assessments finished: ${r.totals?.assessments ?? 0} · Average score: ${r.totals?.average ?? "—"}%`,
        `Active days (last 30d): ${r.totals?.active_days ?? 0} · Review deck: ${r.review?.due ?? 0} due, ${r.review?.mastered ?? 0} mastered`,
        ...(r.strongest ? [`Strongest subject: ${r.strongest}`] : []),
        ...(r.needs_work ? [`Needs extra practice: ${r.needs_work}`] : []),
      ].join("\n"),
    },
    ...(subjectLines.length ? [{ heading: "Performance by Subject", body: subjectLines.join("\n") }] : []),
    ...(recentLines.length ? [{ heading: "Recent Assessments", body: recentLines.join("\n") }] : []),
    ...(badgeLines.length ? [{ heading: `Achievements (${r.badges.length}/${r.badges_total})`, body: badgeLines.join("\n") }] : []),
  ];
  const mdLines = [
    `# Progress Report — ${studentName}`,
    "",
    `_${grade} · Generated ${r.generated || today}_`,
    "",
    ...sections.flatMap((s) => [`## ${s.heading}`, "", ...s.body.split("\n").map((l) => `- ${l}`), ""]),
  ];
  return {
    filename: `${safeSlug(studentName)}-progress-report`,
    title: `Progress Report — ${studentName}`,
    subtitle: `${grade} · Level ${r.level} · ${r.xp} XP`,
    meta: `Generated ${r.generated || today} · ${studentName} (${grade})`,
    kpis: [
      { label: "Level / XP", value: `LV ${r.level} (${r.xp} XP)` },
      { label: "Avg Score", value: r.totals?.average != null ? `${r.totals.average}%` : "—" },
      { label: "Questions", value: String(r.totals?.questions ?? 0) },
      { label: "Streak", value: `${r.streak?.current ?? 0} days` },
    ],
    sections,
    markdown: mdLines.join("\n"),
  };
}

// --------------------------------------------------------------------------- format writers

async function downloadPdf(payload) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxW = pageW - margin * 2;
  let y = 58;

  const ensureSpace = (needed) => {
    if (y + needed > pageH - 58) {
      doc.addPage();
      y = 58;
    }
  };

  // Header band
  doc.setFillColor(15, 90, 87);
  doc.rect(0, 0, pageW, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(WATERMARK_BRAND, margin, 19);
  doc.setFont("helvetica", "normal");
  doc.text(WATERMARK_URL, pageW - margin, 19, { align: "right" });

  // Title block
  doc.setTextColor(21, 25, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(payload.title, maxW);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 22 + 4;

  doc.setTextColor(90, 100, 110);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(payload.meta, margin, y);
  y += 18;

  doc.setDrawColor(210, 215, 212);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  // Sections
  for (const sec of payload.sections) {
    ensureSpace(36);
    doc.setTextColor(15, 90, 87);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    const hLines = doc.splitTextToSize(sec.heading, maxW);
    doc.text(hLines, margin, y);
    y += hLines.length * 15 + 4;

    doc.setTextColor(30, 35, 40);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    for (const para of sec.body.split("\n")) {
      const wrapped = doc.splitTextToSize(para || " ", maxW);
      ensureSpace(wrapped.length * 14 + 4);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 14 + 2;
    }
    y += 10;
  }

  // Subtle corner logo + watermark in the bottom edge of every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(225, 229, 226);
    doc.line(margin, pageH - 40, pageW - margin, pageH - 40);

    // Subtle low-opacity TatvaX logo badge in bottom-left corner
    doc.setFillColor(155, 190, 188);
    doc.roundedRect(margin, pageH - 31, 14, 14, 2.5, 2.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("T", margin + 7, pageH - 21, { align: "center" });

    doc.setTextColor(150, 158, 165);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(WATERMARK_TEXT, margin + 20, pageH - 21);
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 21, { align: "right" });
  }

  doc.save(`${payload.filename}.pdf`);
}

function downloadDoc(payload) {
  const sectionsHtml = payload.sections.map((s) => `
    <h2 style="color:#0f5a57;border-bottom:1px solid #d9e2e0;padding-bottom:4px;margin-top:20px;">${escHtml(s.heading)}</h2>
    <p style="white-space:pre-line;line-height:1.6;color:#1e2328;">${escHtml(s.body)}</p>
  `).join("");
  const html = `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="en">
<head><meta charset="utf-8"><title>${escHtml(payload.title)}</title></head>
<body style="font-family:Calibri,Arial,sans-serif;max-width:740px;margin:24px auto;color:#15191e;">
  <div style="background:#0f5a57;color:#ffffff;padding:10px 16px;font-size:12px;">
    <strong>${escHtml(WATERMARK_BRAND)}</strong> &nbsp;|&nbsp; ${escHtml(WATERMARK_URL)}
  </div>
  <h1 style="margin:18px 0 4px;">${escHtml(payload.title)}</h1>
  <p style="color:#5c6670;font-size:13px;margin-top:0;">${escHtml(payload.meta)}</p>
  ${sectionsHtml}
  <hr style="border:none;border-top:1px solid #e2e7e5;margin-top:28px;" />
  <p style="text-align:right;color:#8c969f;font-size:11px;opacity:0.75;">
    <span style="display:inline-block;background:#0f5a57;color:#fff;padding:1px 6px;border-radius:3px;font-weight:bold;margin-right:6px;">त</span>
    ${escHtml(WATERMARK_TEXT)}
  </p>
</body></html>`;
  triggerDownload(new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" }), `${payload.filename}.doc`);
}

function downloadMarkdown(payload) {
  const content = [
    `> **${WATERMARK_BRAND}** · ${WATERMARK_URL}`,
    "",
    payload.markdown,
    "",
    "---",
    `_Exported from ${WATERMARK_TEXT}_`,
    "",
  ].join("\n");
  triggerDownload(new Blob([content], { type: "text/markdown;charset=utf-8" }), `${payload.filename}.md`);
}

async function downloadPng(payload) {
  const width = 1080;
  const pad = 64;
  const cardLines = [];
  for (const sec of payload.sections.slice(0, 6)) {
    cardLines.push({ kind: "h", text: sec.heading.slice(0, 88) });
    for (const line of sec.body.split("\n").slice(0, 4)) {
      if (line.trim()) cardLines.push({ kind: "p", text: line.trim().slice(0, 96) });
    }
  }
  const height = Math.max(760, 320 + cardLines.length * 28 + 90);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Paper background
  ctx.fillStyle = "#f5f3ee";
  ctx.fillRect(0, 0, width, height);

  // Top brand strip
  ctx.fillStyle = "#0f5a57";
  ctx.fillRect(0, 0, width, 64);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(WATERMARK_BRAND, pad, 40);
  ctx.font = "500 17px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(WATERMARK_URL, width - pad, 40);
  ctx.textAlign = "left";

  // Title & meta
  let y = 122;
  ctx.fillStyle = "#15191e";
  ctx.font = "700 34px Georgia, serif";
  ctx.fillText(payload.title.slice(0, 56), pad, y);
  y += 34;
  ctx.fillStyle = "#5c6670";
  ctx.font = "400 18px system-ui, -apple-system, sans-serif";
  ctx.fillText(payload.meta, pad, y);
  y += 36;

  // KPI strip
  if (payload.kpis?.length) {
    const gap = 16;
    const cols = payload.kpis.length;
    const boxW = (width - pad * 2 - gap * (cols - 1)) / cols;
    payload.kpis.forEach((k, i) => {
      const bx = pad + i * (boxW + gap);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(bx, y, boxW, 74);
      ctx.strokeStyle = "#d9dedb";
      ctx.strokeRect(bx, y, boxW, 74);
      ctx.fillStyle = "#6c7680";
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(k.label.toUpperCase(), bx + 14, y + 24);
      ctx.fillStyle = "#0f5a57";
      ctx.font = "700 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(String(k.value).slice(0, 18), bx + 14, y + 54);
    });
    y += 106;
  }

  // Highlights
  for (const item of cardLines) {
    if (y > height - 80) break;
    if (item.kind === "h") {
      y += 8;
      ctx.fillStyle = "#0f5a57";
      ctx.font = "700 20px system-ui, -apple-system, sans-serif";
      ctx.fillText(item.text, pad, y);
      y += 28;
    } else {
      ctx.fillStyle = "#242a30";
      ctx.font = "400 17px system-ui, -apple-system, sans-serif";
      ctx.fillText(item.text, pad + 10, y);
      y += 24;
    }
  }

  // Subtle bottom-right corner logo + watermark
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  const wmW = ctx.measureText(WATERMARK_TEXT).width;
  const badgeSize = 24;
  const badgeX = width - pad - wmW - badgeSize - 10;
  const badgeY = height - 42;
  ctx.fillStyle = "#0f5a57";
  ctx.fillRect(badgeX, badgeY, badgeSize, badgeSize);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 15px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("त", badgeX + badgeSize / 2, badgeY + 17);
  ctx.fillStyle = "#47525c";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(WATERMARK_TEXT, width - pad, height - 25);
  ctx.restore();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not render image export");
  triggerDownload(blob, `${payload.filename}.png`);
}

export async function exportDocument(kind, format, params = {}) {
  const payload = await loadExportPayload(kind, params);
  if (format === "pdf") await downloadPdf(payload);
  else if (format === "doc") downloadDoc(payload);
  else if (format === "md") downloadMarkdown(payload);
  else if (format === "png") await downloadPng(payload);
  else throw new Error(`Unknown export format: ${format}`);
  return payload.filename;
}

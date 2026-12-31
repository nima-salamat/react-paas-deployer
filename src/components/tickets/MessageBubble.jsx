import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Avatar, Box, Button, Dialog, DialogActions, DialogContent, Divider,
  IconButton, Menu, MenuItem, Stack, Tooltip, Typography, alpha,
} from "@mui/material";
import CodeIcon from "@mui/icons-material/Code";
import DoneIcon from "@mui/icons-material/Done";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import DownloadIcon from "@mui/icons-material/Download";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import CloseIcon from "@mui/icons-material/Close";
import ImageIcon from "@mui/icons-material/Image";
import VideocamIcon from "@mui/icons-material/Videocam";
import AudioFileIcon from "@mui/icons-material/AudioFile";
import { getSessionBoundAccessToken } from "../customHooks/authSession.js";
import hljs from "highlight.js/lib/common";
import "highlight.js/styles/github-dark.css";
import { getCodeLanguageLabel } from "./codeLanguages.js";
import { normalizeTicketMessageBody, normalizeTicketRichTextBlocks } from "./ticketRichText.js";

function SeenTicks({ seen, mine }) {
  if (!mine) return null;
  if (seen) {
    return (
      <Tooltip title="Seen">
        <DoneAllIcon sx={{ fontSize: 15, ml: 0.35, verticalAlign: "middle", opacity: 0.95 }} />
      </Tooltip>
    );
  }
  return (
    <Tooltip title="Sent">
      <DoneIcon sx={{ fontSize: 15, ml: 0.35, opacity: 0.7, verticalAlign: "middle" }} />
    </Tooltip>
  );
}

function formatSize(bytes) {
  if (bytes == null || bytes === "") return "";
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function isImage(ct, name = "") {
  if (ct && String(ct).startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name || "");
}
function isAudio(ct, name = "") {
  if (ct && String(ct).startsWith("audio/")) return true;
  return /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i.test(name || "");
}
function isVideo(ct, name = "") {
  if (ct && String(ct).startsWith("video/")) return true;
  return /\.(mp4|webm|mov|mkv)$/i.test(name || "");
}

const AVATAR_PALETTE = [
  "#1abc9c", "#2ecc71", "#3498db", "#9b59b6", "#e67e22",
  "#e74c3c", "#16a085", "#27ae60", "#2980b9", "#8e44ad",
];
function avatarColor(user) {
  const c = user?.color;
  if (typeof c === "number" && c >= 0) return AVATAR_PALETTE[c % AVATAR_PALETTE.length];
  const name = user?.username || "?";
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h + name.charCodeAt(i) * 17) % AVATAR_PALETTE.length;
  return AVATAR_PALETTE[h];
}

function apiHost() {
  try {
    const base = import.meta.env?.VITE_API_BASE;
    if (base) {
      return `https://${String(base).replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
    }
  } catch { /* */ }
  return window.location.origin;
}

function mediaSrc(url) {
  if (!url) return "";
  let absolute = url;
  if (!/^https?:\/\//i.test(url) && !url.startsWith("blob:")) {
    absolute = url.startsWith("/") ? `${apiHost()}${url}` : `${apiHost()}/${url}`;
  }
  const token = getSessionBoundAccessToken(localStorage);
  if (!token) return absolute;
  try {
    const u = new URL(absolute, window.location.origin);
    u.searchParams.set("token", token);
    return u.toString();
  } catch {
    const sep = absolute.includes("?") ? "&" : "?";
    return `${absolute}${sep}token=${encodeURIComponent(token)}`;
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

async function downloadUrl(url, filename) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = filename || "file";
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 30_000);
  } catch {
    window.open(url, "_blank");
  }
}

/* ───────── Telegram-like audio player ───────── */
function TelegramAudioPlayer({ src, name, sizeLabel, mine }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const barRef = useRef(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return undefined;
    const onTime = () => {
      setCurrent(el.currentTime);
      setProgress(el.duration ? el.currentTime / el.duration : 0);
    };
    const onMeta = () => setDuration(el.duration || 0);
    const onEnd = () => setPlaying(false);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("ended", onEnd);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("ended", onEnd);
    };
  }, [src]);

  const toggle = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      try {
        await el.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const seek = (e) => {
    const el = audioRef.current;
    const bar = barRef.current;
    if (!el || !bar || !el.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * el.duration;
    setProgress(ratio);
  };

  const accent = mine ? "rgba(255,255,255,0.92)" : undefined;
  const trackBg = mine ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.12)";
  const fillBg = mine ? "rgba(255,255,255,0.85)" : "primary.main";

  return (
    <Box
      sx={{
        mt: 0.75,
        minWidth: 260,
        maxWidth: 360,
        p: 1.25,
        borderRadius: 2,
        bgcolor: mine ? "rgba(0,0,0,0.14)" : "action.hover",
      }}
    >
      <audio ref={audioRef} src={src} preload="metadata" />
      <Stack direction="row" alignItems="center" gap={1.25}>
        <IconButton
          onClick={toggle}
          sx={{
            width: 48,
            height: 48,
            bgcolor: mine ? "rgba(255,255,255,0.2)" : "primary.main",
            color: mine ? "#fff" : "primary.contrastText",
            "&:hover": { bgcolor: mine ? "rgba(255,255,255,0.3)" : "primary.dark" },
            flexShrink: 0,
          }}
        >
          {playing ? <PauseIcon /> : <PlayArrowIcon sx={{ fontSize: 28 }} />}
        </IconButton>
        <Box flex={1} minWidth={0}>
          <Stack direction="row" alignItems="center" gap={0.5} mb={0.5}>
            <AudioFileIcon sx={{ fontSize: 16, opacity: 0.85, color: accent }} />
            <Typography
              variant="body2"
              fontWeight={700}
              noWrap
              title={name}
              sx={{ color: accent, flex: 1 }}
            >
              {name}
            </Typography>
          </Stack>
          {/* progress bar */}
          <Box
            ref={barRef}
            onClick={seek}
            sx={{
              height: 6,
              borderRadius: 3,
              bgcolor: trackBg,
              cursor: "pointer",
              position: "relative",
              mb: 0.5,
            }}
          >
            <Box
              sx={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${progress * 100}%`,
                bgcolor: fillBg,
                borderRadius: 3,
              }}
            />
            <Box
              sx={{
                position: "absolute",
                top: "50%",
                left: `${progress * 100}%`,
                transform: "translate(-50%, -50%)",
                width: 12,
                height: 12,
                borderRadius: "50%",
                bgcolor: mine ? "#fff" : "primary.main",
                boxShadow: 1,
              }}
            />
          </Box>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="caption" sx={{ opacity: 0.85, color: accent, fontVariantNumeric: "tabular-nums" }}>
              {formatTime(current)} / {formatTime(duration)}
            </Typography>
            <Stack direction="row" gap={0.25}>
              {sizeLabel && (
                <Typography variant="caption" sx={{ opacity: 0.7, color: accent, mr: 0.5 }}>
                  {sizeLabel}
                </Typography>
              )}
              <Tooltip title="Download">
                <IconButton size="small" onClick={() => downloadUrl(src, name)} sx={{ color: accent, p: 0.35 }}>
                  <DownloadIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
            </Stack>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}

/* ───────── Image with lightbox ───────── */
function TelegramImage({ src, name, sizeLabel, mine }) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(null);

  return (
    <>
      <Box sx={{ mt: 0.75, maxWidth: 340, position: "relative" }}>
        <Box
          onClick={() => setOpen(true)}
          sx={{
            borderRadius: 2,
            overflow: "hidden",
            cursor: "zoom-in",
            lineHeight: 0,
            bgcolor: mine ? "rgba(0,0,0,0.12)" : "action.hover",
            border: "1px solid",
            borderColor: mine ? "rgba(255,255,255,0.12)" : "divider",
          }}
        >
          <img
            src={src}
            alt={name}
            loading="lazy"
            style={{
              width: "100%",
              maxHeight: 360,
              objectFit: "cover",
              display: "block",
              minHeight: 120,
            }}
          />
        </Box>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mt={0.4}>
          <Typography variant="caption" sx={{ opacity: 0.85, wordBreak: "break-all" }}>
            <ImageIcon sx={{ fontSize: 12, mr: 0.4, verticalAlign: "middle" }} />
            {name}{sizeLabel ? ` · ${sizeLabel}` : ""}
          </Typography>
          <IconButton size="small" onClick={(e) => setMenu(e.currentTarget)} sx={{ p: 0.25 }}>
            <MoreVertIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Stack>
        <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)} dense>
          <MenuItem onClick={() => { setOpen(true); setMenu(null); }}>
            <OpenInNewIcon fontSize="small" sx={{ mr: 1 }} /> Open
          </MenuItem>
          <MenuItem onClick={() => { downloadUrl(src, name); setMenu(null); }}>
            <DownloadIcon fontSize="small" sx={{ mr: 1 }} /> Download
          </MenuItem>
          <MenuItem
            onClick={async () => {
              try {
                const res = await fetch(src);
                const blob = await res.blob();
                if (navigator.clipboard?.write) {
                  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
                } else {
                  await copyText(src);
                }
              } catch {
                await copyText(src);
              }
              setMenu(null);
            }}
          >
            <ContentCopyIcon fontSize="small" sx={{ mr: 1 }} /> Copy
          </MenuItem>
        </Menu>
      </Box>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: "rgba(0,0,0,0.92)",
            backgroundImage: "none",
            boxShadow: "none",
            m: 1,
          },
        }}
      >
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", px: 1, pt: 1 }}>
          <Typography variant="body2" sx={{ color: "#fff", opacity: 0.85 }} noWrap>
            {name}
          </Typography>
          <Stack direction="row">
            <Tooltip title="Download">
              <IconButton onClick={() => downloadUrl(src, name)} sx={{ color: "#fff" }}>
                <DownloadIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Copy link">
              <IconButton onClick={() => copyText(src)} sx={{ color: "#fff" }}>
                <ContentCopyIcon />
              </IconButton>
            </Tooltip>
            <IconButton onClick={() => setOpen(false)} sx={{ color: "#fff" }}>
              <CloseIcon />
            </IconButton>
          </Stack>
        </Box>
        <DialogContent sx={{ display: "flex", justifyContent: "center", alignItems: "center", p: 1 }}>
          <img
            src={src}
            alt={name}
            style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain", borderRadius: 8 }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function AttachmentBlock({ a, mine }) {
  const name = a.original_filename || a.name || "file";
  const ct = a.content_type || "";
  const url = a.download_url || a.url;
  const sizeLabel = formatSize(a.size);
  const kind = isImage(ct, name) ? "image" : isAudio(ct, name) ? "audio" : isVideo(ct, name) ? "video" : "file";
  const src = useMemo(() => mediaSrc(url), [url]);

  if (kind === "image") {
    return <TelegramImage src={src} name={name} sizeLabel={sizeLabel} mine={mine} />;
  }
  if (kind === "audio") {
    return <TelegramAudioPlayer src={src} name={name} sizeLabel={sizeLabel} mine={mine} />;
  }
  if (kind === "video") {
    return (
      <Box sx={{ mt: 0.75, maxWidth: 360 }}>
        <video
          controls
          preload="metadata"
          src={src}
          style={{ width: "100%", maxHeight: 280, borderRadius: 12, background: "#000" }}
        />
        <Stack direction="row" justifyContent="space-between" alignItems="center" mt={0.4}>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            <VideocamIcon sx={{ fontSize: 12, mr: 0.4, verticalAlign: "middle" }} />
            {name}{sizeLabel ? ` · ${sizeLabel}` : ""}
          </Typography>
          <Tooltip title="Download">
            <IconButton size="small" onClick={() => downloadUrl(src, name)}>
              <DownloadIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>
    );
  }

  return (
    <Button
      size="small"
      onClick={() => downloadUrl(src, name)}
      startIcon={<InsertDriveFileIcon />}
      endIcon={<DownloadIcon sx={{ fontSize: 14 }} />}
      variant="outlined"
      sx={{
        mt: 0.75,
        maxWidth: "100%",
        justifyContent: "flex-start",
        textTransform: "none",
        color: mine ? "primary.contrastText" : "text.primary",
        borderColor: mine ? "rgba(255,255,255,0.45)" : "divider",
      }}
    >
      <Box sx={{ textAlign: "left", overflow: "hidden" }}>
        <Typography variant="caption" noWrap display="block" title={name} sx={{ maxWidth: 180 }}>
          {name}
        </Typography>
        {sizeLabel && (
          <Typography variant="caption" sx={{ opacity: 0.75, fontSize: 10 }}>
            {sizeLabel}
          </Typography>
        )}
      </Box>
    </Button>
  );
}

/** Normalize message body so we never render "[object Object]". */
function normalizeMessageBody(body) {
  return normalizeTicketMessageBody(body);
}

/**
 * Turn stored <pre> blocks into polished, copyable code cards and highlight
 * their code while preserving the original plain-text content for copying.
 */
function enhanceRichTextHtml(html) {

  if (!html) return "";
  const doc = new DOMParser().parseFromString("<div></div>", "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return html;
  root.innerHTML = html;
  normalizeTicketRichTextBlocks(root);

  root.querySelectorAll("pre").forEach((pre) => {
    const code = pre.firstElementChild?.tagName === "CODE"
      ? pre.firstElementChild
      : (() => {
        const node = doc.createElement("code");
        node.textContent = pre.textContent || "";
        pre.replaceChildren(node);
        return node;
      })();

    const codeText = (() => {
      const clone = code.cloneNode(true);
      clone.querySelectorAll?.("br").forEach((br) => {
        br.replaceWith(doc.createTextNode("\n"));
      });
      return clone.textContent || "";
    })();

    const languageClass = Array.from(code.classList)
      .find((name) => name.startsWith("language-"));
    const requestedLanguage = languageClass?.slice("language-".length).trim().toLowerCase() || "";
    const requestedLanguageLabel = getCodeLanguageLabel(requestedLanguage);

    let highlighted = null;
    let detectedLanguage = "";

    try {
      if (requestedLanguage === "plaintext") {
        highlighted = codeText;
        detectedLanguage = "plaintext";
      } else if (requestedLanguage && hljs.getLanguage(requestedLanguage)) {
        highlighted = hljs.highlight(codeText, { language: requestedLanguage }).value;
        detectedLanguage = requestedLanguage;
      }
    } catch {
      highlighted = null;
    }

    if (highlighted != null) code.innerHTML = highlighted;
    code.classList.add("hljs");

    const shell = doc.createElement("div");
    shell.className = "ticket-code-shell";
    shell.setAttribute("data-code-shell", "true");

    const header = doc.createElement("div");
    header.className = "ticket-code-header";

    const label = doc.createElement("span");
    label.className = "ticket-code-language";
    label.textContent = requestedLanguage
      ? requestedLanguageLabel
      : (detectedLanguage ? getCodeLanguageLabel(detectedLanguage) : "Code");

    const copyButton = doc.createElement("button");
    copyButton.type = "button";
    copyButton.setAttribute("data-code-copy", "true");
    copyButton.setAttribute("aria-label", "Copy code");
    copyButton.textContent = "Copy";

    const parent = pre.parentNode;
    header.append(label, copyButton);
    if (parent) {
      parent.replaceChild(shell, pre);
      shell.append(header, pre);
    }
  });

  return root.innerHTML;
}

function MessageBubble({
  message: m,
  mine = false,
  showHtmlToggle = true,
  showAvatar = true,
}) {
  const [showRaw, setShowRaw] = useState(false);
  const [menu, setMenu] = useState(null);
  const [toast, setToast] = useState("");
  const seen = Boolean(m.seen_at || m.is_seen);
  const name = m.author?.username || (m.is_staff_reply ? "Staff" : "User");
  const time = m.created_at
    ? new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "";
  // Coerce body to string to avoid "[object Object]" when API returns non-string
  const bodyHtml = normalizeMessageBody(m?.body);
  const hasCodeBlock = /<pre\b/i.test(bodyHtml);
  const bodyText = bodyHtml.replace(/<[^>]+>/g, "").trim();
  const hasBody = Boolean(bodyText);
  const attachments = m.attachments || [];

  const plainBody = useMemo(() => {
    const d = document.createElement("div");
    d.innerHTML = bodyHtml;
    return (d.textContent || d.innerText || "").trim();
  }, [bodyHtml]);

  const renderedBodyHtml = useMemo(() => enhanceRichTextHtml(bodyHtml), [bodyHtml]);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 1500);
  };

  return (
    <Stack
      direction="row"
      justifyContent={mine ? "flex-end" : "flex-start"}
      alignItems="flex-end"
      gap={0.75}
      data-message-id={m.id}
      sx={{ width: "100%", px: 0.5 }}
    >
      {!mine && showAvatar ? (
        <Avatar
          src={mediaSrc(m.author?.avatar) || undefined}
          alt={name}
          sx={{
            width: 32,
            height: 32,
            fontSize: 13,
            bgcolor: avatarColor(m.author),
          }}
        >
          {name[0]?.toUpperCase()}
        </Avatar>
      ) : (
        showAvatar ? <Box sx={{ width: 32 }} /> : null
      )}

      <Box
        sx={{
          maxWidth: { xs: "calc(100% - 44px)", sm: "min(74%, 680px)" },
          minWidth: hasCodeBlock ? { xs: "min(280px, calc(100vw - 92px))", sm: 340 } : 0,
          width: hasCodeBlock ? { xs: "min(100%, 360px)", sm: "min(100%, 640px)" } : "fit-content",
          maxHeight: "none",
          px: 1.4,
          py: 0.95,
          boxSizing: "border-box",
          overflow: "hidden",
          borderRadius: mine ? "16px 16px 5px 16px" : "16px 16px 16px 5px",
          background: (theme) => {
            const dark = theme.palette.mode === "dark";
            return mine
              ? dark
                ? "linear-gradient(140deg, rgba(80,132,220,0.48), rgba(43,83,151,0.34) 58%, rgba(71,62,139,0.3))"
                : "linear-gradient(140deg, rgba(75,132,232,0.84), rgba(66,112,206,0.76) 58%, rgba(91,91,204,0.7))"
              : dark
                ? "linear-gradient(145deg, rgba(255,255,255,0.105), rgba(33,52,80,0.48) 58%, rgba(81,103,147,0.16))"
                : "linear-gradient(145deg, rgba(255,255,255,0.62), rgba(232,242,255,0.44) 58%, rgba(213,227,250,0.3))";
          },
          color: mine ? "rgba(255,255,255,0.97)" : "text.primary",
          backdropFilter: "blur(16px) saturate(165%)",
          WebkitBackdropFilter: "blur(16px) saturate(165%)",
          boxShadow: (theme) => theme.palette.mode === "dark"
            ? "inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 0 rgba(0,0,0,0.16), inset 0 0 20px rgba(120,160,235,0.045)"
            : "inset 0 1px 0 rgba(255,255,255,0.78), inset 0 -1px 0 rgba(40,70,120,0.06), inset 0 0 20px rgba(75,125,220,0.035)",
          border: "1px solid",
          borderColor: mine
            ? (theme) => alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.38 : 0.34)
            : (theme) => alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.12 : 0.15),
          isolation: "isolate",
          position: "relative",
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            pointerEvents: "none",
            background: mine
              ? "linear-gradient(115deg, rgba(255,255,255,0.17), transparent 48%)"
              : "linear-gradient(115deg, rgba(255,255,255,0.12), transparent 48%)",
          },
          "& > *": { position: "relative", zIndex: 1 },
        }}
      >
        {/* header */}
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
          {!mine ? (
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                color: m.is_staff_reply ? "primary.main" : "text.secondary",
              }}
            >
              {name}{m.is_staff_reply ? " · Staff" : ""}
            </Typography>
          ) : (
            <Box />
          )}
          <IconButton
            size="small"
            onClick={(e) => setMenu(e.currentTarget)}
            sx={{
              p: 0.25,
              color: mine ? "rgba(255,255,255,0.75)" : "text.secondary",
              ml: "auto",
            }}
          >
            <MoreVertIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Stack>

        <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)} dense>
          {hasBody && (
            <MenuItem
              onClick={async () => {
                const ok = await copyText(plainBody);
                flash(ok ? "Copied" : "Copy failed");
                setMenu(null);
              }}
            >
              <ContentCopyIcon fontSize="small" sx={{ mr: 1 }} /> Copy text
            </MenuItem>
          )}
          {hasBody && (
            <MenuItem
              onClick={async () => {
                await copyText(bodyHtml);
                flash("HTML copied");
                setMenu(null);
              }}
            >
              <CodeIcon fontSize="small" sx={{ mr: 1 }} /> Copy HTML
            </MenuItem>
          )}
          {attachments.map((a) => (
            <MenuItem
              key={a.id || a.download_url}
              onClick={() => {
                downloadUrl(mediaSrc(a.download_url || a.url), a.original_filename || "file");
                setMenu(null);
              }}
            >
              <DownloadIcon fontSize="small" sx={{ mr: 1 }} />
              Download {a.original_filename || "file"}
            </MenuItem>
          ))}
          {showHtmlToggle && hasBody && (
            <MenuItem
              onClick={() => {
                setShowRaw((v) => !v);
                setMenu(null);
              }}
            >
              <CodeIcon fontSize="small" sx={{ mr: 1 }} />
              {showRaw ? "Show rendered" : "Show HTML source"}
            </MenuItem>
          )}
        </Menu>

        {hasBody && !showRaw && (
          <Box
            onClick={async (e) => {
              const copyButton = e.target.closest?.("[data-code-copy]");
              if (!copyButton) return;
              e.preventDefault();
              const shell = copyButton.closest?.("[data-code-shell]");
              const code = shell?.querySelector?.("code");
              const ok = await copyText(code?.textContent || "");
              copyButton.textContent = ok ? "Copied" : "Retry";
              flash(ok ? "Code copied" : "Copy failed");
              setTimeout(() => {
                copyButton.textContent = "Copy";
              }, 1400);
            }}
            sx={{
              fontSize: "14px",
              lineHeight: 1.55,
              width: "100%",
              minWidth: 0,
              overflow: "hidden",
              whiteSpace: "normal",
              overflowWrap: "anywhere",
              wordBreak: "normal",
              maxWidth: hasCodeBlock ? "100%" : "min(68ch, 100%)",
              "& p, & li, & blockquote, & h1, & h2, & h3, & h4": {
                fontSize: "14px",
                maxWidth: "min(68ch, 100%)",
              },
              "& *": { boxSizing: "border-box", maxWidth: "100%" },
              mt: 0.25,
              "& p": { m: 0, mb: 0.5 },
              "& p:last-child": { mb: 0 },
              "& h1, & h2, & h3, & h4": {
                mt: 0.8,
                mb: 0.55,
                lineHeight: 1.2,
                fontWeight: 800,
              },
              "& h1": { fontSize: "1.45em" },
              "& h2": { fontSize: "1.3em" },
              "& h3": { fontSize: "1.18em" },
              "& h4": { fontSize: "1.08em" },
              "& ul, & ol": {
                display: "block",
                paddingInlineStart: "1.5em",
                paddingInlineEnd: 0,
                my: 0.5,
              },
              "& ul": {
                listStyleType: "disc",
              },
              "& ol": {
                listStyleType: "decimal",
              },
              "& ul ul": {
                listStyleType: "circle",
              },
              "& ul ul ul": {
                listStyleType: "square",
              },
              "& ol ol": {
                listStyleType: "lower-alpha",
              },
              "& ol ol ol": {
                listStyleType: "lower-roman",
              },
              "& li": {
                display: "list-item",
                paddingInlineStart: 0.2,
                mb: 0.2,
              },
              "& strong, & b": { fontWeight: 800 },
              "& em, & i": { fontStyle: "italic" },
              "& u": { textDecoration: "underline", textUnderlineOffset: "2px" },
              "& s": { textDecoration: "line-through" },
              "& br": { content: '""' },
              '& [dir="rtl"]': {
                direction: "rtl",
                unicodeBidi: "plaintext",
              },
              '& [dir="ltr"]': {
                direction: "ltr",
                unicodeBidi: "plaintext",
              },
              "& p.ticket-align-left, & h1.ticket-align-left, & h2.ticket-align-left, & h3.ticket-align-left, & h4.ticket-align-left, & li.ticket-align-left, & blockquote.ticket-align-left, & [data-ticket-align=\"left\"]": {
                textAlign: "left !important",
              },
              "& p.ticket-align-center, & h1.ticket-align-center, & h2.ticket-align-center, & h3.ticket-align-center, & h4.ticket-align-center, & li.ticket-align-center, & blockquote.ticket-align-center, & [data-ticket-align=\"center\"]": {
                textAlign: "center !important",
              },
              "& p.ticket-align-right, & h1.ticket-align-right, & h2.ticket-align-right, & h3.ticket-align-right, & h4.ticket-align-right, & li.ticket-align-right, & blockquote.ticket-align-right, & [data-ticket-align=\"right\"]": {
                textAlign: "right !important",
              },
              "& a": { color: mine ? "inherit" : "primary.main", textDecoration: "underline" },
              "& pre": {
                maxWidth: "100%",
                overflowX: "auto",
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
              },
              "& code": {
                overflowWrap: "anywhere",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: "0.9em",
              },
              "& img, & video, & audio": {
                maxWidth: "100%",
              },
              "& .ticket-code-shell": {
                my: 1,
                width: "100%",
                minWidth: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                borderRadius: 0.75,
                overflow: "hidden",
                border: "1px solid",
                borderColor: mine ? "rgba(255,255,255,0.16)" : "rgba(120,140,170,0.22)",
                bgcolor: "#0b1220",
              },
              "& .ticket-code-header": {
                minHeight: 34,
                px: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                bgcolor: "rgba(255,255,255,0.045)",
                borderBottom: "1px solid rgba(255,255,255,0.08)",
              },
              "& .ticket-code-language": {
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.58)",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              },
              "& [data-code-copy]": {
                border: 0,
                borderRadius: 0.8,
                px: 1,
                py: 0.35,
                fontSize: 11,
                fontWeight: 700,
                color: "rgba(255,255,255,0.82)",
                bgcolor: "rgba(255,255,255,0.08)",
                cursor: "pointer",
                transition: "background-color .15s ease, transform .15s ease",
              },
              "& [data-code-copy]:hover": {
                bgcolor: "rgba(255,255,255,0.15)",
              },
              "& [data-code-copy]:active": {
                transform: "translateY(1px)",
              },
              "& .ticket-code-shell pre": {
                display: "block",
                m: 0,
                p: 1.25,
                width: "100%",
                minWidth: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                overflowX: "auto",
                overflowY: "hidden",
                overscrollBehaviorX: "contain",
                WebkitOverflowScrolling: "touch",
                scrollbarWidth: "thin",
                fontSize: 12.5,
                lineHeight: 1.6,
                whiteSpace: "pre",
                bgcolor: "transparent",
              },
              "& .ticket-code-shell code": {
                display: "block",
                minWidth: "max-content",
                maxWidth: "none",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              },
              "& blockquote": {
                m: "0.65rem 0",
                pl: 1.5,
                pr: 1,
                py: 0.8,
                borderLeft: "3px solid",
                borderColor: mine ? "rgba(255,255,255,0.62)" : "divider",
                borderRadius: "0 8px 8px 0",
                bgcolor: mine ? "rgba(255,255,255,0.09)" : "action.hover",
                color: mine ? "rgba(255,255,255,0.93)" : "text.secondary",
                fontStyle: "italic",
                position: "relative",
              },
              "& blockquote::before": {
                content: '"“"',
                position: "absolute",
                left: 6,
                top: -4,
                fontSize: 28,
                fontWeight: 800,
                lineHeight: 1,
                color: mine ? "rgba(255,255,255,0.78)" : "text.secondary",
                opacity: 0.9,
              },
              "& img": { maxWidth: "100%", borderRadius: 1 },
              userSelect: "text",
            }}
            dangerouslySetInnerHTML={{ __html: renderedBodyHtml }}
          />
        )}

        {hasBody && showRaw && (
          <Box
            component="pre"
            sx={{
              m: 0,
              mt: 0.5,
              p: 0.75,
              bgcolor: mine ? "rgba(0,0,0,0.12)" : "action.hover",
              borderRadius: 1,
              fontSize: 11,
              overflow: "auto",
              whiteSpace: "pre-wrap",
              wordBreak: "break-all",
            }}
          >
            {bodyHtml}
          </Box>
        )}

        {attachments.map((a) => (
          <AttachmentBlock key={a.id || a.download_url || a.original_filename} a={a} mine={mine} />
        ))}

        <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={0.35} mt={0.5}>
          {toast && (
            <Typography variant="caption" sx={{ opacity: 0.8, mr: "auto" }}>
              {toast}
            </Typography>
          )}
          <Typography
            variant="caption"
            sx={{
              fontSize: 11,
              opacity: 0.8,
              color: mine ? "rgba(255,255,255,0.85)" : "text.secondary",
            }}
          >
            {time}
          </Typography>
          <Box sx={{ color: mine ? "rgba(255,255,255,0.9)" : undefined, display: "inline-flex" }}>
            <SeenTicks seen={seen} mine={mine} />
          </Box>
        </Stack>
      </Box>
    </Stack>
  );
}

export default React.memo(MessageBubble);

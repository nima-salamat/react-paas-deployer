import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Box, Chip, CircularProgress, Stack, Typography, Alert, IconButton, alpha,
} from "@mui/material";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import apiRequest from "../customHooks/apiRequest";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import { TICKETS_API, unwrapData } from "./api";
import { useTicketNotify } from "./TicketNotifyContext";
import MessageBubble from "./MessageBubble";
import ChatComposer from "./ChatComposer";
import { htmlToPlain } from "./SimpleHtmlEditor";
import TicketLiquidGlass from "./TicketLiquidGlass.jsx";

const STATUS_COLOR = {
  open: "info", in_progress: "warning", waiting_user: "secondary",
  resolved: "success", closed: "default",
};

export default function TicketDetail() {
  const { t: tr } = useLocale();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isV1DashboardRoute = location.pathname.startsWith("/dashboard/v1/");
  const ticketsPath = isV1DashboardRoute ? "/dashboard/v1/tickets" : "/dashboard/tickets";
  const { subscribe, send, connected, userId } = useTicketNotify();
  const [ticket, setTicket] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [files, setFiles] = useState([]);
  const listRef = useRef(null);

  const applySeenLocal = useCallback((ids, at) => {
    if (!ids?.length) return;
    const idSet = new Set(ids.map(String));
    setTicket((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: (prev.messages || []).map((m) =>
          idSet.has(String(m.id))
            ? { ...m, seen_at: at || new Date().toISOString(), is_seen: true }
            : m
        ),
      };
    });
  }, []);

  const markRead = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    try {
      const res = await apiRequest({ method: "POST", url: `${TICKETS_API}/${id}/read/` });
      const data = res.data?.data || res.data || {};
      applySeenLocal(data.message_ids || [], data.last_read_at);
    } catch { /* */ }
  }, [id, applySeenLocal]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setInitialLoading(true);
    else setRefreshing(true);
    try {
      const res = await apiRequest({ method: "GET", url: `${TICKETS_API}/${id}/` });
      setTicket(unwrapData(res));
      setError("");
    } catch (e) {
      if (!silent) setError(e?.response?.data?.message || "Failed to load ticket");
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => { load({ silent: false }); }, [load]);

  useEffect(() => {
    if (!ticket) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    const t = setTimeout(() => markRead(), 120);
    return () => clearTimeout(t);
  }, [ticket?.messages?.length, markRead, ticket]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") markRead();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [markRead]);

  useEffect(() => {
    send({ type: "subscribe_ticket", ticket_id: Number(id) });
    const unsub = subscribe((ev) => {
      if (String(ev.ticket_id) !== String(id)) return;
      if (ev.type === "ticket.message" || ev.type === "ticket.updated") {
        load({ silent: true });
      } else if (ev.type === "ticket.seen") {
        const ids = (ev.message_ids || []).map(String);
        if (!ids.length) {
          setTicket((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              messages: (prev.messages || []).map((m) => {
                const mine = userId != null && m.author?.id != null && String(m.author.id) === String(userId);
                return mine ? { ...m, seen_at: m.seen_at || new Date().toISOString(), is_seen: true } : m;
              }),
            };
          });
        } else {
          applySeenLocal(ids);
        }
      }
    });
    return () => {
      send({ type: "unsubscribe_ticket", ticket_id: Number(id) });
      unsub();
    };
  }, [id, send, subscribe, load, userId, applySeenLocal]);

  useEffect(() => {
    if (connected) return undefined;
    const t = setInterval(() => load({ silent: true }), 8000);
    return () => clearInterval(t);
  }, [connected, load]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    // Scroll only the message history. scrollIntoView on a sentinel can move
    // the whole dashboard and pull the header/composer against the viewport.
    list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [ticket?.messages?.length]);

  const sendReply = async (bodyOverride) => {
    let body = bodyOverride != null ? bodyOverride : reply;
    // Always force a string so FormData never serializes an object as "[object Object]"
    if (body != null && typeof body !== "string") {
      if (typeof body === "object") {
        body =
          (typeof body.html === "string" && body.html) ||
          (typeof body.body === "string" && body.body) ||
          (typeof body.text === "string" && body.text) ||
          "";
      } else {
        body = String(body);
      }
    }
    if (!htmlToPlain(body) && !files.length) return;
    setSending(true);
    try {
      const form = new FormData();
      const bodyStr = typeof body === "string" && htmlToPlain(body) ? body : "<p></p>";
      form.append("body", bodyStr);
      files.forEach((f) => form.append("attachments", f));
      const res = await apiRequest({ method: "POST", url: `${TICKETS_API}/${id}/messages/`, data: form });
      const created = res.data?.data || res.data;
      setReply("");
      setFiles([]);
      if (created && created.id) {
        setTicket((prev) => {
          if (!prev) return prev;
          const exists = (prev.messages || []).some((m) => String(m.id) === String(created.id));
          if (exists) {
            return {
              ...prev,
              messages: prev.messages.map((m) =>
                String(m.id) === String(created.id) ? { ...m, ...created } : m
              ),
            };
          }
          return { ...prev, messages: [...(prev.messages || []), created] };
        });
      }
      await load({ silent: true });
    } catch (e) {
      setError(e?.response?.data?.message || "Failed to send");
    } finally {
      setSending(false);
    }
  };

  if (initialLoading) {
    return (
      <Box sx={{ flex: 1, minHeight: 0, display: "grid", placeItems: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error && !ticket) {
    return (
      <Box sx={{ flex: 1, minHeight: 0, p: 3 }}>
        <Alert severity="error">{tr(error)}</Alert>
      </Box>
    );
  }

  if (!ticket) return null;

  return (
    <Box
      sx={{
        // In the V1 dashboard this is a flex child of the content viewport.
        // Let flex allocate the remaining space instead of adding a second
        // 100%-viewport height on top of the navbar.
        height: isV1DashboardRoute ? "auto" : {
          xs: "calc(100dvh - 56px)",
          sm: "calc(100dvh - 62px)",
          md: "calc(100dvh - 80px)",
        },
        maxHeight: isV1DashboardRoute ? "100%" : undefined,
        flex: "1 1 0%",
        minHeight: 0,
        width: "100%",
        maxWidth: 1120,
        mx: "auto",
        borderRadius: 0,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      <TicketLiquidGlass
        data-ticket-glass="detail"
        style={{
          flex: "1 1 0%",
          height: "100%",
          maxHeight: "100%",
          minHeight: 0,
          boxSizing: "border-box",
          border: 0,
          // Keep the long vertical edges square so the conversation feels like
          // a full-height glass workspace instead of a rounded floating card.
          borderRadius: 0,
        }}
      >
        <Box sx={{
          width: "100%",
          height: "100%",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxSizing: "border-box",
        }}>
      {/* Header */}
      <Stack
        direction="row"
        alignItems="center"
        gap={1}
        sx={{
          px: 1.5,
          py: 1,
          borderBottom: "1px solid",
          borderColor: (theme) => alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.12 : 0.1),
          background: (theme) => theme.palette.mode === "dark"
            ? "linear-gradient(120deg, rgba(255,255,255,0.055), rgba(27,45,72,0.24))"
            : "linear-gradient(120deg, rgba(255,255,255,0.42), rgba(218,233,252,0.24))",
          backdropFilter: "blur(16px) saturate(155%)",
          WebkitBackdropFilter: "blur(16px) saturate(155%)",
          flexShrink: 0,
          minHeight: 60,
        }}
      >
        <IconButton onClick={() => navigate(ticketsPath)} size="small" aria-label={tr("Back to tickets")}><ArrowBackIcon /></IconButton>
        <Box flex={1} minWidth={0}>
          <Typography variant="subtitle1" fontWeight={700} noWrap>{ticket.subject}</Typography>
          <Typography variant="caption" color="text.secondary">
            {ticket.public_id}
            {refreshing ? " · updating…" : connected ? " · live" : " · offline"}
          </Typography>
        </Box>
        <Chip size="small" label={tr(ticket.status)} color={STATUS_COLOR[ticket.status] || "default"} />
      </Stack>

      {error && (
        <Alert severity="warning" sx={{ borderRadius: 0 }} onClose={() => setError("")}>{tr(error)}</Alert>
      )}

      {/* Messages */}
      <Box
        ref={listRef}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          overscrollBehaviorY: "contain",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "thin",
          px: { xs: 1, sm: 1.5 },
          py: 1.5,
          display: "flex",
          flexDirection: "column",
          gap: 1,
          background: (theme) => theme.palette.mode === "dark"
            ? "linear-gradient(180deg, rgba(9,18,34,0.16), rgba(28,47,76,0.11) 52%, rgba(10,22,42,0.22))"
            : "linear-gradient(180deg, rgba(255,255,255,0.19), rgba(222,237,255,0.13) 52%, rgba(235,244,255,0.2))",
        }}
      >
        {(ticket.messages || []).map((m) => {
          const mine = userId != null && m.author?.id != null && String(m.author.id) === String(userId);
          return <MessageBubble key={m.id} message={m} mine={mine} />;
        })}
      </Box>

      {/* The footer stays in the layout; only the transcript above it scrolls. */}
      <Box
        sx={{
          flexShrink: 0,
          p: { xs: 1, sm: 1.25 },
          pb: "calc(10px + env(safe-area-inset-bottom, 0px))",
          borderTop: "1px solid",
          borderColor: (theme) => alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.12 : 0.1),
          background: (theme) => theme.palette.mode === "dark"
            ? "linear-gradient(135deg, rgba(24,39,64,0.36), rgba(10,20,37,0.3))"
            : "linear-gradient(135deg, rgba(255,255,255,0.34), rgba(223,237,255,0.25))",
          backdropFilter: "blur(16px) saturate(155%)",
          WebkitBackdropFilter: "blur(16px) saturate(155%)",
        }}
      >
        {ticket.status === "closed" ? (
          <Alert severity="info" sx={{ borderRadius: "12px" }}>{tr("This ticket is closed.")}</Alert>
        ) : (
          <ChatComposer
            value={reply}
            onChange={setReply}
            files={files}
            onFilesChange={setFiles}
            onSend={sendReply}
            sending={sending}
          />
        )}
      </Box>
        </Box>
      </TicketLiquidGlass>
    </Box>
  );
}

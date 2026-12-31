import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge, Box, Button, Chip, CircularProgress, FormControl, InputLabel, MenuItem,
  Paper, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Typography, Pagination, Alert,
} from "@mui/material";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import { useLocation, useNavigate } from "react-router-dom";
import apiRequest from "../customHooks/apiRequest";
import { TICKETS_API } from "./api";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import { useTicketNotify } from "./TicketNotifyContext";

const STATUS_COLOR = {
  open: "info", in_progress: "warning", waiting_user: "secondary",
  resolved: "success", closed: "default",
};
const PRIORITY_COLOR = { low: "default", normal: "info", high: "warning", urgent: "error" };
const UNREAD_KEY = "tickets_unread_ids_v1";

function loadUnread() {
  try {
    const raw = sessionStorage.getItem(UNREAD_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveUnread(set) {
  try {
    sessionStorage.setItem(UNREAD_KEY, JSON.stringify([...set]));
  } catch { /* */ }
}

export default function TicketList() {
  const { t: tr } = useLocale();
  const { subscribe, connected } = useTicketNotify();
  const navigate = useNavigate();
  const location = useLocation();
  const ticketsPath = location.pathname.startsWith("/dashboard/v1/") ? "/dashboard/v1/tickets" : "/dashboard/tickets";
  const [tickets, setTickets] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [unreadIds, setUnreadIds] = useState(() => loadUnread());
  const firstLoad = useRef(true);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (firstLoad.current || !silent) {
      if (firstLoad.current) setInitialLoading(true);
      else setRefreshing(true);
    } else {
      setRefreshing(true);
    }
    setError("");
    try {
      const params = { page };
      if (search) params.search = search;
      if (status) params.status = status;
      if (priority) params.priority = priority;
      const res = await apiRequest({ method: "GET", url: `${TICKETS_API}/`, params });
      const data = res.data;
      const results = data.results || data.data || (Array.isArray(data) ? data : []);
      setTickets(Array.isArray(results) ? results : []);
      setCount(typeof data.count === 'number' ? data.count : (results.length || 0));
    } catch (e) {
      setError(e?.response?.data?.message || "Failed to load tickets");
      if (firstLoad.current) setTickets([]);
    } finally {
      firstLoad.current = false;
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, [page, search, status, priority]);

  useEffect(() => {
    const t = setTimeout(() => load({ silent: !firstLoad.current }), search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    return subscribe((ev) => {
      if (!ev?.type) return;
      if (ev.type === "ticket.message" || ev.type === "ticket.updated" || ev.type === "ticket.created") {
        load({ silent: true });
        if (ev.type === "ticket.message" && ev.ticket_id != null) {
          setUnreadIds((prev) => {
            const next = new Set(prev);
            next.add(String(ev.ticket_id));
            saveUnread(next);
            return next;
          });
        }
      }
    });
  }, [subscribe, load]);

  const openTicket = (id) => {
    setUnreadIds((prev) => {
      const next = new Set(prev);
      next.delete(String(id));
      saveUnread(next);
      return next;
    });
    navigate(`${ticketsPath}/${id}`);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200, mx: "auto" }}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1} mb={2}>
        <Box>
          <Typography variant="h5" fontWeight={700}>{tr("My tickets")}</Typography>
          <Typography variant="caption" color="text.secondary">
            {connected ? "Live updates on" : "Live offline"}
            {refreshing ? " · refreshing…" : ""}
          </Typography>
        </Box>
        <Button
          variant="contained"
          onClick={() => navigate(`${ticketsPath}/new`)}
          sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}
        >
          New ticket
        </Button>
      </Stack>

      <Paper
        data-dashboard-surface="ticket-panel"
        variant="outlined"
        sx={{
          p: { xs: 1.25, sm: 1.5 },
          mb: 2,
          position: "relative",
          isolation: "isolate",
          overflow: "hidden",
          backgroundClip: "padding-box",
          backdropFilter: "blur(var(--dashboard-card-blur, 14px)) saturate(145%)",
          WebkitBackdropFilter: "blur(var(--dashboard-card-blur, 14px)) saturate(145%)",
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} gap={1.25} alignItems="center">
          <TextField size="small" label={tr("Search")} value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} fullWidth />
        <FormControl size="small" sx={{ width: { xs: "100%", md: 140 }, minWidth: 0 }}>
          <InputLabel>{tr("Status")}</InputLabel>
          <Select label={tr("Status")} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
            <MenuItem value="">{tr("All")}</MenuItem>
            {Object.keys(STATUS_COLOR).map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ width: { xs: "100%", md: 140 }, minWidth: 0 }}>
          <InputLabel>{tr("Priority")}</InputLabel>
          <Select label={tr("Priority")} value={priority} onChange={(e) => { setPage(1); setPriority(e.target.value); }}>
            <MenuItem value="">{tr("All")}</MenuItem>
            {Object.keys(PRIORITY_COLOR).map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
          </Select>
        </FormControl>
        </Stack>
      </Paper>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{tr(error)}</Alert>}

      {initialLoading ? (
        <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
      ) : (
        <Paper
          data-dashboard-surface="ticket-panel"
          variant="outlined"
          sx={{
            position: "relative",
            isolation: "isolate",
            backgroundClip: "padding-box",
            opacity: refreshing ? 0.85 : 1,
            transition: "opacity .2s",
            overflow: "hidden",
            backdropFilter: "blur(var(--dashboard-card-blur, 14px)) saturate(145%)",
            WebkitBackdropFilter: "blur(var(--dashboard-card-blur, 14px)) saturate(145%)",
          }}
        >
          {refreshing && (
            <Box sx={{ position: "absolute", top: 8, right: 8, zIndex: 1 }}>
              <CircularProgress size={18} />
            </Box>
          )}

          {/* Desktop / tablet table */}
          <Box sx={{ display: { xs: "none", md: "block" }, overflowX: "auto" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell width={28} />
                  <TableCell>{tr("ID")}</TableCell>
                  <TableCell>{tr("Subject")}</TableCell>
                  <TableCell>{tr("Status")}</TableCell>
                  <TableCell>{tr("Priority")}</TableCell>
                  <TableCell>{tr("Updated")}</TableCell>
                  <TableCell align="right">{tr("Action")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {tickets.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Typography color="text.secondary" align="center" py={3}>{tr("No tickets")}</Typography>
                    </TableCell>
                  </TableRow>
                ) : tickets.map((t) => {
                  const hasUnread = unreadIds.has(String(t.id));
                  return (
                    <TableRow
                      key={t.id}
                      hover
                      sx={{ cursor: "pointer", bgcolor: hasUnread ? "action.selected" : undefined }}
                      onClick={() => openTicket(t.id)}
                    >
                      <TableCell sx={{ px: 1 }}>
                        {hasUnread ? (
                          <Badge color="error" variant="dot" overlap="circular">
                            <FiberManualRecordIcon sx={{ fontSize: 12, color: "error.main" }} />
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={hasUnread ? 700 : 400}>{t.public_id}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={hasUnread ? 700 : 400} noWrap sx={{ maxWidth: 320 }}>
                          {t.subject}
                        </Typography>
                      </TableCell>
                      <TableCell><Chip size="small" label={tr(t.status)} color={STATUS_COLOR[t.status] || "default"} /></TableCell>
                      <TableCell><Chip size="small" label={tr(t.priority)} color={PRIORITY_COLOR[t.priority] || "default"} variant="outlined" /></TableCell>
                      <TableCell>
                        <Typography variant="caption">
                          {t.last_message_at || t.updated_at
                            ? new Date(t.last_message_at || t.updated_at).toLocaleString()
                            : "—"}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ width: 92 }}>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTicket(t.id);
                          }}
                          aria-label={tr("Open ticket") + " " + t.public_id}
                        >
                          Open
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>

          {/* Mobile card list */}
          <Box sx={{ display: { xs: "block", md: "none" } }}>
            {tickets.length === 0 ? (
              <Typography color="text.secondary" align="center" py={3}>{tr("No tickets")}</Typography>
            ) : (
              <Stack divider={<Box sx={{ borderBottom: 1, borderColor: "divider" }} />}>
                {tickets.map((t) => {
                  const hasUnread = unreadIds.has(String(t.id));
                  return (
                    <Box
                      key={t.id}
                      onClick={() => openTicket(t.id)}
                      sx={{
                        px: 1.5,
                        py: 1.5,
                        cursor: "pointer",
                        bgcolor: hasUnread ? "action.selected" : undefined,
                        "&:active": { bgcolor: "action.hover" },
                      }}
                    >
                      <Stack direction="row" alignItems="flex-start" gap={1}>
                        <Box sx={{ width: 14, pt: 0.5, flexShrink: 0 }}>
                          {hasUnread ? (
                            <Badge color="error" variant="dot" overlap="circular">
                              <FiberManualRecordIcon sx={{ fontSize: 12, color: "error.main" }} />
                            </Badge>
                          ) : null}
                        </Box>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} mb={0.5}>
                            <Typography variant="caption" color="text.secondary" fontWeight={hasUnread ? 700 : 400}>
                              {t.public_id}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {t.last_message_at || t.updated_at
                                ? new Date(t.last_message_at || t.updated_at).toLocaleString()
                                : "—"}
                            </Typography>
                          </Stack>
                          <Typography
                            variant="body2"
                            fontWeight={hasUnread ? 700 : 600}
                            sx={{
                              display: "-webkit-box",
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: "vertical",
                              overflow: "hidden",
                              mb: 0.75,
                              wordBreak: "break-word",
                            }}
                          >
                            {t.subject}
                          </Typography>
                          <Stack direction={{ xs: "column", sm: "row" }} gap={0.75} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }}>
                            <Stack direction="row" gap={0.75} flexWrap="wrap">
                              <Chip size="small" label={tr(t.status)} color={STATUS_COLOR[t.status] || "default"} />
                              <Chip size="small" label={tr(t.priority)} color={PRIORITY_COLOR[t.priority] || "default"} variant="outlined" />
                            </Stack>
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={(e) => {
                                e.stopPropagation();
                                openTicket(t.id);
                              }}
                              aria-label={tr("Open ticket") + " " + t.public_id}
                              sx={{ alignSelf: { xs: "stretch", sm: "auto" }, minWidth: 76 }}
                            >
                              Open
                            </Button>
                          </Stack>
                        </Box>
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Box>

          {Math.ceil((count || 0) / 10) > 1 && (
            <Box display="flex" justifyContent="center" py={1.5}>
              <Pagination
                page={page}
                count={Math.max(1, Math.ceil((count || 0) / 10))}
                onChange={(_, p) => setPage(p)}
                color="primary"
                showFirstButton
                showLastButton
                size="small"
                siblingCount={0}
              />
            </Box>
          )}
        </Paper>
      )}
    </Box>
  );
}

import React, { useEffect, useState } from "react";
import {
  Alert, Box, Button, CircularProgress, FormControl, IconButton, InputLabel,
  LinearProgress, MenuItem, Select, Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useLocation, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import apiRequest from "../customHooks/apiRequest";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import { TICKETS_API, unwrapData, unwrapList } from "./api";
import SimpleHtmlEditor, { htmlToPlain } from "./SimpleHtmlEditor";
import PendingFilesBar from "./PendingFilesBar";
import TicketLiquidGlass from "./TicketLiquidGlass.jsx";

const fieldSx = (theme) => ({
  "& .MuiOutlinedInput-root": {
    borderRadius: "12px",
    backgroundColor: theme.palette.mode === "dark"
      ? "rgba(35,112,218,0.16)"
      : "rgba(91,157,255,0.12)",
    boxShadow: theme.palette.mode === "dark"
      ? "inset 0 1px 0 rgba(159,205,255,0.08)"
      : "inset 0 1px 0 rgba(255,255,255,0.65)",
    transition: "background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease",
    "& fieldset": {
      borderColor: "rgba(74,144,255,0.28)",
    },
    "&:hover": {
      backgroundColor: theme.palette.mode === "dark" ? "rgba(42,128,242,0.21)" : "rgba(91,157,255,0.18)",
    },
    "&:hover fieldset": {
      borderColor: "rgba(67,145,255,0.62)",
    },
    "&.Mui-focused": {
      backgroundColor: theme.palette.mode === "dark" ? "rgba(39,116,220,0.24)" : "rgba(82,151,255,0.19)",
      boxShadow: "inset 0 0 0 1px rgba(66,145,255,0.18)",
    },
    "&.Mui-focused fieldset": {
      borderColor: "rgba(59,130,246,0.9)",
    },
  },
});

export default function CreateTicket() {
  const { t: tr } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const ticketsPath = location.pathname.startsWith("/dashboard/v1/") ? "/dashboard/v1/tickets" : "/dashboard/tickets";
  const [departments, setDepartments] = useState([]);
  const [services, setServices] = useState([]);
  const [deploys, setDeploys] = useState([]);
  const [departmentId, setDepartmentId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [deployId, setDeployId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState("normal");
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadingDeps, setLoadingDeps] = useState(true);
  const [depsError, setDepsError] = useState("");

  const loadOptions = async () => {
    setLoadingDeps(true);
    setDepsError("");
    try {
      const [depRes, ctxRes] = await Promise.all([
        apiRequest({ method: "GET", url: `${TICKETS_API}/departments/` }),
        apiRequest({ method: "GET", url: `${TICKETS_API}/context/` }),
      ]);
      const deps = unwrapData(depRes);
      setDepartments(Array.isArray(deps) ? deps : unwrapList(depRes));
      const ctx = unwrapData(ctxRes) || {};
      setServices(ctx.services || []);
      setDeploys(ctx.deploys || []);
    } catch (e) {
      setDepsError(e?.response?.data?.message || "Failed to load departments. Check login and API.");
      setDepartments([]);
    } finally {
      setLoadingDeps(false);
    }
  };

  useEffect(() => { loadOptions(); }, []);

  useEffect(() => {
    (async () => {
      try {
        const params = serviceId ? { service_id: serviceId } : {};
        const res = await apiRequest({ method: "GET", url: `${TICKETS_API}/context/`, params });
        const ctx = unwrapData(res) || {};
        setDeploys(ctx.deploys || []);
        setDeployId("");
      } catch { /* optional context lookup */ }
    })();
  }, [serviceId]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const plain = htmlToPlain(body);
    if (!departmentId || subject.trim().length < 3 || !plain) {
      setError("Please fill department, subject (min 3 chars) and message.");
      return;
    }

    setLoading(true);
    try {
      const form = new FormData();
      form.append("department_id", departmentId);
      form.append("subject", subject.trim());

      let raw = body;
      if (raw != null && typeof raw !== "string") {
        if (typeof raw === "object") {
          raw = (typeof raw.html === "string" && raw.html) || (typeof raw.body === "string" && raw.body) || (typeof raw.text === "string" && raw.text) || "";
        } else {
          raw = String(raw);
        }
      }
      const htmlBody = raw && /<[a-z][\s\S]*>/i.test(raw)
        ? raw
        : `<p>${String(raw || "").replace(/\n/g, "<br>")}</p>`;
      form.append("body", htmlBody);
      form.append("priority", priority);
      if (serviceId) form.append("service_id", serviceId);
      if (deployId) form.append("deploy_id", deployId);
      files.forEach((file) => form.append("attachments", file));

      const res = await apiRequest({ method: "POST", url: `${TICKETS_API}/`, data: form });
      const ticket = unwrapData(res);
      navigate(`${ticketsPath}/${ticket.id}`);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to create ticket");
    } finally {
      setLoading(false);
    }
  };

  if (loadingDeps) {
    return (
      <Box sx={{ minHeight: "42vh", display: "grid", placeItems: "center", p: 3 }}>
        <Stack alignItems="center" spacing={1.5}>
          <CircularProgress size={28} />
          <Typography color="text.secondary" variant="body2">{tr("Loading departments…")}</Typography>
        </Stack>
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5 }, maxWidth: 960, mx: "auto" }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 2.25 }}>
        <Tooltip title={tr("Back to tickets")}>
          <IconButton
            onClick={() => navigate(ticketsPath)}
            aria-label={tr("Back to tickets")}
            sx={{
              width: 42,
              height: 42,
              border: 1,
              borderColor: "divider",
              bgcolor: "background.paper",
              boxShadow: "0 5px 16px rgba(15,23,42,0.06)",
            }}
          >
            <ArrowBackIcon />
          </IconButton>
        </Tooltip>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="h5" fontWeight={850}>{tr("Create Ticket")}</Typography>
          <Typography variant="body2" color="text.secondary">
            {tr("Open a new support ticket")}
          </Typography>
        </Box>
        <Box
          sx={{
            display: { xs: "none", sm: "grid" },
            placeItems: "center",
            width: 44,
            height: 44,
            borderRadius: "14px",
            color: "#3989f5",
            background: (theme) => theme.palette.mode === "dark"
              ? "linear-gradient(145deg, rgba(40,117,220,0.28), rgba(10,50,112,0.3))"
              : "linear-gradient(145deg, rgba(101,169,255,0.22), rgba(61,128,235,0.13))",
            boxShadow: (theme) => theme.palette.mode === "dark"
              ? "inset 0 1px 0 rgba(175,215,255,0.2), inset 0 0 18px rgba(44,132,255,0.2)"
              : "inset 0 1px 0 rgba(255,255,255,0.7), inset 0 0 18px rgba(44,132,255,0.12)",
          }}
        >
          <ConfirmationNumberOutlinedIcon />
        </Box>
      </Stack>

      <TicketLiquidGlass data-ticket-glass="create" tone="create" style={{ width: "100%", borderRadius: 22, border: 0 }}>
        <Box
          component="form"
          onSubmit={submit}
          sx={{ p: { xs: 1.75, sm: 2.5, md: 3 } }}
        >
        <Stack spacing={{ xs: 2.25, sm: 2.75 }}>
          <Box>
            <Typography variant="subtitle1" fontWeight={800}>{tr("Ticket details")}</Typography>
            <Typography variant="caption" color="text.secondary">
              {tr("Choose where your request belongs and describe the issue.")}
            </Typography>
          </Box>

          {depsError && (
            <Alert
              severity="error"
              action={<Button color="inherit" size="small" onClick={loadOptions}>{tr("Retry")}</Button>}
            >
              {tr(depsError)}
            </Alert>
          )}
          {!depsError && departments.length === 0 && (
            <Alert severity="warning">{tr("No departments available. Ask an admin to create one.")}</Alert>
          )}
          {error && <Alert severity="error">{tr(error)}</Alert>}

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
              gap: 1.5,
            }}
          >
            <FormControl fullWidth required size="small" sx={fieldSx}>
              <InputLabel>{tr("Department")}</InputLabel>
              <Select label={tr("Department")} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                {departments.map((department) => (
                  <MenuItem key={department.id} value={department.id}>{department.name}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth size="small" sx={fieldSx}>
              <InputLabel>{tr("Priority")}</InputLabel>
              <Select label={tr("Priority")} value={priority} onChange={(e) => setPriority(e.target.value)}>
                <MenuItem value="low">{tr("Low")}</MenuItem>
                <MenuItem value="normal">{tr("Normal")}</MenuItem>
                <MenuItem value="high">{tr("High")}</MenuItem>
                <MenuItem value="urgent">{tr("Urgent")}</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth size="small" sx={fieldSx}>
              <InputLabel>{tr("Service (optional)")}</InputLabel>
              <Select label={tr("Service (optional)")} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <MenuItem value=""><em>{tr("None")}</em></MenuItem>
                {services.map((service) => <MenuItem key={service.id} value={service.id}>{service.name}</MenuItem>)}
              </Select>
            </FormControl>

            <FormControl fullWidth size="small" sx={fieldSx}>
              <InputLabel>{tr("Deploy (optional)")}</InputLabel>
              <Select label={tr("Deploy (optional)")} value={deployId} onChange={(e) => setDeployId(e.target.value)}>
                <MenuItem value=""><em>{tr("None")}</em></MenuItem>
                {deploys.map((deploy) => (
                  <MenuItem key={deploy.id} value={deploy.id}>
                    {deploy.name || deploy.version || String(deploy.id).slice(0, 8)}{deploy.status ? ` · ${deploy.status}` : ""}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          <TextField
            label={tr("Subject")}
            required
            fullWidth
            size="small"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            inputProps={{ maxLength: 255 }}
            sx={fieldSx}
          />

          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 0.9 }}>
              <Typography variant="body2" fontWeight={800}>{tr("Message")}</Typography>
              <Typography variant="caption" color="text.secondary">{tr("You can format text and attach files.")}</Typography>
            </Stack>
            <Box sx={{ minWidth: 0 }}>
              <SimpleHtmlEditor
                value={body}
                onChange={setBody}
                placeholder={tr("Describe your issue…")}
                defaultExpanded
                minHeight={148}
                maxHeight={360}
                compact={false}
                showToolbarToggle
                glass
              />
            </Box>
          </Box>

          <Box>
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" fontWeight={800}>{tr("Attachments")}</Typography>
                <Typography variant="caption" color="text.secondary">{tr("Add screenshots or files that help explain the issue.")}</Typography>
              </Box>
              <Button
                component="label"
                variant="outlined"
                size="small"
                startIcon={<AttachFileRoundedIcon />}
                disabled={loading}
                sx={{ borderRadius: "10px", flexShrink: 0 }}
              >
                {tr("Attach files")}
                <input
                  hidden
                  type="file"
                  multiple
                  onChange={(e) => {
                    setFiles((current) => [...current, ...Array.from(e.target.files || [])].slice(0, 5));
                    e.target.value = "";
                  }}
                />
              </Button>
            </Stack>
            <PendingFilesBar
              glass
              files={files}
              onRemove={(index) => setFiles((current) => current.filter((_, i) => i !== index))}
              onClear={() => setFiles([])}
            />
          </Box>

          {loading && <LinearProgress sx={{ borderRadius: 99, height: 5 }} />}

          <Stack
            direction={{ xs: "column-reverse", sm: "row" }}
            alignItems={{ xs: "stretch", sm: "center" }}
            justifyContent="space-between"
            gap={1.25}
            sx={{ pt: 1.25, borderTop: 1, borderColor: (theme) => alpha(theme.palette.text.primary, 0.1) }}
          >
            <Button onClick={() => navigate(ticketsPath)} color="inherit" disabled={loading}>
              {tr("Cancel")}
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={loading || !departments.length}
              startIcon={<SendRoundedIcon />}
              sx={{ minHeight: 42, px: 2.5, borderRadius: "12px" }}
            >
              {tr(loading ? "Creating…" : "Create Ticket")}
            </Button>
          </Stack>
        </Stack>
        </Box>
      </TicketLiquidGlass>
    </Box>
  );
}

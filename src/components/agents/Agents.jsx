import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Container, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, InputAdornment, Pagination, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { useNavigate, useSearchParams } from "react-router-dom";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import { createAgent, deleteAgent, listAgents, listScopes } from "./agentApi";
import AgentScopePicker from "./AgentScopePicker";
import { getApiErrorMessage } from "../service_detail/errorUtils";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

function provisioningLabel(value) {
  if (value === "dashboard") return "Dashboard";
  if (value === "api_enrollment") return "API enrollment";
  return "Legacy / unspecified";
}

export default function Agents() {
  const { t: tr } = useLocale();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const serviceContext = searchParams.get("service");
  const [agents, setAgents] = useState([]);
  const [agentPage, setAgentPage] = useState(1);
  const [agentCount, setAgentCount] = useState(0);
  const [scopeCatalog, setScopeCatalog] = useState({ scopes: [], defaults: [] });
  const [loading, setLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({ name: "", description: "", scopes: [] });
  const [searchQuery, setSearchQuery] = useState("");
  const [searchedQuery, setSearchedQuery] = useState("");

  const refresh = useCallback(async (pageNumber = 1) => {
    setLoading(true);
    setError("");
    try {
      const [agentsData, scopesData] = await Promise.all([
        listAgents({ page: pageNumber, page_size: 5 }),
        listScopes(),
      ]);
      setAgents(Array.isArray(agentsData.results) ? agentsData.results : Array.isArray(agentsData) ? agentsData : []);
      setAgentCount(Number(agentsData.count) || (Array.isArray(agentsData) ? agentsData.length : 0));
      setAgentPage(pageNumber);
      setScopeCatalog(scopesData);
      setDraft((prev) => ({ ...prev, scopes: prev.scopes.length ? prev.scopes : scopesData.defaults || [] }));
    } catch (e) {
      setError(getApiErrorMessage(e, "Failed to load Agents."));
    } finally {
      setLoading(false);
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => { refresh(1); }, [refresh]);

  const searchAgents = async (event) => {
    event?.preventDefault();
    const normalized = searchQuery.trim();
    if (!normalized) {
      setSearchedQuery("");
      await refresh(1);
      return;
    }

    setLoading(true);
    setError("");
    try {
      // The Agent API caps page_size at five and does not expose a search
      // parameter. Load every page before filtering so search covers the full
      // account list rather than only the currently visible page.
      const firstPage = await listAgents({ page: 1, page_size: 5 });
      const firstResults = Array.isArray(firstPage.results)
        ? firstPage.results
        : Array.isArray(firstPage)
          ? firstPage
          : [];
      const totalCount = Number(firstPage.count) || firstResults.length;
      const totalPages = Math.max(1, Math.ceil(totalCount / 5));
      const remainingPages = [];
      const pageNumbers = Array.from({ length: totalPages - 1 }, (_, index) => index + 2);
      // Keep a small concurrency limit; large accounts should not fan out
      // hundreds of requests at once when the user searches.
      for (let index = 0; index < pageNumbers.length; index += 4) {
        const batch = await Promise.all(
          pageNumbers.slice(index, index + 4).map((page) =>
            listAgents({ page, page_size: 5 })
          )
        );
        remainingPages.push(...batch);
      }
      const allAgents = [
        ...firstResults,
        ...remainingPages.flatMap((page) =>
          Array.isArray(page.results)
            ? page.results
            : Array.isArray(page)
              ? page
              : []
        ),
      ];

      setAgents(allAgents);
      setAgentCount(totalCount);
      setAgentPage(1);
      setSearchedQuery(normalized);
    } catch (e) {
      setError(getApiErrorMessage(e, "Failed to search Agents."));
    } finally {
      setLoading(false);
      setCatalogLoading(false);
    }
  };

  const handleRefresh = () => (
    searchedQuery ? searchAgents() : refresh(agentPage)
  );

  const groupedScopes = useMemo(() => (scopeCatalog.scopes || []).reduce((acc, scope) => {
    (acc[scope.category] ||= []).push(scope);
    return acc;
  }, {}), [scopeCatalog.scopes]);

  const toggleScope = (name) => setDraft((prev) => ({
    ...prev,
    scopes: prev.scopes.includes(name) ? prev.scopes.filter((item) => item !== name) : [...prev.scopes, name],
  }));

  const toggleScopeCategory = (category, scopes) => {
    const names = scopes.map((scope) => scope.name);
    const current = new Set(draft.scopes);
    const fullySelected = names.length > 0 && names.every((name) => current.has(name));
    if (!fullySelected) {
      const newlyGrantedHighRisk = scopes.some(
        (scope) => (scope.destructive || scope.high_risk) && !current.has(scope.name),
      );
      if (
        newlyGrantedHighRisk
        && !window.confirm(
          `Select all permissions in "${category.replace(/_/g, " ")}"? This category includes high-risk or destructive capabilities.`,
        )
      ) return;
      names.forEach((name) => current.add(name));
    } else {
      names.forEach((name) => current.delete(name));
    }
    setDraft((prev) => ({ ...prev, scopes: Array.from(current) }));
  };

  const openCreate = () => {
    setDraft({ name: "", description: "", scopes: scopeCatalog.defaults || [] });
    setDialogOpen(true);
  };

  const submitCreate = async () => {
    if (!draft.name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const result = await createAgent({ name: draft.name.trim(), description: draft.description, scopes: draft.scopes });
      setDialogOpen(false);
      if (result.agent?.id) navigate("/dashboard/agents/" + result.agent.id);
      else if (searchedQuery) await searchAgents();
      else await refresh();
    } catch (e) {
      setError(getApiErrorMessage(e, "Failed to create Agent."));
    } finally { setSaving(false); }
  };

  const removeAgent = (agent) => {
    setDeleteTarget(agent);
  };

  const confirmDeleteAgent = async () => {
    if (!deleteTarget) return;
    const agent = deleteTarget;
    setSaving(true);
    setDeleteTarget(null);
    setError("");
    try {
      await deleteAgent(agent.id);
      const targetPage = agents.length === 1 && agentPage > 1 ? agentPage - 1 : agentPage;
      if (searchedQuery) await searchAgents();
      else await refresh(targetPage);
    } catch (e) {
      setError(getApiErrorMessage(e, "Failed to delete Agent."));
    } finally {
      setSaving(false);
    }
  };

  const filteredAgents = searchedQuery
    ? agents.filter((agent) =>
      [agent.name, agent.description, agent.status, provisioningLabel(agent.provisioning_source)]
        .some((value) => String(value || "").toLocaleLowerCase().includes(searchedQuery.toLocaleLowerCase()))
    )
    : agents;
  const visibleAgentCount = searchedQuery ? filteredAgents.length : agentCount;
  const pageCount = Math.max(1, Math.ceil(visibleAgentCount / 5));
  const visibleAgents = searchedQuery
    ? filteredAgents.slice((agentPage - 1) * 5, agentPage * 5)
    : agents;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 1, sm: 1.5 } }}>
      <Stack spacing={1.75}>
        <Paper
          className="dashboard-page-toolbar"
          elevation={0}
          sx={{
            p: { xs: 0.75, sm: 0.9 },
            border: "1px solid",
            borderColor: "divider",
            borderRadius: "12px",
            bgcolor: "background.paper",
          }}
        >
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Box component="form" onSubmit={searchAgents} sx={{ flex: 1, minWidth: 0 }}>
              <TextField
                fullWidth
                size="small"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={tr("Search agents by name, description or status…")}
                inputProps={{ "aria-label": tr("Search agents") }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <Stack direction="row" alignItems="center" spacing={0.2}>
                      {searchQuery ? (
                        <IconButton
                          size="small"
                          type="button"
                          aria-label={tr("Clear search")}
                          onClick={() => {
                            setSearchQuery("");
                            setSearchedQuery("");
                            void refresh(1);
                          }}
                        >
                          <CloseRoundedIcon fontSize="small" />
                        </IconButton>
                      ) : null}
                      <Tooltip title={tr("Search")}>
                        <IconButton
                          size="small"
                          type="submit"
                          aria-label={tr("Search agents")}
                          sx={{ width: 30, height: 30, borderRadius: "8px", color: "primary.main", bgcolor: "action.hover" }}
                        >
                          <SearchRoundedIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  ),
                }}
                sx={{
                  "& .MuiOutlinedInput-root": { minHeight: 38, borderRadius: "9px", bgcolor: "action.hover" },
                  "& .MuiOutlinedInput-input": { py: 0.85, fontSize: 12.5 },
                }}
              />
            </Box>
            <Tooltip title={tr("Refresh")}>
              <span>
                <IconButton
                  onClick={handleRefresh}
                  disabled={loading}
                  aria-label={tr("Refresh agents")}
                  sx={{ width: 36, height: 36, border: "1px solid", borderColor: "divider", borderRadius: "9px", flexShrink: 0 }}
                >
                  <RefreshRoundedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={tr("Create agent")}>
              <IconButton
                onClick={openCreate}
                disabled={saving}
                aria-label={tr("Create agent")}
                sx={{ display: { xs: "inline-flex", sm: "none" }, width: 36, height: 36, border: "1px solid", borderColor: "divider", borderRadius: "9px", color: "primary.main", flexShrink: 0 }}
              >
                <AddRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Button
              variant="contained"
              size="small"
              startIcon={<AddRoundedIcon />}
              onClick={openCreate}
              disabled={saving}
              sx={{ display: { xs: "none", sm: "inline-flex" }, minHeight: 36, px: 1.5, borderRadius: "9px", fontWeight: 800, whiteSpace: "nowrap" }}
            >
              {tr("Create agent")}
            </Button>
          </Stack>
        </Paper>

        {serviceContext ? <Alert severity="info" sx={{ borderRadius: "12px" }}>
          {tr("You arrived here from a service. Agents remain account-level resources; the service is only navigation context.")}
        </Alert> : null}

        {error ? <Alert severity="error" sx={{ borderRadius: "12px" }} action={<IconButton color="inherit" onClick={handleRefresh}><RefreshRoundedIcon /></IconButton>}>{tr(error)}</Alert> : null}

        {loading ? <Box sx={{ py: 10, display: "flex", justifyContent: "center" }}><CircularProgress /></Box> : visibleAgentCount === 0 ? (
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 5 }, borderRadius: "14px", textAlign: "center" }}>
            <SmartToyOutlinedIcon sx={{ fontSize: 42, color: "primary.main" }} />
            <Typography variant="h6" sx={{ mt: 1.2, fontWeight: 850 }}>
              {searchedQuery ? tr("No Agents match your search.") : tr("No Agents yet")}
            </Typography>
            {!searchedQuery ? (
              <>
                <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 560, mx: "auto" }}>
                  {tr("Create an Agent, grant only the scopes it needs, then issue a short-lived credential for your automation client.")}
                </Typography>
                <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={openCreate} sx={{ mt: 2, borderRadius: "9px" }}>{tr("Create your first agent")}</Button>
              </>
            ) : (
              <Button size="small" onClick={() => { setSearchQuery(""); setSearchedQuery(""); void refresh(1); }} sx={{ mt: 1 }}>
                {tr("Clear search")}
              </Button>
            )}
          </Paper>
        ) : (
          <Stack spacing={1.25}>
            {visibleAgents.map((agent) => (
              <Paper key={agent.id} className="dashboard-interactive-card" variant="outlined" sx={{ p: { xs: 1.75, sm: 2 }, borderRadius: "14px" }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ xs: "stretch", md: "center" }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={0.8} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Typography variant="subtitle1" sx={{ fontWeight: 850 }}>{agent.name}</Typography>
                      <Chip size="small" label={tr(agent.status)} color={agent.status === "active" ? "success" : agent.status === "disabled" ? "warning" : "default"} sx={{ height: 23, fontWeight: 700 }} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>{agent.description || tr("No description")}</Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                      <Chip size="small" variant="outlined" label={agent.scope_count + " " + tr("scopes")} />
                      <Chip size="small" variant="outlined" label={agent.active_credential_count + " " + tr("active credentials")} />
                      <Chip size="small" variant="outlined" label={tr("Provisioned via") + " " + tr(provisioningLabel(agent.provisioning_source))} />
                      <Typography variant="caption" color="text.secondary" sx={{ alignSelf: "center" }}>
                        {tr("Last used")} {agent.last_used_at ? new Date(agent.last_used_at).toLocaleString() : tr("never")}
                      </Typography>
                    </Stack>
                  </Box>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignSelf: { xs: "stretch", md: "center" } }}>
                    <Button variant="outlined" endIcon={<ArrowForwardRoundedIcon />} onClick={() => navigate("/dashboard/agents/" + agent.id)} sx={{ borderRadius: "9px", fontWeight: 750 }}>
                      {tr("Manage")}
                    </Button>
                    <Button
                      variant="outlined"
                      color="error"
                      startIcon={<DeleteOutlineRoundedIcon />}
                      onClick={() => removeAgent(agent)}
                      disabled={saving}
                      sx={{ borderRadius: "9px", fontWeight: 750 }}
                    >
                      {tr("Delete")}
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}

        {pageCount > 1 ? (
          <Stack spacing={0.75} alignItems="center" sx={{ pt: 0.5 }}>
            <Pagination
              count={pageCount}
              page={agentPage}
              onChange={(_, value) => searchedQuery ? setAgentPage(value) : refresh(value)}
              disabled={loading}
              shape="rounded"
              color="primary"
            />
            <Typography variant="caption" color="text.secondary">
              {tr("Page")} {agentPage} {tr("of")} {pageCount} · {visibleAgentCount} {tr("Agents")}
            </Typography>
          </Stack>
        ) : null}
      </Stack>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !saving && setDeleteTarget(null)}
        fullWidth
        maxWidth="xs"
        PaperProps={{ sx: { borderRadius: "16px", overflow: "hidden" } }}
      >
        <DialogTitle sx={{ pb: 1.2, fontWeight: 900, letterSpacing: "-0.02em" }}>
          {tr("Delete Agent")}
        </DialogTitle>
        <DialogContent dividers sx={{ py: 2.25 }}>
          <Stack spacing={1.5}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: "9px",
                display: "grid",
                placeItems: "center",
                bgcolor: "error.main",
                color: "error.contrastText",
              }}
            >
              <DeleteOutlineRoundedIcon />
            </Box>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 850 }}>
                {tr("Delete")} {deleteTarget?.name || tr("this Agent")} {tr("permanently?")}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.55, lineHeight: 1.65 }}>
                {tr("This cannot be undone. All credentials, enrollment tokens and idempotency records belonging to this Agent will be deleted.")}
              </Typography>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.75, gap: 1 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={saving}>
            {tr("Cancel")}
          </Button>
          <Button
            variant="contained"
            color="error"
            startIcon={<DeleteOutlineRoundedIcon />}
            onClick={confirmDeleteAgent}
            disabled={saving}
            sx={{ borderRadius: "9px", fontWeight: 800 }}
          >
            {tr(saving ? "Deleting…" : "Delete permanently")}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontWeight: 850 }}>{tr("Create Agent")}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <TextField autoFocus fullWidth label={tr("Name")} value={draft.name} onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))} helperText={tr("Use a stable name such as claude-prod or ci-deployer.")} disabled={saving} />
            <TextField fullWidth multiline minRows={2} label={tr("Description")} value={draft.description} onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))} disabled={saving} />
            <Divider />
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                <Typography variant="subtitle2" sx={{ fontWeight: 850 }}>{tr("Initial scopes")}</Typography>
                <Stack direction="row" spacing={0.75}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      const highRiskCount = (scopeCatalog.scopes || []).filter(
                        (scope) => scope.destructive || scope.high_risk,
                      ).length;
                      if (
                        highRiskCount > 0 &&
                        !window.confirm(
                          "Select all Agent scopes? This grants every available high-risk capability, including elevated shell and destructive operations.",
                        )
                      ) {
                        return;
                      }
                      setDraft((prev) => ({
                        ...prev,
                        scopes: (scopeCatalog.scopes || []).map((scope) => scope.name),
                      }));
                    }}
                    disabled={saving || catalogLoading || !(scopeCatalog.scopes || []).length}
                    sx={{ borderRadius: "9px", fontWeight: 750 }}
                  >
                    {tr("All")}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setDraft((prev) => ({
                      ...prev,
                      scopes: [...(scopeCatalog.defaults || [])],
                    }))}
                    disabled={saving || catalogLoading}
                    sx={{ borderRadius: "9px", fontWeight: 750 }}
                  >
                    {tr("Reset")}
                  </Button>
                </Stack>
              </Stack>
              {catalogLoading ? (
                <CircularProgress size={20} />
              ) : (
                <AgentScopePicker
                  groups={groupedScopes}
                  selectedScopes={draft.scopes}
                  onToggleScope={toggleScope}
                  onToggleCategory={toggleScopeCategory}
                  disabled={saving}
                />
              )}
              {!catalogLoading && !(scopeCatalog.scopes || []).length ? <Typography color="text.secondary">{tr("No scope metadata available.")}</Typography> : null}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>{tr("Cancel")}</Button>
          <Button variant="contained" onClick={submitCreate} disabled={saving || !draft.name.trim()}>{tr(saving ? "Creating…" : "Create agent")}</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
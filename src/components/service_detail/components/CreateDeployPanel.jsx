import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  Paper,
  Typography,
  Box,
  Stack,
  Chip,
  Button,
  TextField,
  Alert,
  Divider,
  CircularProgress,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stepper,
  Step,
  StepLabel,
  IconButton,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import DeployCard from "./DeployCard";
import {
  isDbPlatform,
  getDbCredentialRotationPolicy,
  generateDbCredentials,
  buildDjangoConfigSuggestion,
} from "../utils";
import { DEPLOY_BASE } from "../constants";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import SearchIcon from "@mui/icons-material/Search";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ConfigBuilder from "./ConfigBuilder";
import apiRequest from "../../customHooks/apiRequest";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";
import { getApiErrorMessage } from "../errorUtils";

export default function CreateDeployPanel({
  formState,
  formActions,
  editState,
  editActions,
  deployState,
  deployActions,
  deployPermissions: deployPermissionsProp = null,
  isServiceOwner: isServiceOwnerProp = true,
  meId: meIdProp = null,
  planPlatform,
  planCpu,
  planRam,
  service,
  error,
}) {
  const { t } = useLocale();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const wasEditingRef = useRef(false);
  const {
    name,
    version,
    config,
    zipFile,
    createPlatform,
    createDbFields,
    submitting,
    zipInputRef,
  } = formState;
  const {
    setName,
    setVersion,
    setConfig,
    setZipFile,
    setCreatePlatform,
    setCreateDbFields,
    handleCreate,
  } = formActions;

  const {
    editingDeployId,
    editData,
    editDbFields,
    editOriginalName,
    editZipFile,
    editZipInputRef,
  } = editState;
  const {
    setEditData,
    setEditDbFields,
    setEditZipFile,
    handleUpdateDeploy,
    handleCancelEdit,
  } = editActions;

  const { deploys, deploysLoading, pageInfo, candidateDeployId, activeDeployId, actionState } =
    deployState;
  const {
    handleSelectDeploy,
    handleUnselectDeploy,
    handleEditClick,
    openConfirm,
    handlePrev,
    handleNext,
    handleDownloadZip,
  } = deployActions;
  const deployPermissions = deployPermissionsProp || {};
  const isServiceOwner = Boolean(isServiceOwnerProp);
  const canCreateDeploy = isServiceOwner || Boolean(deployPermissions.can_deploy_add);
  const meId = meIdProp;
  const managedByApplication = Boolean(
    service?.source_kind === "catalog" || service?.application_instance_id
  );

  const effectivePlatform = planPlatform || createPlatform || "docker";
  const isDb = editingDeployId
    ? isDbPlatform(editData.platform || planPlatform || createPlatform)
    : isDbPlatform(effectivePlatform);
  const editDbPlatform = editData.platform || planPlatform || createPlatform || "";
  const rotationPolicy = editingDeployId && isDb
    ? getDbCredentialRotationPolicy(editDbPlatform)
    : null;

  // --- Fill automatically (DB credentials) ---
  // Generates a random, DB-safe set of credentials client-side (no API
  // round-trip — secrets never leave the browser) and fills them into
  // whichever field-set is active (create or edit).
  const [filling, setFilling] = useState(false);
  const handleFillAutomatically = useCallback(() => {
    const platform = editingDeployId
      ? (editData.platform || planPlatform || createPlatform || "")
      : effectivePlatform;
    const creds = generateDbCredentials(platform);
    setFilling(true);
    // Tiny delay so the spinner is visible (otherwise it flickers too fast).
    setTimeout(() => {
      if (editingDeployId) {
        const editableCredentials = new Set(
          getDbCredentialRotationPolicy(platform).editableFields,
        );
        const supportedCreds = Object.fromEntries(
          Object.entries(creds).filter(([key]) => editableCredentials.has(key)),
        );
        setEditDbFields((f) => ({ ...f, ...supportedCreds }));
      } else {
        setCreateDbFields((f) => ({ ...f, ...creds }));
      }
      setFilling(false);
    }, 150);
  }, [editingDeployId, editData.platform, planPlatform, createPlatform, effectivePlatform, setEditDbFields, setCreateDbFields]);

  // --- Inspect & suggest config ---
  // Uploads the selected zip to /deploy/inspect_zip/ which reuses the
  // existing platform_bridge.enrich_config_from_project() to auto-detect
  // platform, server_type (WSGI/ASGI), entry_point, etc.  The returned
  // suggested_config is formatted as JSON and pasted into the config
  // textarea.  Only available for new deploys (not edit mode).
  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState(null);
  const [inspectError, setInspectError] = useState(null);

  const handleInspectZip = useCallback(async () => {
    const file = zipFile;
    if (!file) return;
    setInspecting(true);
    setInspectError(null);
    setInspectResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      // Plan resources → backend suggests worker_count from CPU/RAM.
      if (planCpu != null && planCpu !== "") fd.append("max_cpu", String(planCpu));
      if (planRam != null && planRam !== "") fd.append("max_ram", String(planRam));
      const resp = await apiRequest({
        method: "POST",
        url: `${DEPLOY_BASE}inspect_zip/`,
        data: fd,
      });
      if (resp.data?.result === "success") {
        setInspectResult(resp.data);
      } else {
        setInspectError(getApiErrorMessage(resp.data, "Inspection failed."));
      }
    } catch (e) {
      setInspectError(getApiErrorMessage(e, "Inspection failed."));
    } finally {
      setInspecting(false);
    }
  }, [zipFile, planCpu, planRam]);

  const handleApplySuggestedConfig = useCallback(() => {
    if (!inspectResult) return;
    const jsonStr = buildDjangoConfigSuggestion(inspectResult);
    if (jsonStr) setConfig(jsonStr);
  }, [inspectResult, setConfig]);

  useEffect(() => {
    if (editingDeployId) {
      setWizardOpen(true);
      setWizardStep(0);
      wasEditingRef.current = true;
    } else if (wasEditingRef.current) {
      setWizardOpen(false);
      setWizardStep(0);
      wasEditingRef.current = false;
    }
  }, [editingDeployId]);

  const openCreateWizard = () => {
    setWizardStep(0);
    setWizardOpen(true);
  };

  const closeWizard = () => {
    if (editingDeployId) handleCancelEdit();
    setWizardOpen(false);
    setWizardStep(0);
  };

  const handleWizardSubmit = async (event) => {
    event.preventDefault();
    if (wizardStep < 2) {
      setWizardStep((step) => Math.min(2, step + 1));
      return;
    }
    if (editingDeployId) {
      await handleUpdateDeploy(editingDeployId);
      return;
    }
    const created = await handleCreate(event);
    if (created) {
      setWizardOpen(false);
      setWizardStep(0);
    }
  };

  const canAdvance = wizardStep === 0
    ? String(editingDeployId ? editData?.name || "" : name || "").trim().length >= 4
    : wizardStep === 1
      ? isDb || Boolean(editingDeployId) || Boolean(zipFile)
      : true;

  const reviewName = editingDeployId ? editData?.name : name;
  const reviewVersion = editingDeployId ? editData?.version : version;
  const reviewPlatform = (editingDeployId ? editData?.platform : planPlatform || createPlatform) || "docker";
  const reviewSource = isDb
    ? "Database configuration"
    : zipFile?.name || editZipFile?.name || (editingDeployId ? "Keep existing package" : "No package selected");

  const deploysGrid = (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "1fr",
          sm: "repeat(2, minmax(0, 1fr))",
        },
        gap: { xs: 1.1, sm: 1.35 },
        maxWidth: "100%",
      }}
    >
      {deploys.map((deploy) => {
        const deployId = String(deploy.id ?? deploy.pk ?? "");
        const isSelected = !managedByApplication && candidateDeployId !== "" && String(candidateDeployId) === deployId;
        const isActive = activeDeployId !== "" && String(activeDeployId) === deployId;

        return (
          <DeployCard
            key={deploy.id ?? deploy.pk}
            deploy={deploy}
            isSelected={isSelected}
            isActive={isActive}
            actionState={actionState[deploy.id] ?? {}}
            canSelect={!managedByApplication && (isServiceOwner || !!deployPermissions.can_deploy_select)}
            canEdit={
              isServiceOwner
              || !!deployPermissions.can_deploy_edit_others
              || (
                !!deployPermissions.can_deploy_edit
                && String(deploy.created_by ?? deploy.created_by_id ?? "") === String(meId ?? "")
              )
            }
            canDelete={
              isServiceOwner
              || !!deployPermissions.can_deploy_remove_others
              || (
                !!deployPermissions.can_deploy_remove
                && String(deploy.created_by ?? deploy.created_by_id ?? "") === String(meId ?? "")
              )
            }
            canDownload={isServiceOwner || !!deployPermissions.can_deploy_download}
            onEdit={handleEditClick}
            onSelect={handleSelectDeploy}
            onUnselect={handleUnselectDeploy}
            onDelete={(d) =>
              openConfirm(
                "delete",
                d.id,
                t("Delete deploy"),
                t(`Delete deploy "${d.name}"?`)
              )
            }
            onDownload={handleDownloadZip}
          />
        );
      })}
    </Box>
  );

  return (
    <TranslatedTextTree>
    <Stack
      spacing={0}
      sx={{
        maxWidth: "100%",
        width: "100%",
        minWidth: 0,
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          lg: canCreateDeploy ? "minmax(250px, .72fr) minmax(0, 1.8fr)" : "minmax(0, 1fr)",
        },
        gap: { xs: 1.1, md: 1.35 },
        alignItems: "start",
        "& .service-deploy-create-card": {
          gridColumn: { xs: "1 / -1", lg: "1" },
          position: { lg: "sticky" },
          top: { lg: 104 },
        },
        "& .service-deploy-list-card": {
          gridColumn: { xs: "1 / -1", lg: canCreateDeploy ? "2" : "1 / -1" },
          minWidth: 0,
        },
      }}
    >

      {canCreateDeploy ? (
        <Paper
          className="service-deploy-create-card"
          elevation={0}
          sx={{
            p: { xs: 1.25, sm: 1.5 },
            borderRadius: 2.5,
            border: "1px solid",
            borderColor: "divider",
            backgroundImage: (theme) => theme.palette.mode === "dark"
              ? "linear-gradient(115deg, rgba(30,41,59,0.42), rgba(15,23,42,0.22))"
              : "linear-gradient(115deg, rgba(255,255,255,0.92), rgba(238,245,255,0.62))",
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            alignItems={{ xs: "stretch", sm: "center" }}
            justifyContent="space-between"
            spacing={1}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" sx={{ fontWeight: 850, lineHeight: 1.25 }}>
                Create deploy
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                Start a guided setup to configure and create a new deployment for this service.
              </Typography>
            </Box>
            <Button
              onClick={openCreateWizard}
              variant="contained"
              startIcon={<AddIcon />}
              sx={{ alignSelf: { xs: "stretch", sm: "center" }, flexShrink: 0, fontWeight: 850, px: 2.25 }}
            >
              Create deploy
            </Button>
          </Stack>
        </Paper>
      ) : null}

      <Dialog
        open={wizardOpen}
        onClose={closeWizard}
        fullWidth
        maxWidth="md"
        fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: { xs: 0, sm: 3 }, maxHeight: { sm: "min(92vh, 900px)" }, overflow: "hidden" } }}
      >
        <DialogTitle sx={{ px: { xs: 2, sm: 3 }, pt: 2.25, pb: 1.5 }}>
          <Stack direction="row" alignItems="center" spacing={1.25}>
            <Box sx={{ width: 38, height: 38, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: editingDeployId ? "warning.light" : "primary.main", color: editingDeployId ? "warning.contrastText" : "primary.contrastText", flexShrink: 0 }}>
              {editingDeployId ? <EditIcon fontSize="small" /> : <AddIcon fontSize="small" />}
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 900, lineHeight: 1.2 }}>
                {editingDeployId ? "Edit deployment" : "Create a deployment"}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {editingDeployId ? "Review the existing revision and save your changes." : "A guided setup for a new service deployment."}
              </Typography>
            </Box>
            <IconButton onClick={closeWizard} size="small" aria-label={t("Close wizard")}><CloseRoundedIcon /></IconButton>
          </Stack>
          <Stepper activeStep={wizardStep} alternativeLabel sx={{ mt: 2.25, "& .MuiStepLabel-label": { fontSize: { xs: 10.5, sm: 12 }, mt: 0.6, fontWeight: 700 }, "& .MuiStepIcon-root": { fontSize: 22 }, "& .MuiStepConnector-line": { borderColor: "divider" } }}>
            {["Details", "Configure", "Review"].map((label) => <Step key={label}><StepLabel>{t(label)}</StepLabel></Step>)}
          </Stepper>
        </DialogTitle>

        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 2.25, overflowY: "auto" }}>
          <Box component="form" className="create-deploy-form" onSubmit={handleWizardSubmit}>
            <Box sx={{ display: wizardStep === 0 ? "block" : "none" }}>
          <TextField
            fullWidth
            label="Name"
            size="small"
            value={editingDeployId ? editData.name : name}
            onChange={(e) =>
              editingDeployId
                ? setEditData((d) => ({ ...d, name: e.target.value }))
                : setName(e.target.value)
            }
            helperText="At least 4 characters."
            sx={{ mb: 1.5 }}
          />

          <TextField
            fullWidth
            label="Version"
            size="small"
            value={editingDeployId ? editData.version : version}
            onChange={(e) =>
              editingDeployId
                ? setEditData((d) => ({ ...d, version: e.target.value }))
                : setVersion(e.target.value)
            }
            sx={{ mb: 1.5 }}
          />

          <Box sx={{ mb: 1.5 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block", mb: 0.75, fontWeight: 600 }}
            >
              Platform (from service plan)
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Chip
                label={
                  (planPlatform || createPlatform || "docker") +
                  (isDbPlatform(planPlatform || createPlatform)
                    ? " · database"
                    : " · app")
                }
                color={
                  isDbPlatform(planPlatform || createPlatform)
                    ? "info"
                    : "default"
                }
                size="small"
                sx={{ fontWeight: 600 }}
              />
              {!planPlatform ? (
                <Typography variant="caption" color="warning.main">
                  Plan has no platform — defaulting to docker.
                </Typography>
              ) : null}
            </Stack>
          </Box>


              <Stack direction="row" justifyContent="flex-end" sx={{ mt: 0.5 }}>
                <Button
                  size="small"
                  color="inherit"
                  onClick={() => {
                    setName("");
                    setVersion("");
                    setConfig("");
                    setZipFile(null);
                    setCreatePlatform(planPlatform || "docker");
                    setCreateDbFields({ root_password: "", password: "", username: "", database: "", port: "", env: "" });
                    setInspectResult(null);
                    setInspectError(null);
                    if (zipInputRef.current) zipInputRef.current.value = "";
                  }}
                >
                  Reset fields
                </Button>
              </Stack>
            </Box>

            <Box sx={{ display: wizardStep === 1 ? "block" : "none" }}>
          {isDb ? (
            <Box sx={{ mb: 1.5 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", mb: 1.25 }}
              >
                DB credentials are stored in the deployment configuration. After
                changing supported values, a new immutable revision is saved;
                rebuild the service to apply it. Existing data volumes are preserved.
              </Typography>
              {rotationPolicy ? (
                <Alert severity="info" sx={{ mb: 1.5, py: 0.25 }}>
                  <Typography variant="caption">{rotationPolicy.description}</Typography>
                </Alert>
              ) : null}

              {/* Fill automatically — generates a random, DB-safe username +
                  password + database name.  Saves the user from having to
                  invent secure credentials manually. */}
              <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 1 }}>
                <Tooltip title={editingDeployId && !rotationPolicy?.canGenerateCredentials
                  ? "This database engine does not support in-place credential rotation."
                  : "Generate supported database credentials."}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={filling ? <CircularProgress size={14} /> : <AutoFixHighIcon fontSize="small" />}
                    onClick={handleFillAutomatically}
                    disabled={filling || Boolean(editingDeployId && !rotationPolicy?.canGenerateCredentials)}
                    sx={{ borderRadius: 1.5, textTransform: "none", fontWeight: 600 }}
                  >
                    Fill automatically
                  </Button>
                </Tooltip>
              </Box>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 1.5,
                }}
              >
                {["username", "password", "root_password", "database", "port"].map(
                  (field) => {
                    const editing = Boolean(editingDeployId);
                    const isPasswordField = field === "password" || field === "root_password";
                    const isCredentialField = ["username", "password", "root_password", "database"].includes(field);
                    const credentialEditable = !editing || Boolean(rotationPolicy?.editableFields.includes(field));
                    return (
                      <TextField
                        key={field}
                        fullWidth
                        size="small"
                        type="text"
                        disabled={editing && isCredentialField && !credentialEditable}
                        helperText={editing && isCredentialField && !credentialEditable
                          ? "In-place changes are not supported by this database engine."
                          : undefined}
                        label={field.replace(/_/g, " ")}
                        placeholder={
                          (isPasswordField && editing)
                            ? "Leave empty to keep current"
                            : ""
                        }
                        value={
                          editing
                            ? editDbFields[field] || ""
                            : createDbFields[field] || ""
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (editing) {
                            setEditDbFields((f) => ({ ...f, [field]: val }));
                          } else {
                            setCreateDbFields((f) => ({ ...f, [field]: val }));
                          }
                        }}
                      />
                    );
                  }
                )}
              </Box>
              <TextField
                fullWidth
                size="small"
                multiline
                rows={2}
                label="Extra env (JSON object)"
                helperText={editingDeployId
                  ? "Only non-secret environment settings can be changed here. Database credentials must use the supported fields above."
                  : undefined}
                sx={{ mt: 1.5 }}
                value={
                  editingDeployId
                    ? editDbFields.env || ""
                    : createDbFields.env || ""
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (editingDeployId)
                    setEditDbFields((f) => ({ ...f, env: val }));
                  else setCreateDbFields((f) => ({ ...f, env: val }));
                }}
              />
            </Box>
          ) : (
            <>
              <ConfigBuilder
                platform={effectivePlatform}
                configText={
                  editingDeployId
                    ? typeof editData.config === "object" && editData.config !== null
                      ? JSON.stringify(editData.config)
                      : editData.config || ""
                    : config
                }
                onChange={(value) =>
                  editingDeployId
                    ? setEditData((d) => ({ ...d, config: value }))
                    : setConfig(value)
                }
                inspectResult={inspectResult}
                disabled={submitting || Boolean(actionState[editingDeployId]?.updating)}
              />

              <Box
                sx={{
                  display: "flex",
                  gap: 1.25,
                  alignItems: "center",
                  mb: 1.5,
                  flexWrap: "wrap",
                }}
              >
                {!editingDeployId ? (
                  <>
                    <Button
                      variant="outlined"
                      component="label"
                      size="small"
                      sx={{ borderRadius: 1.5, textTransform: "none", fontWeight: 600 }}
                    >
                      Choose .zip
                      <input
                        type="file"
                        hidden
                        accept=".zip"
                        ref={zipInputRef}
                        onChange={(e) => {
                          setZipFile(e.target.files?.[0] || null);
                          // Reset previous inspection result when a new file is picked.
                          setInspectResult(null);
                          setInspectError(null);
                        }}
                      />
                    </Button>
                    <Typography variant="body2" color="text.secondary">
                      {zipFile
                        ? `${zipFile.name} (${Math.round(zipFile.size / 1024)} KB)`
                        : "Required for app deploys"}
                    </Typography>
                    {/* Inspect & suggest config — uploads the zip to the
                        backend, which reuses platform_bridge to auto-detect
                        Django/Flask/Node/etc. and suggests a config JSON.
                        Only available for new deploys (not edit mode) and
                        only when a zip is selected. */}
                    {zipFile && (
                      <Tooltip title="Inspect the uploaded zip and auto-fill the config JSON based on detected framework (Django/Flask/Node/etc.).">
                        <Button
                          size="small"
                          variant="outlined"
                          color="secondary"
                          startIcon={inspecting ? <CircularProgress size={14} /> : <SearchIcon fontSize="small" />}
                          onClick={handleInspectZip}
                          disabled={inspecting}
                          sx={{ borderRadius: 1.5, textTransform: "none", fontWeight: 600 }}
                        >
                          {inspecting ? "Inspecting…" : "Inspect & suggest config"}
                        </Button>
                      </Tooltip>
                    )}
                  </>
                ) : (
                  <>
                    <Button
                      variant="outlined"
                      component="label"
                      size="small"
                      sx={{ borderRadius: 1.5, textTransform: "none", fontWeight: 600 }}
                    >
                      Replace .zip
                      <input
                        type="file"
                        hidden
                        accept=".zip"
                        ref={editZipInputRef}
                        onChange={(e) =>
                          setEditZipFile(e.target.files?.[0] || null)
                        }
                      />
                    </Button>
                    <Typography variant="body2" color="text.secondary">
                      {editZipFile
                        ? editZipFile.name
                        : "Optional — leave empty to keep current"}
                    </Typography>
                  </>
                )}
              </Box>

              {/* Inspect result banner — shows detected platform/framework
                  and offers to apply the suggested config JSON. */}
              {inspectError && (
                <Alert severity="warning" sx={{ mb: 1.5 }} onClose={() => setInspectError(null)}>
                  {t(inspectError)}
                </Alert>
              )}
              {inspectResult && (
                <Alert
                  severity="success"
                  sx={{ mb: 1.5 }}
                  onClose={() => setInspectResult(null)}
                  action={
                    <Button
                      size="small"
                      color="inherit"
                      variant="outlined"
                      onClick={handleApplySuggestedConfig}
                      sx={{ borderRadius: 1.5, textTransform: "none", fontWeight: 600 }}
                    >
                      Apply suggested config
                    </Button>
                  }
                >
                  <Box component="div" sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, alignItems: "center" }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Detected:
                    </Typography>
                    {inspectResult.platform && (
                      <Chip label={inspectResult.platform} size="small" color="primary" />
                    )}
                    {inspectResult.framework && (
                      <Chip label={inspectResult.framework} size="small" variant="outlined" />
                    )}
                    {inspectResult.server_type && (
                      <Chip label={inspectResult.server_type.toUpperCase()} size="small" variant="outlined" />
                    )}
                    {inspectResult.django_settings_module && (
                      <Chip label={inspectResult.django_settings_module} size="small" variant="outlined" />
                    )}
                  </Box>
                  {inspectResult.platform === "fastapi" && (
                    <Box sx={{ mt: 0.75 }}>
                      {(() => {
                        const profile = inspectResult.fastapi_profile || inspectResult.suggested_config?.fastapi || {};
                        return (
                          <>
                            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                              {inspectResult.python_version && <Chip label={`Python ${inspectResult.python_version}`} size="small" variant="outlined" />}
                              {inspectResult.package_manager && <Chip label={inspectResult.package_manager} size="small" variant="outlined" />}
                              {profile.entrypoint && <Chip label={`Entry: ${profile.entrypoint}`} size="small" color="success" variant="outlined" />}
                              {profile.runtime_working_directory && <Chip label={`App dir: ${profile.runtime_working_directory}`} size="small" variant="outlined" />}
                              {profile.healthcheck_path && <Chip label={`Health: ${profile.healthcheck_path}`} size="small" variant="outlined" />}
                              {(profile.database_drivers || []).map((x) => <Chip key={`inspect-db-${x}`} label={`DB: ${x}`} size="small" variant="outlined" />)}
                              {(profile.cache_drivers || []).map((x) => <Chip key={`inspect-cache-${x}`} label={`Cache: ${x}`} size="small" variant="outlined" />)}
                              {(profile.task_queues || []).map((x) => <Chip key={`inspect-queue-${x}`} label={`Jobs: ${x}`} size="small" variant="outlined" />)}
                              {(profile.middleware || []).map((x) => <Chip key={`inspect-mw-${x}`} label={x} size="small" variant="outlined" />)}
                              {profile.websockets && <Chip label="WebSockets" size="small" variant="outlined" />}
                              {profile.lifespan && <Chip label="Lifespan" size="small" variant="outlined" />}
                            </Stack>
                            {profile.entrypoint ? (
                              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
                                PassDeployer will run the detected application with the resolved source root; no manual `start_command` is needed unless you intentionally override the runtime.
                              </Typography>
                            ) : null}
                          </>
                        );
                      })()}
                      {!inspectResult.entrypoint && !(inspectResult.suggested_config?.fastapi?.entrypoint) && (
                        <Typography variant="caption" color="warning.main" sx={{ display: "block", mt: 0.75 }}>
                          FastAPI was detected, but no ASGI app object or configured entrypoint was found. Add `app = FastAPI()` or configure `[tool.fastapi] entrypoint` in pyproject.toml.
                        </Typography>
                      )}
                    </Box>
                  )}
                  {inspectResult.markers && inspectResult.markers.length > 0 && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                      Markers: {inspectResult.markers.join(", ")}
                    </Typography>
                  )}
                </Alert>
              )}
            </>
          )}


            </Box>

            <Box sx={{ display: wizardStep === 2 ? "block" : "none" }}>
              <Stack spacing={1.5}>
                <Box>
                  <Typography variant="subtitle1" fontWeight={900}>Review deployment</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Check the details below before {editingDeployId ? "saving your changes" : "creating the deployment"}.
                  </Typography>
                </Box>
                <Paper elevation={0} variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, bgcolor: "action.hover" }}>
                  <Stack spacing={1.2} divider={<Divider flexItem />}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                      <Typography variant="body2" color="text.secondary">Name</Typography>
                      <Typography variant="body2" fontWeight={800} sx={{ textAlign: "right", overflowWrap: "anywhere" }}>{reviewName || "—"}</Typography>
                    </Box>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                      <Typography variant="body2" color="text.secondary">Version</Typography>
                      <Typography variant="body2" fontWeight={800}>{reviewVersion || "—"}</Typography>
                    </Box>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                      <Typography variant="body2" color="text.secondary">Platform</Typography>
                      <Chip size="small" label={reviewPlatform} color={isDbPlatform(reviewPlatform) ? "info" : "default"} variant="outlined" />
                    </Box>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                      <Typography variant="body2" color="text.secondary">Source</Typography>
                      <Typography variant="body2" fontWeight={800} sx={{ textAlign: "right", overflowWrap: "anywhere", maxWidth: "65%" }}>{reviewSource}</Typography>
                    </Box>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                      <Typography variant="body2" color="text.secondary">Configuration</Typography>
                      <Typography variant="body2" fontWeight={800} sx={{ textAlign: "right" }}>
                        {isDb ? "Database settings and credentials" : "Runtime configuration"}
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>
                {inspectResult ? <Alert severity="success" sx={{ borderRadius: 2 }}>Detected {inspectResult.framework || inspectResult.platform || "project configuration"} from the uploaded package.</Alert> : null}
                <Alert severity="info" sx={{ borderRadius: 2 }}>
                  {isDb ? "Database secrets are not displayed in this review." : "The uploaded ZIP package and runtime configuration will be attached to this deployment."}
                </Alert>
              </Stack>
            </Box>

            {error ? <Alert severity="error" sx={{ mt: 2 }}>{t(error)}</Alert> : null}

            <DialogActions sx={{ px: 0, pt: 2.25, pb: 0.25, gap: 0.75, flexWrap: "wrap" }}>
              <Button color="inherit" onClick={closeWizard} sx={{ mr: "auto" }}>Cancel</Button>
              {wizardStep > 0 ? <Button onClick={() => setWizardStep((step) => Math.max(0, step - 1))}>Back</Button> : null}
              {wizardStep < 2 ? (
                <Button type="submit" variant="contained" disabled={!canAdvance || submitting || inspecting} sx={{ fontWeight: 850, px: 2.5 }}>
                  Continue
                </Button>
              ) : (
                <Button type="submit" variant="contained" disabled={submitting || Boolean(actionState[editingDeployId]?.updating)} sx={{ fontWeight: 850, px: 2.5 }}>
                  {editingDeployId
                    ? (actionState[editingDeployId]?.updating ? "Saving…" : "Save changes")
                    : (submitting ? "Creating…" : "Create deploy")}
                </Button>
              )}
            </DialogActions>
          </Box>
        </DialogContent>
      </Dialog>

      {/* Deploys list */}
      <Paper
        className="service-deploy-list-card"
        elevation={0}
        sx={{
          p: { xs: 1.25, sm: 1.5 },
          borderRadius: 2.5,
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap",
            mb: 1.15,
          }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              Deploys
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Latest deploys first.
            </Typography>
          </Box>
          <Chip
            label={deploysLoading ? "Loading..." : `${pageInfo.count ?? 0} total`}
            size="small"
            variant="outlined"
            sx={{ fontWeight: 600 }}
          />
        </Box>

        {deploysLoading ? (
          <Box sx={{ py: 5, textAlign: "center" }}>
            <Typography color="text.secondary">Loading deploys...</Typography>
          </Box>
        ) : deploys.length === 0 ? (
          <Box sx={{ py: 5, textAlign: "center" }}>
            <Typography color="text.secondary">
              No deploys found for this service.
            </Typography>
          </Box>
        ) : (
          deploysGrid
        )}

        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            gap: 1.5,
            mt: 1.25,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <Button
            onClick={handlePrev}
            disabled={!pageInfo.previous}
            size="small"
            variant="outlined"
            sx={{ borderRadius: 1.5, textTransform: "none", fontWeight: 600 }}
          >
            Prev
          </Button>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
            Page {pageInfo.page} — {pageInfo.count} total
          </Typography>
          <Button
            onClick={handleNext}
            disabled={!pageInfo.next}
            size="small"
            variant="outlined"
            sx={{ borderRadius: 1.5, textTransform: "none", fontWeight: 600 }}
          >
            Next
          </Button>
        </Box>
      </Paper>
    </Stack>
    </TranslatedTextTree>
  );
}
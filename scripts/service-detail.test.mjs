import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  describeServiceStatus,
  getApiErrorMessage,
  getApiErrorMeta,
  isServiceBusy,
} from "../src/components/service_detail/errorUtils.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("service API errors prefer backend detail and expose status/code", () => {
  const error = {
    response: {
      status: 409,
      data: {
        result: "error",
        code: "deploy_not_ready",
        detail: "Only a successfully completed deployment can be selected as active.",
      },
    },
  };

  assert.equal(
    getApiErrorMessage(error),
    "Only a successfully completed deployment can be selected as active.",
  );

  assert.deepEqual(getApiErrorMeta(error), {
    status: 409,
    code: "deploy_not_ready",
    message: "Only a successfully completed deployment can be selected as active.",
    statusMessage: "This action conflicts with the service's current state.",
  });
});

test("service API validation errors are flattened instead of rendered as JSON", () => {
  const error = {
    response: {
      status: 400,
      data: {
        error: "Validation failed.",
        errors: {
          size_mb: ["Storage quota exceeded."],
          config: { port: ["Port must be between 1 and 65535."] },
        },
      },
    },
  };

  assert.equal(
    getApiErrorMessage(error),
    "size_mb: Storage quota exceeded. · config.port: Port must be between 1 and 65535.",
  );
});

test("service HTTP status fallbacks are human-readable", () => {
  assert.equal(
    getApiErrorMessage({ response: { status: 403, data: {} } }),
    "You do not have permission to perform this action.",
  );
  assert.equal(
    getApiErrorMessage({ response: { status: 404, data: {} } }),
    "The requested service or resource was not found.",
  );
});

test("service status helpers distinguish busy from runtime state", () => {
  assert.equal(isServiceBusy("deploying"), true);
  assert.equal(isServiceBusy("running"), false);
  assert.equal(describeServiceStatus("stopping"), "Stopping");
  assert.equal(describeServiceStatus(""), "Unknown");
});

test("service list keeps last known CPU/RAM visible during background status refresh", () => {
  const service = read("src/components/service/Services.jsx");
  const item = read("src/components/service/services/ServiceItem.jsx");

  assert.match(
    service,
    /cpu: val\.cpu \?\? old\?\.cpu \?\? null/,
  );
  assert.match(
    service,
    /ram: val\.ram \?\? old\?\.ram \?\? null/,
  );
  assert.match(
    item,
    /const cpuUsageLoading =\s*usage\.cpu == null && \(!statusEntry \|\| statusEntry\.loading\)/,
  );
  assert.match(
    item,
    /const ramUsageLoading =\s*usage\.ram == null && \(!statusEntry \|\| statusEntry\.loading\)/,
  );
  assert.match(
    item,
    /statusEntry\.cpu != null \? \{ cpu_percent: statusEntry\.cpu \} : \{\}/,
  );
});

test("service detail uses the central request/error layer", () => {
  const files = [
    "src/components/service_detail/ServiceDetail.jsx",
    "src/components/service_detail/components/CreateDeployPanel.jsx",
    "src/components/service_detail/components/OverviewPanel.jsx",
    "src/components/service_detail/hooks/useServiceLogs.js",
    "src/components/service_detail/hooks/useDeployLogs.js",
  ];

  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /axios\.(get|post|put|patch|delete)\(/);
    assert.doesNotMatch(source, /\bfetch\(/);
    assert.match(source, /apiRequest/);
  }
});

test("service detail has a persistent structured error surface", () => {
  const source = read("src/components/service_detail/ServiceDetail.jsx");
  const alert = read("src/components/service_detail/components/ServiceErrorAlert.jsx");

  assert.match(source, /<ServiceErrorAlert/);
  assert.match(source, /errorMeta \|\| error/);
  assert.match(source, /setServiceStatusError/);
  assert.match(source, /setServiceLoading\(true\)/);
  assert.match(alert, /Retry/);
  assert.match(alert, /Dismiss/);
  assert.match(alert, /meta\.status/);
  assert.match(alert, /meta\.code/);
});

test("service detail regression sources keep critical callback and error state declarations valid", () => {
  const service = read("src/components/service_detail/ServiceDetail.jsx");
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");

  assert.match(
    service,
    /const handleDownloadVolume = useCallback\(async \(volume\) =>[\s\S]*?\n {2}\}, \[safeSetSnackbar\]\);/,
  );
  assert.equal(
    (settings.match(
      /const \[deleteServiceError, setDeleteServiceError\] = useState\(null\);/g,
    ) || []).length,
    1,
  );
  assert.equal(
    (settings.match(
      /const \[volumeActionError, setVolumeActionError\] = useState\(null\);/g,
    ) || []).length,
    1,
  );
});

test("service detail avoids static shell highlighter loading and hidden shell mounts", () => {
  const service = read("src/components/service_detail/ServiceDetail.jsx");
  const shell = read("src/components/service_detail/components/ShellPanel.jsx");

  assert.doesNotMatch(shell, /import\s+hljs\s+from\s+["']highlight\.js\/lib\/common["']/);
  assert.match(shell, /loadHljs\(\)/);
  assert.match(shell, /highlightReady/);
  assert.match(service, /\{activeTab === "shell" \? \(/);
  assert.doesNotMatch(service, /display: activeTab === "shell" \? "block" : "none"/);
});

test("service detail declares shell context-menu callback before consumers", () => {
  const source = read("src/components/service_detail/components/ShellPanel.jsx");
  const closeIndex = source.indexOf("const closeContextMenu = useCallback");
  const downloadIndex = source.indexOf("const downloadSelection = useCallback");
  assert.ok(closeIndex >= 0);
  assert.ok(downloadIndex >= 0);
  assert.ok(closeIndex < downloadIndex);
});

test("FastAPI deploy UI keeps runtime profile and inspection output connected", async () => {
  const builder = read("src/components/service_detail/components/ConfigBuilder.jsx");
  const utils = read("src/components/service_detail/utils.js");
  const create = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  const icon = read("src/components/plans/PlatformIcon.jsx");
  const admin = read("src/components/admin/adminUtils.js");

  assert.match(builder, /fastapi:\s*\{/);
  assert.match(builder, /FastApiRuntimePanel/);
  assert.match(builder, /proxy_headers/);
  assert.match(builder, /forwarded_allow_ips/);
  assert.match(builder, /limit_concurrency/);
  assert.match(builder, /timeout_graceful_shutdown/);
  assert.match(builder, /DATABASE_URL/);
  assert.match(builder, /REDIS_URL/);
  assert.match(utils, /const PYTHON_WORKER_PLATFORMS = new Set\([\s\S]*"fastapi"/);
  assert.match(utils, /cfg\.fastapi = fastapi/);
  assert.match(utils, /if \(platform === "fastapi"\)/);
  assert.match(utils, /const detectedProfile = inspection\.fastapi_profile \|\| suggested\.fastapi/);
  assert.match(create, /fastapi_profile/);
  assert.match(create, /App dir:/);
  assert.match(icon, /SiFastapi/);
  assert.match(icon, /fastapi:\s*SiFastapi/);
  assert.match(admin, /value: "fastapi", label: "FastAPI"/);
});

test("service settings exposes managed database bindings", () => {
  const service = read("src/components/service_detail/ServiceDetail.jsx");
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");

  assert.match(service, /fetchDatabaseConfiguration/);
  assert.match(service, /database-resources/);
  assert.match(service, /databases/);
  assert.match(service, /onBindDatabase=\{handleBindDatabase\}/);
  assert.match(settings, /id="database"/);
  assert.match(settings, /Connect a database resource/);
  assert.match(settings, /Environment prefix/);
  assert.match(settings, /onUnbindDatabase/);
});

test("service detail forwards fetched database state and handlers into SettingsPanel", () => {
  const service = read("src/components/service_detail/ServiceDetail.jsx");
  assert.match(service, /bindingsResp\?\.data\?\.catalog_dependencies/);
  assert.match(service, /setCatalogDatabaseDependencies\(catalogDependencies\)/);
  const start = service.indexOf("<SettingsPanel");
  const end = service.indexOf("/>", start);
  assert.ok(start >= 0 && end > start, "SettingsPanel invocation should exist");
  const invocation = service.slice(start, end);

  for (const prop of [
    "databaseBindings={databaseBindings}",
    "databaseResources={databaseResources}",
    "catalogDatabaseDependencies={catalogDatabaseDependencies}",
    "databaseLoading={databaseLoading}",
    "databaseActionLoading={databaseActionLoading}",
    "onBindDatabase={handleBindDatabase}",
    "onUnbindDatabase={handleUnbindDatabase}",
  ]) {
    assert.ok(invocation.includes(prop), `SettingsPanel is missing ${prop}`);
  }
});

test("database settings distinguishes Ready App dependencies from optional managed bindings", () => {
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");
  assert.match(settings, /catalogDatabaseDependencies = \[\]/);
  assert.match(settings, /Database declared by this Ready App/);
  assert.match(settings, /Ready App dependency/);
  assert.match(settings, /No separate managed binding is required/);
  assert.match(settings, /does not test live database connectivity or reveal passwords/);
});

test("service detail keeps the backend route contract", () => {
  const constants = read("src/components/service_detail/constants.js");
  const service = read("src/components/service_detail/ServiceDetail.jsx");
  const overview = read("src/components/service_detail/components/OverviewPanel.jsx");
  const create = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  const serviceLogs = read("src/components/service_detail/hooks/useServiceLogs.js");
  const deployLogs = read("src/components/service_detail/hooks/useDeployLogs.js");

  assert.match(constants, /SERVICE_BASE = .*\/services\/service\//);
  assert.match(constants, /DEPLOY_BASE = .*\/deploy\//);
  assert.match(constants, /SERVICE_ACTION_ROOT = .*\/services\//);
  assert.match(constants, /NETWORK_API_ROOT = .*\/api\/networks\//);
  assert.match(constants, /VOLUME_API_ROOT = .*\/api\/volumes\//);
  assert.match(service, /database-resources/);
  assert.match(service, /databases/);

  for (const endpoint of [
    "start_service/",
    "stop_service/",
    "service_status/",
    "force_cancel_deploy/",
    "purge_service_runtime/",
  ]) {
    assert.match(service, new RegExp(endpoint.replaceAll("/", "\\/")));
  }

  for (const endpoint of [
    "name_is_available/",
    "update_db_config/",
    "reveal_db_credentials/",
    "download/",
  ]) {
    assert.match(service, new RegExp(endpoint.replaceAll("/", "\\/")));
  }

  assert.match(service, /plans\/\$\{planId\}\/apply\//);
  const downloadStart = service.indexOf("const handleDownloadVolume");
  const planStart = service.indexOf("const handleApplyPlan");
  assert.ok(downloadStart >= 0 && planStart > downloadStart);
  assert.equal(
    service.slice(downloadStart, planStart).includes("setPlanActionLoading(false)"),
    false,
  );

  assert.match(overview, /reveal_db_credentials/);
  assert.match(create, /inspect_zip/);
  assert.match(serviceLogs, /\/logs\//);
  assert.match(deployLogs, /\/logs\//);
});

test("Ready App children use their parent-bound Deploy, not a stale candidate, for display controls", () => {
  const source = read("src/components/service_detail/ServiceDetail.jsx");
  assert.match(source, /const selectedDeployId = catalogManaged \? activeDeployId : \(candidateDeployId \|\| activeDeployId\)/);
});

test("service detail does not poll runtime metrics without share permission", () => {
  const source = read("src/components/service_detail/ServiceDetail.jsx");
  assert.match(source, /if \(!id \|\| !canViewMetricsService\) return/);
  assert.match(source, /shareAccess\.loading \|\| !canViewMetricsService \|\| !id/);
  assert.match(source, /\[id, serviceStatusLoadingManual, normalizePercent, canViewMetricsService\]/);
});

test("Ready App child Deploy cards do not expose candidate selection owned by Start All", () => {
  const panel = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  assert.match(panel, /const managedByApplication = Boolean\(/);
  assert.match(panel, /isSelected = !managedByApplication/);
  assert.match(panel, /canSelect=\{!managedByApplication &&/);
});

test("service detail uses backend service host directly", () => {
  const source = read("src/components/service_detail/ServiceDetail.jsx");
  assert.match(source, /service\?\.service_host/);
  assert.doesNotMatch(source, /VITE_DEPLOY_BASE\}/);
});

test("service detail prefers an explicit candidate over the active revision", () => {
  const source = read("src/components/service_detail/ServiceDetail.jsx");
  assert.match(source, /const activeRevisionId = service\?\.active_revision/);
  assert.match(source, /service\?\.candidate_deploy/);
  assert.match(source, /deploy\?\.is_candidate/);
  assert.match(source, /deploy\.revision\?\.id \?\? deploy\.revision/);
  assert.match(source, /const activeDeployId = useMemo/);
  assert.match(source, /service\?\.selected_deploy/);
  assert.match(source, /const selectedDeployId = catalogManaged \? activeDeployId : \(candidateDeployId \|\| activeDeployId\)/);
  assert.match(source, /deployState=\{\{ deploys, deploysLoading, pageInfo, candidateDeployId, activeDeployId, actionState \}\}/);

  assert.ok(
    source.includes("candidateDeployId || activeDeployId"),
    "for regular services, an explicit candidate must take precedence over the active deployment"
  );
  assert.match(source, /const selectedDeployId = catalogManaged \? activeDeployId : \(candidateDeployId \|\| activeDeployId\)/);
});

test("Start uses the selected candidate endpoint when it differs from the active release", () => {
  const service = read("src/components/service_detail/ServiceDetail.jsx");
  const controls = read("src/components/service_detail/components/GlobalServiceControls.jsx");
  const start = service.indexOf("const startService = async");
  const end = service.indexOf("const rebuildService =", start);
  assert.ok(start >= 0 && end > start, "Start handler should exist");
  const handler = service.slice(start, end);

  assert.match(handler, /candidateDeployId !== activeDeployId/);
  assert.match(handler, /\$\{DEPLOY_BASE\}\$\{candidateDeployId\}\/start\//);
  assert.match(handler, /\$\{SERVICE_ACTION_ROOT\}start_service\//);
  assert.match(handler, /resp\.status === 202 \|\| resp\.status === 200/);
  assert.match(
    controls,
    /disabled=\{managedByApplication \|\| !service \|\| serviceLoading \|\| serviceBusy \|\| !selectedDeployId \|\| !canStartService\}/,
  );
});

test("shared-service lifecycle controls honor their independent permissions", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const controls = read("src/components/service_detail/components/GlobalServiceControls.jsx");

  assert.match(detail, /canStartService = effectiveIsOwner \|\| Boolean\(shareAccess\.permissions\?\.can_start\)/);
  assert.match(detail, /canRebuildService = effectiveIsOwner \|\| Boolean\(shareAccess\.permissions\?\.can_rebuild\)/);
  assert.match(detail, /canStopService = effectiveIsOwner \|\| Boolean\(shareAccess\.permissions\?\.can_stop\)/);
  assert.match(detail, /canViewMetricsService = effectiveIsOwner \|\| Boolean\(shareAccess\.permissions\?\.can_view_metrics\)/);
  assert.match(detail, /canForceCancelService = effectiveIsOwner/);
  for (const permission of ["canStartService", "canRebuildService", "canStopService", "canViewMetricsService", "canForceCancelService"]) {
    assert.match(detail, new RegExp(permission + "=\\{" + permission + "\\}"));
    assert.match(controls, new RegExp("!" + permission));
  }
});

test("deployment candidates remain selectable while a Service lifecycle action is running", () => {
  const panel = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  assert.doesNotMatch(panel, /const cannotSelect =/);
  assert.doesNotMatch(panel, /cannotSelect=\{cannotSelect\}/);
});

test("active release and selected candidate are displayed and unselected independently", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const panel = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  const card = read("src/components/service_detail/components/DeployCard.jsx");

  assert.match(detail, /candidateDeployId, activeDeployId/);
  assert.match(panel, /candidateDeployId !== ""/);
  assert.match(panel, /activeDeployId !== ""/);
  assert.match(card, /isActive = false/);
  assert.match(card, /label="Active"/);
  assert.match(card, /onClick=\{\(\) => \(isSelected \? onUnselect\(deploy\) : onSelect\(deploy\)\)\}/);
  assert.match(card, /if \(prev\.isActive !== next\.isActive\) return false/);
});

test("service status polling uses the canonical API route", () => {
  for (const file of [
    "src/components/service/Services.jsx",
    "src/components/service_detail/ServiceDetail.jsx",
    "src/components/ready_apps/ReadyAppInstallation.jsx",
  ]) {
    const source = read(file);
    assert.match(source, /api\/services\/service_status\//);
    assert.doesNotMatch(source, /SERVICE_ACTION_ROOT[^\n]*service_status\//);
  }
});

test("service settings normalizes plan API envelopes and offers retry", () => {
  const service = read("src/components/service_detail/ServiceDetail.jsx");
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");

  assert.match(service, /const \[plansLoadError, setPlansLoadError\] = useState\(""\)/);
  assert.match(service, /Array\.isArray\(data\?\.items\)/);
  assert.match(service, /plansError=\{plansLoadError\}/);
  assert.match(service, /onRefreshPlans=\{fetchPlans\}/);
  assert.match(settings, /function normalizePlanPlatform/);
  assert.match(settings, /normalizePlanPlatform\(plan\?\.platform\)/);
  assert.match(settings, /Refresh plans/);
  assert.match(settings, /plansError/);
});


test("service detail uses semantic resource icons and distinct navigation actions", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const overview = read("src/components/service_detail/components/OverviewPanel.jsx");
  const globalControls = read("src/components/service_detail/components/GlobalServiceControls.jsx");
  const mobileHeader = read("src/components/service_detail/components/MobileServiceHeader.jsx");
  const tabs = read("src/components/service_detail/components/TabSidebar.jsx");
  const mobileNav = read("src/components/service_detail/components/MobileNavFab.jsx");
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");
  const editDialog = read("src/components/service/services/ServiceEditDialog.jsx");
  const serviceItem = read("src/components/service/services/ServiceItem.jsx");

  assert.match(detail, /onRefresh=\{handleManualRefresh\}/);
  assert.match(detail, /refreshIntervalMs=\{refreshIntervalMs\}/);
  assert.doesNotMatch(detail, /<ServiceToolbar/);
  assert.match(navbar, /const showBack = serviceDetail \|\| \(profileMode && !serviceDetail\)/);
  assert.match(navbar, /REFRESH_INTERVAL_OPTIONS/);
  assert.match(navbar, /Refresh service data/);
  assert.match(navbar, /Back to services/);
  assert.match(navbar, /serviceDetail && servicePlatform/);
  assert.match(navbar, /PlatformIcon/);
  assert.match(detail, /servicePlatform = String\([\s\S]*selectedPlatform \|\| planPlatform/);
  assert.match(detail, /servicePlatform=\{servicePlatform\}/);
  assert.match(mobileHeader, /ServicePlatformBadge/);
  assert.match(mobileHeader, /RocketLaunchRoundedIcon/);
  assert.match(mobileHeader, /VolumeIcon/);

  for (const content of [overview, globalControls, settings, editDialog]) {
    assert.match(content, /LuCpu/);
    assert.match(content, /LuMemoryStick/);
  }
  for (const content of [overview, settings, editDialog, serviceItem]) {
    assert.match(content, /LuHardDrive/);
  }
  for (const content of [overview, settings, mobileHeader]) {
    assert.match(content, /VolumeIcon/);
  }
  assert.doesNotMatch(mobileNav, /VolumeIcon|HubIcon|statusLabel|selectedDeploy|networkName|volumeCount|deployCount/);
  for (const content of [overview, settings, serviceItem]) {
    assert.match(content, /LuDatabase/);
  }
  assert.match(overview, /LuDatabase size=\{18\}/);
  assert.match(settings, /id="database"[\s\S]*LuDatabase/);
  assert.match(settings, /id="volume"[\s\S]*VolumeIcon/);
  assert.match(settings, /SellOutlinedIcon/);
  assert.match(editDialog, /SellOutlinedIcon/);
  assert.match(editDialog, /PlatformIcon/);
  assert.match(tabs, /RocketLaunchRoundedIcon/);
  assert.match(mobileNav, /RocketLaunchRoundedIcon/);
  assert.match(serviceItem, /ArrowForwardRoundedIcon/);
  assert.match(serviceItem, /Details/);
  assert.doesNotMatch(serviceItem, />\s*Open\s*<\/Button>/);
  assert.match(globalControls, /openServiceInNewTab/);
  assert.match(globalControls, /LinkIcon/);
});


test("dashboard theme, cursor selection, service identity badges and wizard icons stay consistent", () => {
  const app = read("src/App.jsx");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const cursorSettings = read("src/components/layout/cursorSettings.js");
  const cursor = read("src/components/layout/CustomCursor.jsx");
  const cursorCss = read("src/index.css");
  const profile = read("src/components/profile/profile.jsx");
  const cursorPicker = read("src/components/layout/CursorPreferencePicker.jsx");
  const messengerRightPanel = read("src/components/messenger/components/RightPanel.jsx");
  const badge = read("src/components/service/ServicePlatformBadge.jsx");
  const serviceItem = read("src/components/service/services/ServiceItem.jsx");
  const globalControls = read("src/components/service_detail/components/GlobalServiceControls.jsx");
  const mobileHeader = read("src/components/service_detail/components/MobileServiceHeader.jsx");
  const mobileNavFab = read("src/components/service_detail/components/MobileNavFab.jsx");
  const deleteDialog = read("src/components/service/services/ServiceDeleteDialog.jsx");
  const wizard = read("src/components/plans/CreateDeploymentModal.jsx");
  const networks = read("src/components/networks/Networks.jsx");
  const sidebar = read("src/components/dashboard/DashboardSidebar.jsx");
  const dashboardOverview = read("src/components/dashboard/DashboardOverview.jsx");
  const volumes = read("src/components/volumes/Volumes.jsx");
  const volumeIcon = read("src/components/VolumeIcon.jsx");
  const toolbar = read("src/components/service/services/ServicesToolbar.jsx");
  const servicePlatformBadge = read("src/components/service/ServicePlatformBadge.jsx");
  const plans = read("src/components/plans/plans.jsx");
  const plansPreview = read("src/components/home/PlansPreview.jsx");
  const adminServiceDrawer = read("src/components/admin/components/ServiceAdminDrawer.jsx");
  const adminServicesPanel = read("src/components/admin/panels/ServicesPanel.jsx");

  assert.match(app, /element={<ServiceDetail themeMode=\{themeMode\} onThemeModeChange=\{handleThemeModeChange\} \/>}/);
  assert.match(detail, /themeMode=\{themeMode\}/);
  assert.match(detail, /onThemeModeChange=\{onThemeModeChange\}/);
  assert.match(navbar, /<ThemeMenuButton[\s\S]*themeMode=\{themeMode\}[\s\S]*onThemeModeChange=\{onThemeModeChange\}/);

  assert.match(cursorSettings, /id: "custom",[\s\S]*label: "Ring"/);
  assert.match(cursorSettings, /id: "dot"/);
  assert.match(cursorSettings, /id: "crosshair"/);
  assert.match(cursorSettings, /value === "ring"/);
  assert.match(cursorPicker, /<ButtonBase[\s\S]*aria-pressed=\{selected\}/);
  assert.match(cursorPicker, /onClick=\{\(\) => setCursorPreference\(writeCursorPreference\(option\.id\)\)\}/);
  assert.match(cursorPicker, /paasdeployer:cursor-preference/);
  assert.match(profile, /<CursorPreferencePicker/);
  assert.match(messengerRightPanel, /<CursorPreferencePicker compact/);
  assert.doesNotMatch(messengerRightPanel, /value=\{cursorPreference\}/);
  assert.match(cursor, /root\.classList\.remove\([\s\S]*"is-visible"/);
  assert.match(cursor, /document\.documentElement\.classList\.remove\("custom-cursor-enabled"\)/);
  assert.match(cursorCss, /\.custom-cursor\.variant-dot/);
  assert.match(cursorCss, /\.custom-cursor\.variant-crosshair/);

  assert.match(badge, /width: \{ xs: 132, sm: 156 \}/);
  assert.match(serviceItem, /@container \(max-width: 560px\)/);
  assert.match(serviceItem, /gridTemplateColumns: "auto minmax\(0, 1fr\) auto"/);
  assert.match(globalControls, /gridTemplateAreas: '"badge title status"'/);
  assert.match(globalControls, /textAlign: "left"/);
  assert.match(mobileHeader, /textAlign: "left"/);
  assert.match(mobileHeader, /\["failed", "error"\]\.includes/);
  assert.doesNotMatch(mobileNavFab, /\["failed", "error"\]\.includes/);
  assert.match(deleteDialog, /\["failed", "error"\]\.includes\(status\)/);
  assert.match(dashboardOverview, /error: "Failed"/);
  assert.match(dashboardOverview, /\["failed", "error"\]\.includes\(status\)/);
  assert.match(toolbar, /flex: 1, minWidth: 0/);
  assert.match(toolbar, /direction=\{\{ xs: "column", md: "row" \}\}/);
  assert.match(toolbar, /WidgetsOutlinedIcon/);
  assert.doesNotMatch(toolbar, /AppsOutlinedIcon|App Library/);
  assert.match(servicePlatformBadge, /iconSize = 16/);
  assert.match(servicePlatformBadge, /size=\{iconSize\}/);
  assert.match(serviceItem, /iconSize=\{layout === "card" \? 28 : 20\}/);
  assert.match(plans, /SellOutlinedIcon/);
  assert.doesNotMatch(plans, /LayersOutlinedIcon/);
  assert.match(plansPreview, /SellOutlinedIcon/);
  assert.doesNotMatch(plansPreview, /LayersOutlinedIcon/);
  assert.match(sidebar, /label: "App Library", path: "\/dashboard\/ready-apps", icon: AppsOutlinedIcon/);
  assert.match(sidebar, /label: "Installed Apps", path: "\/dashboard\/ready-apps\/installations", icon: Inventory2OutlinedIcon/);
  assert.match(dashboardOverview, /\["App Library", "\/dashboard\/ready-apps", AppsOutlinedIcon\]/);
  assert.match(dashboardOverview, /\["Installed Apps", "\/dashboard\/ready-apps\/installations", Inventory2OutlinedIcon\]/);
  assert.match(serviceItem, /ServicePlatformBadge/);
  assert.match(globalControls, /ServicePlatformBadge/);
  assert.ok(globalControls.includes('icon={<VolumeIcon size={16} />}'));
  assert.ok(globalControls.includes('label={`${t("Volumes")}: ${volumeCount}`}'));
  assert.match(globalControls, /servicePlatformKey/);

  assert.doesNotMatch(networks, /HubIcon/);
  assert.match(networks, /const PAGE_SIZE = 10/);
  assert.match(networks, /page_size: String\(PAGE_SIZE\)/);
  assert.match(networks, /const pageCount = Math\.max\(1, Math\.ceil\(totalCount \/ PAGE_SIZE\)\)/);
  assert.match(networks, /<Pagination[\s\S]*count=\{pageCount\}[\s\S]*page=\{page\}/);
  assert.match(networks, /onChange=\{\(_, nextPage\) => setPage\(nextPage\)\}/);
  assert.match(networks, /onClick=\{\(\) => loadNetworks\(page\)\}/);
  assert.match(networks, /showFirstButton[\s\S]*showLastButton/);
  assert.match(networks, /<Box[\s\S]*?component="footer"[\s\S]*?mt: "auto"[\s\S]*?position: "sticky"[\s\S]*?bottom: 0/);
  assert.match(networks, /minHeight: \{ xs: 82, sm: 68 \}/);
  assert.ok(networks.includes('{pageCount > 1 && (\n          <Stack'));
  assert.ok(networks.includes('{tr("Page")}'));
  assert.ok(networks.includes('{tr("Networks")}'));
  assert.ok(networks.includes('bgcolor: pageCount > 1 ? "background.paper" : "transparent"'));
  assert.doesNotMatch(networks, /pageCount > 1 && !loading/);
  assert.match(volumes, /const PAGE_SIZE = 10/);
  assert.match(volumes, /page_size: String\(PAGE_SIZE\)/);
  assert.match(volumes, /const pageCount = Math\.max\(1, Math\.ceil\(totalCount \/ PAGE_SIZE\)\)/);
  assert.match(volumes, /<Pagination[\s\S]*count=\{pageCount\}[\s\S]*page=\{page\}/);
  assert.match(volumes, /onChange=\{\(_, nextPage\) => setPage\(nextPage\)\}/);
  assert.match(volumes, /onClick=\{\(\) => loadVolumes\(page\)\}/);
  assert.match(volumes, /showFirstButton[\s\S]*showLastButton/);
  assert.match(volumes, /<Box[\s\S]*?component="footer"[\s\S]*?mt: "auto"[\s\S]*?position: "sticky"[\s\S]*?bottom: 0/);
  assert.match(volumes, /minHeight: \{ xs: 82, sm: 68 \}/);
  assert.ok(volumes.includes('{pageCount > 1 && (\n          <Stack'));
  assert.ok(volumes.includes('{tr("Page")}'));
  assert.ok(volumes.includes('{tr("Volumes")}'));
  assert.ok(volumes.includes('bgcolor: pageCount > 1 ? "background.paper" : "transparent"'));
  assert.doesNotMatch(volumes, /pageCount > 1 && !loading/);
  assert.match(wizard, /HubIcon/);
  assert.match(wizard, /VolumeIcon/);
  assert.match(sidebar, /icon: HubIcon/);
  assert.match(dashboardOverview, /\["Networks", "\/dashboard\/networks", HubIcon\]/);
  assert.match(sidebar, /icon: VolumeIcon/);
  assert.match(dashboardOverview, /\["Volumes", "\/dashboard\/volumes", VolumeIcon\]/);
  assert.doesNotMatch(volumes, /VolumeIcon/);
  assert.match(volumeIcon, /LuHardDrive/);
  assert.ok(adminServiceDrawer.includes("startIcon={<VolumeIcon size={18} />}"));
  assert.doesNotMatch(adminServiceDrawer, /StorageIcon/);
  assert.match(adminServiceDrawer, /\["failed", "error"\]\.includes\(String\(svcDetail\.status \|\| ""\)\.toLowerCase\(\)\)/);
  assert.match(adminServicesPanel, /error: "error"/);
  assert.match(adminServicesPanel, /st === "failed" \|\| st === "error"/);
});

test("regular service database settings offer existing database services and label bindings unverified", () => {
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");
  const service = read("src/components/service_detail/ServiceDetail.jsx");

  assert.match(settings, /resource\.resource_type === "database_service"/);
  assert.match(settings, /resource\.connectable === false/);
  assert.match(settings, /same private network/);
  assert.match(settings, /binding_status === "configured_unverified"/);
  assert.match(settings, /Database resource or service/);
  assert.match(settings, /service\?\.source_kind.*catalog/);
  assert.match(
    service,
    /Create a new deployment revision to apply it; live connectivity has not been tested\./,
  );
});

test("database provider services hide the consumer-side Databases settings section", () => {
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");

  assert.match(settings, /planDetail\?\.plan_type/);
  assert.match(settings, /const isDatabaseService = servicePlanType === "DB"/);
  assert.match(
    settings,
    /\{!isDatabaseService \? \([\s\S]*?<Paper id="database"[\s\S]*?\) : null\}/,
  );
  assert.match(
    settings,
    /isDatabaseService\s*\? \["network", "volume", "plan", "danger-zone"\]/,
  );
});

test("Service Detail navigation clears the fixed navbar and shows only section links", () => {
  const sidebar = read("src/components/service_detail/components/TabSidebar.jsx");
  const mobileNav = read("src/components/service_detail/components/MobileNavFab.jsx");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");

  assert.match(sidebar, /position: "sticky"/);
  assert.match(sidebar, /top: 92/);
  assert.ok(sidebar.includes('maxHeight: "none"'));
  assert.ok(sidebar.includes('overflow: "hidden"'));
  assert.ok(sidebar.includes('orientation="horizontal"'));
  assert.ok(sidebar.includes('variant="scrollable"'));
  assert.match(sidebar, /<Tabs/);
  assert.doesNotMatch(sidebar, /service_host|selectedDeploy|serviceRunning|deployCount|volumeCount|networkName|<Chip|<Stack|Deploys|Volumes|Network/);
  assert.doesNotMatch(mobileNav, /selectedDeploy|serviceRunning|networkName|volumeCount|deployCount|<Chip|<Badge|HubIcon|VolumeIcon/);
  assert.match(mobileNav, /Service sections/);
  const tabSidebarStart = detail.indexOf("<TabSidebar");
  const tabSidebarEnd = detail.indexOf("/>", tabSidebarStart);
  const mobileNavStart = detail.indexOf("<MobileNavFab");
  const mobileNavEnd = detail.indexOf("/>", mobileNavStart);
  assert.ok(tabSidebarStart >= 0 && tabSidebarEnd > tabSidebarStart);
  assert.ok(mobileNavStart >= 0 && mobileNavEnd > mobileNavStart);
  assert.doesNotMatch(detail.slice(tabSidebarStart, tabSidebarEnd), /service=|selectedDeploy=|deployCount=|volumeCount=|networkName=|serviceRunning=/);
  assert.doesNotMatch(detail.slice(mobileNavStart, mobileNavEnd), /service=|selectedDeploy=|deployCount=|volumeCount=|networkName=|serviceRunning=/);
});

test("service owners can manage shares and granular rules from Service Detail", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const sidebar = read("src/components/service_detail/components/TabSidebar.jsx");
  const mobileNav = read("src/components/service_detail/components/MobileNavFab.jsx");
  const sharingPanel = read("src/components/service_detail/components/ServiceSharingPanel.jsx");
  const shareDialog = read("src/components/service/services/ShareServiceDialog.jsx");

  assert.match(detail, /\["overview", "create", "logs", "settings", "sharing", "shell"\]/);
  assert.match(detail, /activeTab === "sharing" && !shareAccess\.loading && effectiveIsOwner/);
  assert.match(sidebar, /value: "sharing", label: "Sharing"/);
  assert.match(mobileNav, /value: "sharing", label: "Sharing"/);

  assert.match(sharingPanel, /params: \{ scope: "created" \}/);
  assert.match(sharingPanel, /method: "DELETE"/);
  assert.match(sharingPanel, /ShareServiceDialog/);
  assert.match(sharingPanel, /onEdit=\{openEditDialog\}/);
  assert.match(sharingPanel, /onRemove=\{openRemoveDialog\}/);
  assert.match(sharingPanel, /const openRemoveDialog = useCallback/);
  assert.match(sharingPanel, /if \(!shareId \|\| removingRef\.current\) return/);
  assert.match(sharingPanel, /await loadShares\(\{ silent: true \}\)/);

  assert.match(shareDialog, /can_shell_replace/);
  assert.match(shareDialog, /can_shell_advanced/);
  assert.match(shareDialog, /\/services\/services\/shares\/\$\{s\.id\}\/members\//);
  assert.match(shareDialog, /memberRulesLoadFailed/);
  assert.match(shareDialog, /avoid overwriting them/);
  assert.match(shareDialog, /const RULE_GROUPS = \[/);
  assert.match(shareDialog, /<Accordion/);
  assert.match(
    shareDialog,
    /developer: \{[\s\S]*?can_shell_replace: false,[\s\S]*?can_shell_advanced: true,/,
  );
  assert.match(
    shareDialog,
    /ops: \{[\s\S]*?can_shell_replace: false,[\s\S]*?can_shell_advanced: true,/,
  );
  const opsPreset = shareDialog.match(/ops: \{([\s\S]*?)\n {4}\},\n {2}\};/);
  assert.ok(opsPreset, "Ops preset should be present");
  assert.match(opsPreset[1], /can_deploy_edit_others: false/);
  assert.match(opsPreset[1], /can_deploy_remove_others: false/);
  assert.match(opsPreset[1], /can_deploy_download: false/);
});

test("developer shell commands always use the PTY transport and preserve terminal output", () => {
  const shell = read("src/components/service_detail/components/ShellPanel.jsx");
  const xterm = read("src/components/service_detail/components/ShellXterm.jsx");

  assert.match(shell, /const isDeveloperSession = session\?\.mode === "developer"/);
  assert.match(shell, /data: \{ mode: shellMode \}/);
  assert.match(shell, /setShellMode\(data\.mode \|\| shellMode\)/);
  const runStart = shell.indexOf("const runCommand = useCallback");
  const runEnd = shell.indexOf("const runningRef = useRef(false)", runStart);
  assert.ok(runStart >= 0 && runEnd > runStart, "shell command handler should exist");
  const runCommand = shell.slice(runStart, runEnd);
  const ptyRoute = runCommand.indexOf("if (isDeveloperSession || isInteractiveCommand(cmd))");
  const oneShotRoute = runCommand.indexOf("${apiRoot}/command/");
  assert.ok(ptyRoute >= 0, "Developer mode must route commands to the PTY");
  assert.ok(oneShotRoute > ptyRoute, "the one-shot HTTP command endpoint must remain after the PTY branch");

  assert.match(shell, /message\.type === "command\.output"/);
  assert.match(shell, /message\.type === "process\.exit"[\s\S]*?runningRef\.current = false/);
  assert.match(shell, /const handleTerminalSurfaceClick = useCallback/);
  assert.ok(shell.includes("<Box ref={terminalRef} onClick={handleTerminalSurfaceClick}"));
  assert.match(shell, /range\.collapse\(false\)/);
  assert.match(shell, /if \(selection && !selection\.isCollapsed\) return/);
  assert.match(shell, /onReady=\{handleXtermReady\}/);
  assert.match(shell, /ptyOutputRef\.current = \(ptyOutputRef\.current \+ raw\)/);
  assert.match(shell, /const transcript = cleanOutput\(ptyOutputRef\.current\)/);
  assert.match(shell, /lastShellCommandRef\.current = cmd/);
  assert.match(shell, /const isCdCommand = \/\^cd/);
  assert.match(shell, /data\.mode !== "developer"/);
  assert.match(shell, /\{interactiveRunning \? \(/);
  assert.doesNotMatch(shell, /keepMounted=\{isDeveloperSession\}/);
  assert.match(xterm, /onReady,/);
  assert.match(xterm, /callbacksRef\.current\.onReady\?\.\(\)/);
  assert.match(xterm, /disableStdin: !activeRef\.current/);
  assert.match(xterm, /if \(activeRef\.current\) callbacksRef\.current\.onData/);
});

test("database Deploy edits use immutable revisions and match backend rotation capabilities", () => {
  const utils = read("src/components/service_detail/utils.js");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const panel = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  const constants = read("src/components/service_detail/constants.js");

  assert.match(utils, /export function getDbCredentialRotationPolicy/);
  assert.match(utils, /normalized === "mysql" \|\| normalized === "mariadb"[\s\S]*?editableFields: \["username", "password", "root_password", "database"\]/);
  assert.match(utils, /normalized === "redis"[\s\S]*?editableFields: \["password"\]/);
  assert.match(utils, /"postgres", "postgresql", "mongodb", "mongo", "oracle"/);

  const start = detail.indexOf("const handleUpdateDeploy = async (deployId) => {");
  const end = detail.indexOf("const handleDeleteDeploy = async (deployId) => {", start);
  assert.ok(start >= 0 && end > start, "Deploy update handler should exist");
  const handler = detail.slice(start, end);
  const dbBranchEnd = handler.indexOf("let configPayload;");
  const dbBranch = handler.slice(0, dbBranchEnd);
  assert.match(dbBranch, /url: `\$\{DEPLOY_BASE\}\$\{deployId\}\/update_db_config\//);
  assert.match(dbBranch, /method: "PATCH"/);
  assert.match(dbBranch, /data: \{ name: editData\.name, version: editData\.version \}/);
  assert.doesNotMatch(dbBranch, /data: \{ name: editData\.name, version: editData\.version, config:/);
  assert.match(dbBranch, /getDbCredentialRotationPolicy\(effectivePlatform\)/);
  assert.match(dbBranch, /databaseRevisionSaved/);

  assert.match(detail, /setEditDbOriginalFields/);
  assert.match(detail, /normalizeValue\(key, editDbOriginalFields\[key\]\)/);
  assert.match(panel, /getDbCredentialRotationPolicy/);
  assert.match(panel, /disabled=\{editing && isCredentialField && !credentialEditable\}/);
  assert.match(panel, /rotationPolicy\?\.canGenerateCredentials/);
  assert.match(panel, /Only non-secret environment settings can be changed here/);
  assert.match(constants, /backend update_db_config endpoint/);
  assert.doesNotMatch(constants, /update_db_config \+ update endpoints/);
});


test("service settings consume failed action promises and keep errors local", () => {
  const source = read("src/components/service_detail/components/SettingsPanel.jsx");

  const createNetworkStart = source.indexOf("const handleCreateNetwork =");
  const createNetworkEnd = source.indexOf("// ── Volume handlers", createNetworkStart);
  const createNetwork = source.slice(createNetworkStart, createNetworkEnd);
  assert.match(createNetwork, /catch \(err\)/);
  assert.doesNotMatch(createNetwork, /throw err;/);

  const createVolumeStart = source.indexOf("const handleCreateVolume =");
  const createVolumeEnd = source.indexOf("const handleViewFiles", createVolumeStart);
  const createVolume = source.slice(createVolumeStart, createVolumeEnd);
  assert.match(createVolume, /catch \(err\)/);
  assert.doesNotMatch(createVolume, /throw err;/);

  const attachStart = source.indexOf("const handleAttachVolume =");
  const attachEnd = source.indexOf("// ─────────────────────────────────────────────", attachStart);
  const attach = source.slice(attachStart, attachEnd);
  assert.match(attach, /catch \(err\)/);
  assert.doesNotMatch(attach, /throw err;/);

  const deleteStart = source.indexOf("const confirmDeleteVolume =");
  const deleteEnd = source.indexOf("const handleConfirmPurgeRuntime", deleteStart);
  const deleteHandler = source.slice(deleteStart, deleteEnd);
  assert.match(deleteHandler, /catch \(err\)/);
  assert.doesNotMatch(deleteHandler, /throw err;/);

  const purgeStart = source.indexOf("const handleConfirmPurgeRuntime");
  const purgeEnd = source.indexOf("const handleConfirmDeleteService", purgeStart);
  const purge = source.slice(purgeStart, purgeEnd);
  assert.match(purge, /catch \(err\)/);
  assert.doesNotMatch(purge, /throw err;/);

  assert.match(source, /await onUnbindDatabase\?\.\(binding\.alias\)[\s\S]*catch \(err\)/);
});

test("copied Axios error reports include failed request path and HTTP status", () => {
  const source = read("src/components/error/AppErrorBoundary.jsx");
  assert.match(source, /requestConfig\.url/);
  assert.match(source, /\.pathname/);
  assert.match(source, /HTTP status: \$\{errorObject\.response\.status\}/);
});

test("service share removal is single-flight and refreshes the service access list", () => {
  const panel = read("src/components/service_detail/components/ServiceSharingPanel.jsx");

  assert.match(panel, /const removingRef = useRef\(".*?"\)/);
  assert.match(panel, /if \(!shareId \|\| removingRef\.current\) return/);
  assert.match(panel, /url: shareDetailUrl\(shareId\)/);
  assert.match(panel, /setShareToRemove\(\(current\) =>[\s\S]*?=== shareId \? null : current/);
  assert.match(panel, /await loadShares\(\{ silent: true \}\)/);
  assert.match(panel, /requestId !== loadRequestRef\.current/);
});

test("Services page unshare deduplicates requests and refreshes both share scopes", () => {
  const source = read("src/components/service/Services.jsx");

  assert.match(source, /const unshareInFlightRef = useRef\(new Set\(\)\)/);
  assert.match(source, /unshareInFlightRef\.current\.has\(shareId\)/);
  assert.match(source, /setSharedByMe\(\(previous\) =>[\s\S]*?String\(share\.id\) !== shareId/);
  assert.match(source, /setSharedWithMe\(\(previous\) =>[\s\S]*?String\(share\.id\) !== shareId/);
  assert.match(source, /await fetchShares\(queryRef\.current\)/);
});

test("all share removal entrypoints guard duplicate requests and reconcile uncertain responses", () => {
  const dialog = read("src/components/service/services/ShareServiceDialog.jsx");
  const groupPanel = read("src/components/messenger/components/GroupSharedServicesPanel.jsx");

  assert.match(dialog, /const unsharingRef = useRef\(new Set\(\)\)/);
  assert.match(dialog, /if \(!shareId \|\| unsharingRef\.current\.has\(shareId\)\) return/);
  assert.match(dialog, /url: shareDetailUrl\(shareId\)/);
  assert.match(dialog, /const refreshed = await loadExistingShares\(\)/);
  assert.match(dialog, /!refreshed\.some\(\(share\) => String\(share\.id\) === shareId\)/);

  assert.match(groupPanel, /const unshareInFlightRef = useRef\(new Set\(\)\)/);
  assert.match(groupPanel, /const shareLoadSeqRef = useRef\(0\)/);
  assert.match(groupPanel, /const refreshed = await loadShares\(\)/);
  assert.match(groupPanel, /refreshed\.some\(\(item\) => String\(item\.id\) === shareId\)/);
});


test("Service Detail shares the dashboard glass background and surface preferences", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");
  const shell = read("src/components/service_detail/components/ShellPanel.jsx");
  const mobileNav = read("src/components/service_detail/components/MobileNavFab.jsx");
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");

  assert.match(detail, /DASHBOARD_APPEARANCE_EVENT/);
  assert.match(detail, /readDashboardAppearance/);
  assert.match(detail, /getDashboardBackgroundAsset\(theme\.palette\.mode, dashboardAppearance\.background\)/);
  assert.match(detail, /data-service-detail-page="true"/);
  assert.match(detail, /getServiceDetailGlassTokens\(dashboardAppearance, "card", theme\)/);
  assert.match(detail, /getServiceDetailGlassTokens\(dashboardAppearance, "navbar", theme\)/);
  assert.match(detail, /\.MuiPaper-root:not\(\[data-service-detail-glass-exempt='true'\]\)/);
  assert.ok(detail.includes('"&&& .MuiPaper-root:not([data-service-detail-glass-exempt='));
  assert.ok(detail.includes('"&&& .MuiPaper-root:not([data-service-detail-glass-exempt='));
  assert.ok(detail.includes('data-service-detail-glass-variant=\'success\''));
  assert.ok(detail.includes('data-service-detail-glass-variant=\'primary\''));
  assert.ok(detail.includes('data-service-detail-glass-variant=\'info\''));
  assert.ok(detail.includes('data-service-detail-glass-variant=\'danger\''));
  assert.ok(detail.includes('backdropFilter: "none !important"'));
  assert.ok(detail.includes('boxShadow: `${detailGlass.shadow}, ${detailGlass.edges.shadow} !important`'));
  assert.match(detail, /data-service-detail-glass-variant='success'/);
  assert.match(detail, /data-service-detail-glass-variant='primary'/);
  assert.match(detail, /data-service-detail-glass-variant='info'/);
  assert.match(detail, /data-service-detail-glass-variant='danger'/);
  assert.match(settings, /data-service-detail-glass-variant=\{isCurrent \? "success" : selected \? "primary" : undefined\}/);
  assert.match(settings, /data-service-detail-glass-variant=\{isAttached \? "info" : undefined\}/);
  assert.match(settings, /data-service-detail-glass-variant="danger"/);
  assert.match(shell, /data-service-detail-glass-exempt="true"/);
  assert.match(detail, /glassTokens=\{detailGlass\}/);
  assert.match(mobileNav, /glassTokens = null/);
  assert.match(mobileNav, /backdropFilter: glassTokens\?\.blur/);
  assert.match(mobileNav, /background: glassTokens\?\.background/);
  assert.match(navbar, /onRefresh = null/);
  assert.match(navbar, /refreshIntervalLabel/);
  assert.match(navbar, /setIntervalMenuAnchor/);
});


test("Service Detail glass treatment is scoped to top-level papers and fixed background", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const constants = read("src/components/service_detail/constants.js");

  assert.ok(detail.includes('"&&& .MuiPaper-root:not([data-service-detail-glass-exempt='));
  assert.ok(detail.includes('"& .MuiPaper-root .MuiPaper-root:not([data-service-detail-glass-exempt='));
  assert.ok(detail.includes('backdropFilter: "none !important"'));
  assert.ok(detail.includes('boxShadow: `${detailGlass.edges.nestedShadow} !important`'));
  assert.ok(detail.includes('data-service-detail-background="true"'));
  assert.ok(detail.includes('position: "fixed"'));
  assert.ok(constants.includes("DEFAULT_REFRESH_INTERVAL_MS = 5000"));
});

test("Dashboard skips its hidden account-balance poll while Service Detail is active", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");

  assert.ok(dashboard.includes("if (isServiceDetailRoute) return undefined;"));
  assert.ok(dashboard.includes("}, [isServiceDetailRoute]);"));
});

test("Service Detail stays inside the V1 dashboard shell and transitions the existing sidebar away", () => {
  const app = read("src/App.jsx");
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const sidebar = read("src/components/dashboard/DashboardV1Sidebar.jsx");
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");

  assert.ok(app.includes('<Route path="services/:id/:section" element={<ServiceDetail'));
  assert.ok(app.includes('<Route path="services/:id" element={<ServiceDetail'));
  assert.ok(!app.includes('path="dashboard/v1/services/:id'));
  assert.ok(!app.includes("data-service-detail-scroll"));
  assert.ok(dashboard.includes('location.pathname.startsWith("/dashboard/v1/services/")'));
  assert.ok(dashboard.includes("{!isServiceDetailRoute && header}"));
  assert.ok(dashboard.includes("collapsed={isServiceDetailRoute && !mobileOpen}"));
  assert.ok(dashboard.includes("px: isServiceDetailRoute ? 0 :"));
  assert.ok(dashboard.includes("<Outlet />"));
  assert.ok(!dashboard.includes("<Outlet context="));
  assert.ok(sidebar.includes("width: collapsed ? 0 : SIDEBAR_WIDTH"));
  assert.ok(sidebar.includes("width 280ms cubic-bezier"));
  assert.ok(sidebar.includes("translateX(${outwardOffset}px)"));
  assert.ok(navbar.includes('top: serviceDetail ? { xs: 8, sm: 12 } : 0'));
  assert.ok(navbar.includes('borderRadius: serviceDetail ? { xs: "16px", sm: "20px" } : 0'));
  assert.ok(!detail.includes("useOutletContext"));
  assert.ok(!detail.includes("onMenuClick="));
  assert.ok(!detail.includes("DashboardV1Sidebar"));
  assert.ok(!detail.includes("dashboardMenuOpen"));
  assert.ok(detail.includes('data-service-detail-page="true"'));
});



test("Services opens Service Detail directly inside the active dashboard route", () => {
  const services = read("src/components/service/Services.jsx");

  assert.match(services, /import \{ useLocation, useNavigate \} from "react-router-dom"/);
  assert.match(services, /const dashboardBase = location\.pathname\.startsWith\("\/dashboard\/v1"\) \? "\/dashboard\/v1" : "\/dashboard"/);
  assert.match(services, /navigate\(\x60\$\{dashboardBase\}\/services\/\$\{id\}\x60/);
  assert.doesNotMatch(services, /navigate\(\x60\/dashboard\/services\/\$\{id\}\x60/);
  assert.match(services, /\[dashboardBase, navigate, onOpen\]/);
});

test("Service Detail returns directly to the services route in the active dashboard", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");

  assert.ok(detail.includes("serviceDetail"));
  assert.ok(detail.includes("onRefresh={handleManualRefresh}"));
  assert.ok(!detail.includes("<ServiceToolbar"));
  assert.ok(navbar.includes("navigate(dashboardBase + \"/services\")"));
  assert.ok(navbar.includes('"Back to services"'));
});

test("Dashboard navbar uses borderless glass controls for profile and credit", () => {
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const accountMenu = read("src/components/layout/AccountMenu.jsx");

  const navButtonStart = navbar.indexOf("const navButtonSx = {");
  const navButtonEnd = navbar.indexOf("\n  };", navButtonStart);
  const navButton = navbar.slice(navButtonStart, navButtonEnd);
  assert.ok(navButton.includes("border: 0"));
  assert.ok(navButton.includes('bgcolor: "transparent"'));
  assert.ok(navbar.includes('border: 0,\n        borderBottom: serviceDetail ? 0 : "1px solid"'));

  const creditStart = navbar.indexOf('aria-label={balance == null ? t("Open usage and credit")');
  const creditEnd = navbar.indexOf("</Box>", creditStart);
  const creditControl = navbar.slice(creditStart, creditEnd);
  assert.ok(creditStart >= 0 && creditEnd > creditStart);
  assert.ok(creditControl.includes("border: 0"));
  assert.ok(creditControl.includes('bgcolor: "transparent"'));
  assert.ok(!creditControl.includes('borderColor: "primary.main"'));

  const profileStart = accountMenu.indexOf("const trigger = (");
  const profileEnd = accountMenu.indexOf("</IconButton>", profileStart);
  const profileTrigger = accountMenu.slice(profileStart, profileEnd);
  assert.ok(profileTrigger.includes("border: 0"));
  assert.ok(profileTrigger.includes('borderColor: "transparent"'));
});

test("Account menu avatar trigger stays perfectly circular after navbar sizing styles", () => {
  const accountMenu = read("src/components/layout/AccountMenu.jsx");
  const start = accountMenu.indexOf("const trigger = (");
  const end = accountMenu.indexOf("</IconButton>", start);
  const trigger = accountMenu.slice(start, end);

  assert.ok(start >= 0 && end > start);
  assert.ok(trigger.includes("...buttonSx"));
  assert.ok(trigger.includes("width: buttonSx.width || size + 4"));
  assert.ok(trigger.includes("height: buttonSx.width || size + 4"));
  assert.ok(trigger.includes('aspectRatio: "1 / 1"'));
  assert.ok(trigger.includes('borderRadius: "50% !important"'));
  assert.ok(trigger.includes('overflow: "hidden"'));
  assert.ok(trigger.includes("padding: 0"));
});

test("Dashboard and Service Detail share one account menu with Home and preferences", () => {
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const accountMenu = read("src/components/layout/AccountMenu.jsx");
  const accountPreferences = read("src/components/layout/AccountPreferences.jsx");
  const controlsStart = navbar.search(/<Stack\s+direction="row"\s+alignItems="center"\s+spacing=\{\{\s*xs:\s*0\.4,\s*sm:\s*0\.75\s*\}\}/);
  const accountStart = navbar.indexOf("<AccountMenu", controlsStart);
  const rightControls = navbar.slice(controlsStart, accountStart);

  assert.ok(controlsStart >= 0 && accountStart > controlsStart);
  assert.ok(rightControls.includes("!serviceDetail && ("));
  assert.ok(rightControls.includes('<LanguageSwitcher buttonSx={navButtonSx} />'));
  assert.ok(rightControls.includes("<ThemeMenuButton"));
  assert.ok(rightControls.includes("<WalletOutlinedIcon"));
  assert.ok(navbar.includes('profilePath={dashboardBase + "/profile"}'));
  assert.ok(navbar.includes('usagePath={dashboardBase + "/usage"}'));
  assert.ok(navbar.includes('homePath="/"'));
  assert.ok(dashboard.includes('homePath="/"'));
  assert.ok(navbar.includes('<AccountPreferences'));
  assert.ok(dashboard.includes('<AccountPreferences'));
  assert.ok(navbar.includes('import AccountPreferences from "../layout/AccountPreferences.jsx"'));
  assert.ok(navbar.includes('position: serviceDetail ? "fixed" : "sticky"'));
  assert.ok(navbar.includes('left: serviceDetail ? 0 : "auto"'));
  assert.ok(detail.includes('pt: { xs: "76px", sm: "94px", md: "94px" }'));
  assert.ok(accountMenu.includes("{homePath ? ("));
  assert.ok(accountMenu.includes('navigate(homePath || "/")'));
  assert.ok(accountPreferences.includes("export default function AccountPreferences"));
  assert.ok(accountPreferences.includes("ToggleButtonGroup"));
});
test("Service Detail has no sidebar menu and does not mount a second sidebar", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const v1Sidebar = read("src/components/dashboard/DashboardV1Sidebar.jsx");
  const classicSidebar = read("src/components/dashboard/DashboardSidebar.jsx");

  assert.doesNotMatch(detail, /onMenuClick=|useOutletContext/);
  assert.doesNotMatch(detail, /<DashboardV1Sidebar|<DashboardSidebar|dashboardMenuOpen/);
  assert.match(navbar, /const showMenu = !profileMode && typeof onMenuClick === "function"/);
  assert.match(navbar, /display: serviceDetail \? "inline-flex" : \{ xs: "inline-flex", md: "none" \}/);
  assert.match(dashboard, /import DashboardV1Sidebar from "\.\/DashboardV1Sidebar\.jsx"/);
  assert.match(dashboard, /<DashboardV1Sidebar[\s\S]*?collapsed=\{isServiceDetailRoute && !mobileOpen\}/);
  assert.match(v1Sidebar, /export function DashboardV1SidebarContent/);
  assert.match(v1Sidebar, /transition: \[/);
  assert.match(classicSidebar, /variant="permanent"/);
  assert.doesNotMatch(classicSidebar, /desktopOverlay/);
});


test("Service Detail keeps all six sections in the mobile bottom sheet without a More group", () => {
  const mobileNav = read("src/components/service_detail/components/MobileNavFab.jsx");
  const tests = ["overview", "create", "logs", "settings", "sharing", "shell"];
  for (const tab of tests) assert.ok(mobileNav.includes(`value: "${tab}"`), `Missing mobile section: ${tab}`);
  assert.match(mobileNav, /anchor="bottom"/);
  assert.doesNotMatch(mobileNav, /label: "More"|primary: "More"|more-sections/i);
});

test("Service Detail deployment creation uses a three-step dialog wizard and keeps editing in the same flow", () => {
  const panel = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  assert.match(panel, /<Stepper activeStep=\{wizardStep\}/);
  assert.match(panel, /\["Details", "Configure", "Review"\]/);
  assert.match(panel, /fullScreen=\{isMobile\}/);
  assert.match(panel, /onSubmit=\{handleWizardSubmit\}/);
  assert.match(panel, /openCreateWizard/);
  assert.match(panel, /if \(editingDeployId\) \{/);
  assert.match(detail, /return createdSuccessfully;/);
});

test("Service Detail top chrome remains compact and exposes refresh settings without a second toolbar", () => {
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const controls = read("src/components/service_detail/components/GlobalServiceControls.jsx");
  assert.match(navbar, /maxWidth: serviceDetail \? "none" : "100%"/);
  assert.match(navbar, /width: serviceDetail[\s\S]*?calc\(100% - 32px\)/);
  assert.match(navbar, /onRefresh = null/);
  assert.match(detail, /<DashboardNavbar[\s\S]*?onRefresh=\{handleManualRefresh\}/);
  assert.match(controls, /maxWidth: "100%"/);
  assert.match(controls, /flex: "1 1 220px"/);
  assert.doesNotMatch(detail, /<ServiceToolbar/);
});


test("desktop runtime summary avoids repeating the service title while retaining copyable runtime identity", () => {
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const controls = read("src/components/service_detail/components/GlobalServiceControls.jsx");
  assert.match(detail, /serviceName=\{service\?\.name/);
  assert.match(controls, /<ServiceIdentity service=\{service\} onCopied=\{onCopyFeedback\} \/>/);
  assert.doesNotMatch(controls, /<Typography variant="h6" title=\{service\?\.name/);
  assert.match(controls, /service-header-status/);
  assert.match(controls, /ServicePlatformBadge/);
  assert.match(navbar, /serviceName = ""/);
});


test("Service Detail aligns runtime controls and every tab panel to the same full-width content rail", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const controls = read("src/components/service_detail/components/GlobalServiceControls.jsx");
  const overview = read("src/components/service_detail/components/OverviewPanel.jsx");
  const deploys = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  const logs = read("src/components/service_detail/components/LogsPanel.jsx");
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");

  assert.match(detail, /Every service tab and the shared runtime controls use one[\s\S]*?"& > \*":/);
  assert.match(detail, /maxWidth: "100%"/);
  assert.match(controls, /maxWidth: "100%",\s*mx: 0/);
  for (const [name, panel] of [["Overview", overview], ["Deploys", deploys], ["Logs", logs], ["Settings", settings]]) {
    assert.ok(panel.includes('maxWidth: "100%"'), `${name} must remain constrained to the content rail`);
    assert.ok(panel.includes('width: "100%"'), `${name} must fill the content rail`);
  }
  assert.doesNotMatch(controls, /maxWidth: 1080|mx: "auto"/);
  assert.doesNotMatch(overview, /maxWidth: 960/);
  assert.doesNotMatch(deploys, /maxWidth: 960/);
  assert.doesNotMatch(logs, /maxWidth: 960/);
  assert.doesNotMatch(settings, /maxWidth: 960/);
});

test("Dashboard navbar action slots share consistent touch targets and responsive alignment", () => {
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  assert.match(navbar, /minWidth: \{ xs: 36, sm: 38 \}/);
  assert.match(navbar, /height: \{ xs: 36, sm: 38 \}/);
  assert.match(navbar, /minWidth: \{ xs: 52, sm: 58 \}/);
  assert.match(navbar, /"& > \*":\s*\{ flexShrink: 0 \}/);
  assert.match(navbar, /width: \{ xs: 36, sm: 38 \}[\s\S]*?placeItems: "center"/);
});


test("Service Detail refresh interval menu stays content-sized instead of stretching to full width", () => {
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  assert.match(navbar, /width: "max-content !important"/);
  assert.match(navbar, /minWidth: "min\(220px, calc\(100vw - 24px\)\) !important"/);
  assert.match(navbar, /maxWidth: "calc\(100vw - 24px\) !important"/);
});

test("Service Detail background SVG remains viewport-anchored while tab content height changes", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  assert.match(detail, /data-service-detail-background="true"/);
  const fixedLayer = detail.slice(detail.indexOf('data-service-detail-background="true"'), detail.indexOf("<DashboardNavbar"));
  assert.match(fixedLayer, /position: "fixed"/);
  assert.match(fixedLayer, /inset: 0/);
  assert.match(fixedLayer, /backgroundSize: "cover"/);
  const pageRoot = detail.slice(detail.indexOf('data-service-detail-page="true"'), detail.indexOf('data-service-detail-background="true"'));
  assert.doesNotMatch(pageRoot, /backgroundImage:\s*`url\(/);
  assert.match(fixedLayer, /backgroundImage:\s*`url\(/);
});


test("Service Detail glass shadows stay inside each box instead of bleeding into adjacent cards", () => {
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const controls = read("src/components/service_detail/components/GlobalServiceControls.jsx");
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");
  const sharing = read("src/components/service_detail/components/ServiceSharingPanel.jsx");
  const deployCard = read("src/components/service_detail/components/DeployCard.jsx");
  const mobileNav = read("src/components/service_detail/components/MobileNavFab.jsx");

  const shadowStart = detail.indexOf("const SERVICE_DETAIL_GLASS_SHADOWS");
  const shadowEnd = detail.indexOf("\n});", shadowStart) + 4;
  const glassShadows = detail.slice(shadowStart, shadowEnd);
  assert.ok(shadowStart >= 0 && shadowEnd > shadowStart);
  assert.match(glassShadows, /inset 0 1px 0/);
  assert.match(glassShadows, /inset 0 0 18px/);
  assert.doesNotMatch(glassShadows, /(?:^|,\s*)0\s+\d+px\s+\d+px/);
  assert.match(detail, /isolation: "isolate"/);
  assert.ok(detail.includes('boxShadow: `${detailGlass.shadow}, ${detailGlass.edges.shadow} !important`'));
  assert.ok(detail.includes('boxShadow: `${detailGlass.edges.nestedShadow} !important`'));
  assert.doesNotMatch(detail, /0 4px 14px rgba\(0,0,0,0\.13\)/);

  for (const source of [settings, sharing, deployCard]) {
    assert.match(source, /isolation: "isolate"/);
    assert.match(source, /inset 0 0 0 1px/);
    assert.doesNotMatch(source, /boxShadow:\s*["'`]?0\s+\d+px\s+\d+px/);
  }
  assert.match(controls, /inset 0 0 0 1px rgba\(244,67,54/);
  assert.doesNotMatch(controls, /\?\s*"0 0 0 1px rgba\(244,67,54/);
  assert.doesNotMatch(mobileNav, /0 8px 28px rgba\(37,99,235,0\.35\)/);
});


test("service detail glass lighting remains inside each card rather than bleeding between cards", () => {
  const source = read("src/components/service_detail/ServiceDetail.jsx");
  const shadows = source.slice(
    source.indexOf("const SERVICE_DETAIL_GLASS_SHADOWS"),
    source.indexOf("function getServiceDetailGlassTokens")
  );

  assert.match(shadows, /frosted:[\s\S]*?inset 0 1px 0/);
  assert.match(shadows, /floating:[\s\S]*?inset 0 1px 0/);
  assert.match(shadows, /"edge-lit":[\s\S]*?inset 0 0 0 1px/);
  assert.match(shadows, /layered:[\s\S]*?inset 0 0 16px/);
  assert.doesNotMatch(shadows, /(?:^|,\s*)0 (?:[1-9]\d*)px/);
});

test("every Service Detail workspace keeps its main panels compact on desktop", () => {
  const create = read("src/components/service_detail/components/CreateDeployPanel.jsx");
  const deployCard = read("src/components/service_detail/components/DeployCard.jsx");
  const logs = read("src/components/service_detail/components/LogsPanel.jsx");
  const logPanel = read("src/components/service_detail/components/LogPanel.jsx");
  const settings = read("src/components/service_detail/components/SettingsPanel.jsx");
  const sharing = read("src/components/service_detail/components/ServiceSharingPanel.jsx");
  const share = read("src/components/service/services/ShareServiceDialog.jsx");
  const shell = read("src/components/service_detail/components/ShellPanel.jsx");

  assert.ok(create.includes('canCreateDeploy ? "minmax(250px, .72fr)'));
  assert.ok(create.includes("service-deploy-create-card"));
  assert.ok(create.includes("service-deploy-list-card"));
  assert.ok(deployCard.includes('p: { xs: 1.2, sm: 1.4 }'));

  assert.ok(logs.includes('gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" }'));
  assert.ok(logPanel.includes("calc(100dvh - 470px)"));
  assert.ok(logPanel.includes('flex: "1 1 auto"'));

  assert.ok(settings.includes('gridTemplateColumns: { xs: "minmax(0, 1fr)", xl: "repeat(2, minmax(0, 1fr))" }'));
  for (const section of ["network", "database", "volume", "plan", "danger-zone"]) {
    assert.ok(settings.includes(`id="${section}"`), `Missing Settings section: ${section}`);
  }
  assert.ok(settings.includes('& > #volume": { gridColumn: "1 / -1"'));

  assert.ok(sharing.includes('repeat(2, minmax(0, 1fr))'));
  assert.ok(sharing.includes("visibleShares.map"));
  assert.ok(shell.includes("clamp(360px, calc(100dvh - 400px), 680px)"));

  // Nested Settings cards and dialogs keep the same compact rhythm.
  assert.ok(settings.includes("p: 1.25, borderRadius: 2, border: \"2px solid\""));
  assert.ok(settings.includes('height: 6, borderRadius: 1, mb: 0.5'));
  assert.ok(settings.includes('DialogActions sx={{ px: 2.5, pb: 1.5 }}'));
  assert.ok(create.includes('py: 1.5, overflowY: "auto"'));
  assert.ok(create.includes('mt: 1.5, "& .MuiStepLabel-label"') || create.includes('mt: 1.5,'));
  assert.ok(share.includes('maxHeight: "min(90dvh, 880px)"'));
  assert.ok(share.includes('DialogContent dividers sx={{ px: 2, py: 1.25, overflowY: "auto" }}'));
});


test("service detail uses a compact horizontal sticky tab rail and grid overview", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const sidebar = read("src/components/service_detail/components/TabSidebar.jsx");
  const detail = read("src/components/service_detail/ServiceDetail.jsx");
  const overview = read("src/components/service_detail/components/OverviewPanel.jsx");
  const controls = read("src/components/service_detail/components/GlobalServiceControls.jsx");

  assert.match(controls, /function ResourceGauge/);
  assert.match(controls, /pathLength="100"/);
  assert.match(controls, /strokeDashoffset=\{100 - value\}/);
  assert.doesNotMatch(controls, /<LinearProgress/);
  assert.match(controls, /beginStopHold/);
  assert.match(controls, /1250/);
  assert.match(controls, /onPointerCancel=\{endStopHold\}/);
  assert.match(controls, /borderRadius: "50%"/);
  assert.match(controls, /setPointerCapture/);

  assert.match(sidebar, /data-service-detail-sticky="true"/);
  assert.match(sidebar, /data-service-detail-glass-exempt="true"/);
  assert.match(sidebar, /position: "sticky"/);
  assert.match(sidebar, /top: 92/);
  assert.match(sidebar, /overflow: "hidden"/);
  assert.match(sidebar, /orientation="horizontal"/);
  assert.match(sidebar, /variant="scrollable"/);
  assert.match(detail, /Desktop section navigation uses the full content rail/);
  assert.doesNotMatch(detail, /width: 240, flexShrink: 0/);
  assert.match(overview, /display: "grid"/);
  assert.match(overview, /repeat\(2, minmax\(0, 1fr\)\)/);

  // Dashboard card containment must not force position: relative on this
  // sticky navigation surface or clip its own scrolling area.
  assert.match(dashboard, /:not\(\[data-service-detail-sticky="true"\]\)/);
  assert.match(
    dashboard,
    /main :is\(\.MuiPaper-root, \.MuiCard-root[\s\S]*?\):not\(\[data-service-detail-sticky="true"\]\)/,
  );
});

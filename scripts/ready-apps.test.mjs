import assert from "node:assert/strict";
import testFn from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(new URL("..", import.meta.url).pathname);

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

testFn("Ready App wizard imports every MUI component it renders", () => {
  const source = read("src/components/ready_apps/ReadyAppWizard.jsx");

  assert.match(source, /import \{[\s\S]*IconButton[\s\S]*\} from "@mui\/material";/);
  assert.match(source, /<IconButton\b/);
});

testFn("Ready App detail has no undeclared IconButton reference", () => {
  const source = read("src/components/ready_apps/ReadyAppDetail.jsx");

  assert.doesNotMatch(source, /<IconButton\b/);
});


testFn("Ready Apps catalog remains backend-driven and does not hard-code a WordPress allowlist", () => {
  const source = read("src/components/ready_apps/ReadyApps.jsx");

  assert.match(source, /\/api\/application-catalog/);
  assert.match(source, /\/apps\//);
  assert.match(source, /setApps\(normalizeList\(response\.data\)\)/);
  assert.doesNotMatch(source, /(?:if|filter|find).*wordpress/i);
});

testFn("Ready Apps catalog accepts both plain arrays and paginated results", () => {
  const source = read("src/components/ready_apps/ReadyApps.jsx");

  assert.match(source, /function normalizeList\(data\)/);
  assert.match(source, /if \(Array\.isArray\(data\)\) return data/);
  assert.match(source, /Array\.isArray\(data\?\.results\)/);
});

testFn("Ready Apps lists expose manual refresh and retry failed catalog requests", () => {
  const library = read("src/components/ready_apps/ReadyApps.jsx");
  const installations = read("src/components/ready_apps/ReadyAppInstallations.jsx");
  for (const source of [library, installations]) {
    assert.match(source, /RefreshRoundedIcon/);
    assert.match(source, /onClick=\{\(\) => load\(true\)\}/);
    assert.match(source, /setTimeout\(\(\) => load\(true\), 12000\)/);
    assert.match(source, /disabled=\{loading \|\| refreshing\}/);
  }

  const wizard = read("src/components/ready_apps/ReadyAppWizard.jsx");
  assert.match(wizard, /VisibilityRoundedIcon/);
  assert.match(wizard, /VisibilityOffRoundedIcon/);
  assert.match(wizard, /Show password/);
  assert.match(wizard, /Hide password/);
  assert.match(wizard, /setShowSecret\(\(visible\) => !visible\)/);
});

testFn("Ready App wizard keeps required settings visible and groups optional defaults", () => {
  const source = read("src/components/ready_apps/ReadyAppWizard.jsx");

  assert.match(source, /function isOptionalAdvancedField\(field\)/);
  assert.match(source, /return !field\.required && \(/);
  assert.match(source, /field\.ui\?\.advanced === true/);
  assert.match(source, /const primaryFields = visibleFields\.filter/);
  assert.match(source, /const optionalFields = visibleFields\.filter/);
  assert.match(source, /Show optional settings/);
  assert.match(source, /Hide optional settings/);
  assert.match(source, /setShowAdvancedFields\(false\)/);
  assert.match(source, /<Collapse in=\{showAdvancedFields\} unmountOnExit>/);
});


testFn("Ready App brands stay consistent from catalog to details, install flow and deployed apps", () => {
  const brand = read("src/components/ready_apps/ReadyAppBrandMark.jsx");
  const catalog = read("src/components/ready_apps/ReadyApps.jsx");
  const detail = read("src/components/ready_apps/ReadyAppDetail.jsx");
  const wizard = read("src/components/ready_apps/ReadyAppWizard.jsx");
  const installations = read("src/components/ready_apps/ReadyAppInstallations.jsx");
  const platform = read("src/components/plans/PlatformIcon.jsx");

  for (const logo of [
    "ready-app-wordpress.svg",
    "ready-app-uptime-kuma.svg",
    "ready-app-mattermost.svg",
    "ready-app-synapse.svg",
    "ready-app-forgejo.svg",
  ]) {
    assert.ok(brand.includes(logo), "Missing Ready App brand fallback " + logo);
  }
  assert.match(platform, /SiWordpress/);
  assert.match(platform, /SiUptimekuma/);
  assert.match(platform, /SiGrafana/);
  assert.match(platform, /variant = "default"/);
  assert.match(platform, /const isCatalog = variant === "catalog"/);
  assert.match(platform, /#F8FAFC/);
  assert.match(platform, /saturate\(1\.18\) contrast\(1\.08\)/);
  assert.match(catalog, /ReadyAppBrandMark/);
  assert.match(detail, /ReadyAppBrandMark/);
  assert.match(detail, /platformKey=\{component\.id \|\| component\.key \|\| component\.label\}/);
  assert.doesNotMatch(detail, /SecurityRoundedIcon/);
  assert.match(wizard, /ReadyAppBrandMark/);
  assert.match(installations, /ReadyAppBrandMark/);
});


testFn("Ready App wizard assigns a validated plan to every child and confirms from a review step", () => {
  const wizard = read("src/components/ready_apps/ReadyAppWizard.jsx");

  assert.match(wizard, /const serviceSpecs = useMemo/);
  assert.match(wizard, /const planOptionsByKey = useMemo/);
  assert.match(wizard, /const servicePlansComplete/);
  assert.match(wizard, /service_plan_ids: servicePlanIds/);
  assert.match(wizard, /Choose a plan for each service/);
  assert.match(wizard, /Review your installation/);
  assert.match(wizard, /Confirm & install/);
  assert.doesNotMatch(wizard, /const \[planId, setPlanId\]/);
  assert.match(wizard, /reason === "backdropClick"/);
  assert.match(wizard, /disableEscapeKeyDown/);
  assert.match(wizard, /fullScreen=\{isMobile\}/);
});

testFn("Ready App detail shows child plans and statuses without a duplicate aggregate resource card", () => {
  const detail = read("src/components/ready_apps/ReadyAppInstallation.jsx");
  const list = read("src/components/ready_apps/ReadyAppInstallations.jsx");

  assert.match(detail, /service\.plan\?\.name/);
  assert.doesNotMatch(detail, />Resources<\/Typography>/);
  assert.match(detail, /cleanupDeleteNavigateRef/);
  assert.match(detail, /shouldNavigateAfterDelete/);
  assert.match(detail, /status === "degraded"/);
  assert.match(detail, /status === "stopped"/);
  assert.match(list, /Needs attention/);
  assert.match(list, /Ready App stopped/);
});


testFn("Dashboard V1 asks for deployment type first and opens the Ready App catalog directly", () => {
  const app = read("src/App.jsx");
  const shell = read("src/components/dashboard/DashboardV1.jsx");
  const sidebar = read("src/components/dashboard/DashboardV1Sidebar.jsx");
  const accountMenu = read("src/components/layout/AccountMenu.jsx");
  const accountPreferences = read("src/components/layout/AccountPreferences.jsx");
  assert.doesNotMatch(shell, /headerSectionLabel|t\("Control plane"\)/);
  assert.match(shell, /fontSize: \{ xs: 18, sm: 21 \}/);
  assert.match(shell, /letterSpacing: "-0.035em"/);
  assert.ok(shell.includes('import AccountPreferences from "../layout/AccountPreferences.jsx";'));
  assert.ok(shell.includes("<AccountPreferences"));
  assert.doesNotMatch(shell, /import ThemeMenuButton|import LanguageSwitcher/);
  assert.doesNotMatch(shell, /PaaS Deployer · \{t\("Control plane"\)\}/);
  assert.ok(accountMenu.includes("preferences ? ("));
  assert.ok(shell.includes("balance={balance}"));
  assert.ok(shell.includes('usagePath="/dashboard/v1/usage"'));
  assert.ok(accountMenu.includes("usagePath = \"/dashboard/usage\""));
  assert.ok(accountMenu.includes("<ButtonBase"));
  assert.ok(accountMenu.includes("onClick={handleUsage}"));
  assert.ok(accountMenu.includes("navigate(usagePath)"));
  assert.ok(sidebar.includes('label: "Installed Apps", path: "/dashboard/v1/ready-apps/installations"'));
  assert.ok(shell.includes('return t("Installed Apps")'));
  assert.doesNotMatch(sidebar, /label: "Deployments"/);
  assert.ok(accountMenu.includes("balance = undefined"));
  assert.ok(accountMenu.includes('aria-label={t("Account credit")}'));
  assert.ok(accountMenu.includes('justifyContent="space-between"'));
  assert.ok(accountMenu.includes('minWidth: preferences ? "min(306px, calc(100vw - 24px))" : "min(270px, calc(100vw - 24px))"'));
  assert.ok(!accountMenu.includes('<Typography sx={{ fontSize: 10.5, fontWeight: 750, whiteSpace: "nowrap" }}>'));
  assert.ok(accountMenu.includes('Number(balance).toLocaleString(undefined, { maximumFractionDigits: 3 })'));
  assert.ok(accountMenu.includes('key={theme.direction}'));
  assert.ok(accountMenu.includes('horizontal: theme.direction === "rtl" ? "left" : "right"'));
  assert.ok(accountMenu.includes('import { useLocale } from "../../i18n/LocaleProvider.jsx";'));
  assert.ok(accountPreferences.includes('ToggleButton value="fa"'));
  assert.ok(accountPreferences.includes('ToggleButton value="en-us"'));
  assert.ok(accountPreferences.includes('ToggleButton value="light"'));
  assert.ok(accountPreferences.includes('ToggleButton value="system"'));
  assert.ok(accountPreferences.includes('ToggleButton value="dark"'));
  assert.ok(accountPreferences.indexOf('ToggleButton value="light"') < accountPreferences.indexOf('ToggleButton value="system"'));
  assert.ok(accountPreferences.indexOf('ToggleButton value="system"') < accountPreferences.indexOf('ToggleButton value="dark"'));
  assert.ok(shell.includes('shape: { borderRadius: 10 }'));
  assert.ok(shell.includes('surface: "14px"'));
  assert.ok(shell.includes('nested: "10px"'));
  assert.ok(shell.includes('"& .MuiPaper-root .MuiPaper-root"'));
  assert.ok(shell.includes('table: "12px"'));
  assert.ok(shell.includes('field: "9px"'));
  assert.ok(shell.includes('"& .MuiPaper-root"'));
  assert.ok(shell.includes('"& .MuiTableContainer-root"'));
  assert.ok(shell.includes('color: isDeploymentArea ? "primary.main" : "text.primary"'));
  assert.ok(shell.includes('return t("Ready Apps")'));
  assert.ok(shell.includes('t("Application plans")'));
  assert.ok(shell.includes('height: "100dvh"'));
  assert.ok(shell.includes('maxHeight: "100dvh"'));
  assert.ok(shell.includes('data-dashboard-v1-scroll="content"'));
  assert.ok(shell.includes('overflowY: "auto"'));
  assert.ok(shell.includes('overscrollBehaviorY: "contain"'));
  assert.ok(shell.includes('flexShrink: 0'));
  assert.doesNotMatch(shell, /position: "sticky", top: 0, alignSelf: "flex-start"/);
  assert.ok(app.includes('height: isV1Path ? "100dvh" : "auto"'));
  assert.ok(app.includes('overflowY: isV1Path ? "hidden" : "visible"'));
  assert.ok(app.includes('dashboardScroller?.scrollTo({ top: 0, left: 0, behavior: "auto" })'));
  const studio = read("src/components/dashboard/DeploymentStudio.jsx");
  const pathSwitcher = read("src/components/dashboard/DeploymentPathSwitcher.jsx");
  const workspaceBar = read("src/components/dashboard/DeploymentWorkspaceBar.jsx");
  const plans = read("src/components/dashboard/DeploymentPlans.jsx");
  assert.ok(plans.includes('import { ServiceChoiceMark, ReadyAppsChoiceMark } from "./DeploymentChoiceMarks.jsx";'));
  assert.ok(plans.includes("function ChoiceIllustration"));
  assert.ok(plans.includes('kind="service" compact={isMobile}'));
  assert.ok(plans.includes('kind="ready" compact={isMobile}'));
  assert.ok(plans.includes("<ServiceChoiceMark size={compact ? 76 : 100} />"));
  assert.ok(plans.includes("<ReadyAppsChoiceMark size={compact ? 76 : 100} />"));
  assert.doesNotMatch(plans, /AccountTreeRoundedIcon|TerminalRoundedIcon|WidgetsRoundedIcon|CloudDownloadRoundedIcon/);
  assert.match(plans, /PlatformIcon[\s\S]*?size=\{32\}[\s\S]*?variant="catalog"/);
  assert.doesNotMatch(plans, /width: 38, height: 38/);
  const choiceMarks = read("src/components/dashboard/DeploymentChoiceMarks.jsx");
  assert.match(choiceMarks, /export function ServiceChoiceMark/);
  assert.match(choiceMarks, /export function ReadyAppsChoiceMark/);
  assert.match(choiceMarks, /viewBox="0 0 112 112"/);
  assert.ok(plans.includes('const SERVICE_TECH_STACK = ['));
  assert.ok(plans.includes('const READY_APP_STACK = ['));
  assert.ok(plans.includes("function ChoiceIllustration"));
  assert.ok(plans.includes('gridTemplateColumns: "repeat(6, minmax(0, 1fr))"'));
  assert.ok(plans.includes('(index - 2) * 2'));
  assert.ok(plans.includes('gridRow: index < 3 ? 1 : 2'));
  assert.ok(plans.includes('xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))"'));
  assert.ok(plans.includes('minHeight: { xs: "auto", sm: "calc(100dvh - 180px)" }'));
  assert.ok(plans.includes('"#ff914d"'));
  assert.ok(plans.includes('"#8b7cff"'));
  assert.ok(plans.includes('"#42d6c7"'));
  assert.ok(plans.includes('xs: 112, sm: 132'));
  assert.ok(plans.includes('minHeight: { xs: 252, sm: 292 }'));
  assert.ok(plans.includes("ServiceChoiceMark") && plans.includes("ReadyAppsChoiceMark"));
  const catalog = read("src/components/ready_apps/ReadyApps.jsx");
  const detail = read("src/components/ready_apps/ReadyAppDetail.jsx");
  const wizard = read("src/components/ready_apps/ReadyAppWizard.jsx");
  const overview = read("src/components/dashboard/DashboardV1Overview.jsx");
  const networks = read("src/components/networks/Networks.jsx");
  const volumes = read("src/components/volumes/Volumes.jsx");
  const usage = read("src/components/dashboard/UsagePage.jsx");
  assert.ok(overview.includes('borderRadius: "14px"'));
  assert.ok(plans.includes('borderRadius: "14px"'));
  assert.ok(networks.includes('borderRadius: "14px"'));
  assert.ok(volumes.includes('borderRadius: "14px"'));
  assert.ok(usage.includes('borderRadius: "4px"'));

  assert.ok(app.includes('path="plans" element={<DeploymentStudio />}>'));
  assert.ok(app.includes('path="catalog" element={<ReadyApps />}'));
  assert.ok(app.includes('path="catalog/:id" element={<ReadyAppDetail />}'));
  assert.ok(app.includes('path="ready-apps" element={<Navigate to="/dashboard/v1/plans/catalog" replace />}'));
  assert.ok(studio.includes("<Outlet />"));
  assert.doesNotMatch(studio, /<Tabs|<Tab/);

  assert.ok(sidebar.includes('label: "Plans & deploy", path: "/dashboard/v1/plans"'));
  assert.equal((sidebar.match(/path: "\/dashboard\/v1\/plans"/g) || []).length, 1);
  assert.ok(!sidebar.includes('label: "App catalog"'));
  assert.ok(shell.includes('navigate("/dashboard/v1/plans")'));

  assert.ok(plans.includes("What would you like to deploy?"));
  assert.ok(plans.includes('onClick={() => navigate("/dashboard/v1/plans?mode=project&resource=" + resourceKind)}'));
  assert.ok(plans.includes('onClick={() => navigate("/dashboard/v1/plans/catalog")}'));
  assert.ok(plans.includes('<DeploymentWorkspaceBar value="project">'));
  assert.ok(workspaceBar.includes('<DeploymentPathSwitcher value={value} fullWidth />'));
  assert.ok(workspaceBar.includes('borderRadius: "14px"'));
  assert.ok(pathSwitcher.includes('borderRadius: { xs: "12px !important", sm: "10px !important" }'));
  assert.ok(pathSwitcher.includes('t("New service")'));
  assert.doesNotMatch(pathSwitcher, /t\("My project"\)/);
  assert.ok(plans.includes('const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));'));
  assert.ok(plans.includes('placeholder={isMobile ? t("Search plans…") : t("Search plans by name, platform or resources…")}'));
  assert.ok(plans.includes('direction="row"'));
  assert.ok(plans.includes('startIcon={<TuneRoundedIcon />}'));
  assert.ok(plans.includes('flexWrap="nowrap"'));
  assert.ok(plans.includes('display: { xs: "none", sm: "inline" }'));
  const catalogStyles = read("src/components/dashboard/deploymentCatalogStyles.js");
  assert.ok(plans.includes("DEPLOYMENT_CATALOG_GRID_SX"));
  assert.ok(plans.includes("DEPLOYMENT_SEARCH_FIELD_SX"));
  assert.ok(plans.includes("DEPLOYMENT_COUNT_CHIP_SX"));
  assert.ok(plans.includes("DEPLOYMENT_REFRESH_BUTTON_SX"));
  assert.ok(catalogStyles.includes('xs: "minmax(0, 1fr)"'));
  assert.ok(catalogStyles.includes('sm: "repeat(2, minmax(0, 1fr))"'));
  assert.ok(catalogStyles.includes('lg: "repeat(3, minmax(0, 1fr))"'));
  assert.ok(catalogStyles.includes("Explicit tracks preserve the empty slot"));
  assert.ok(plans.includes('gridTemplateColumns: {\n                xs: "minmax(0, 1fr) auto",\n                sm: "minmax(0, 1fr) 200px",'));
  assert.ok(plans.includes('bgcolor: theme.palette.mode === "dark"'));
  assert.ok(plans.includes('"#f8fafc"'));
  assert.doesNotMatch(plans, /auto-fit|PLAN_GRID_SX|maxWidth: 1120/);
  assert.doesNotMatch(plans, /t\("matching plans"\)/);
  assert.doesNotMatch(plans, /<Typography variant="overline" color="primary.main"[^>]*>\s*\{t\("DEPLOYMENT"\)\}/);
  assert.ok(plans.includes('t("Clear filters")'));
  assert.ok(plans.includes('const mode = searchParams.get("mode") === "project" ? "project" : ""'));
  assert.ok(plans.includes('minHeight: { xs: "auto", sm: "calc(100dvh - 180px)" }'));
  assert.ok(plans.includes('navigate("/dashboard/v1/plans/catalog")'));
  assert.ok(plans.includes('{!mode ? ('));
  assert.ok(plans.includes("Search plans by name, platform or resources"));
  assert.ok(plans.includes("params: { page, page_size: 100 }"));
  assert.ok(plans.includes("plan_id: planId(selectedPlan)"));
  assert.ok(plans.includes('type === "APP" && !isDatabasePlatform(platformKey)'));
  assert.ok(plans.includes('type === "DB" && isDatabasePlatform(platformKey)'));
  assert.ok(plans.includes("createProjectService(selectedPlan)"));
  assert.doesNotMatch(plans, /<Dialog|What do you want to deploy/);
  assert.doesNotMatch(plans, /t\("My project"\)/);
  assert.ok(plans.includes('{t("New service")}'));

  assert.ok(catalog.includes('const isPlanCatalog = location.pathname.startsWith("/dashboard/v1/plans/catalog")'));
  assert.ok(catalog.includes("const CATALOG_ROOT"));
  assert.ok(catalog.includes('to={catalogBase + "/" + encodeURIComponent(app.id) + location.search}'));
  assert.ok(catalog.includes("Installed Apps"));
  assert.doesNotMatch(catalog, /Deployed Apps/);
  const installations = read("src/components/ready_apps/ReadyAppInstallations.jsx");
  const installationDetail = read("src/components/ready_apps/ReadyAppInstallation.jsx");
  assert.match(installations, /Search installed apps/);
  assert.match(installationDetail, /Installed Apps/);
  assert.doesNotMatch(installations, /Deployed Apps/);
  assert.doesNotMatch(installationDetail, /Deployed Apps/);
  const readyToolbar = catalog.slice(catalog.indexOf('<DeploymentWorkspaceBar value="ready">'), catalog.indexOf("</DeploymentWorkspaceBar>"));
  assert.match(readyToolbar, /<IconButton/);
  assert.match(readyToolbar, /aria-label=\{t\("Refresh"\)\}/);
  assert.match(readyToolbar, /visibleApps\.length\.toLocaleString\(locale\).*t\("Apps"\)/);
  assert.doesNotMatch(readyToolbar, /Refreshing…|>Refresh</);
  assert.doesNotMatch(catalog, /Choose a resource plan first/);
  assert.match(catalog, /export default function ReadyApps\(\) \{\s*const \{ t, language \} = useLocale\(\);\s*const locale = language === "fa" \? "fa-IR" : "en-US";/);
  assert.ok(catalog.includes('py: isPlanCatalog ? 0 : { xs: 1.25, md: 1.75 }'));
  assert.ok(catalog.includes("spacing={isPlanCatalog ? 1.7 : 1.6}"));
  assert.ok(catalog.includes("? DEPLOYMENT_SEARCH_FIELD_SX"));
  assert.ok(catalog.includes('borderRadius: "10px"'));
  assert.ok(catalog.includes("DEPLOYMENT_COUNT_CHIP_SX"));
  assert.ok(catalog.includes("DEPLOYMENT_REFRESH_BUTTON_SX"));
  assert.ok(catalog.includes("t(\"Apps\").toLocaleLowerCase(locale)"));
  assert.ok(catalog.includes("const appGridSx = isPlanCatalog"));
  assert.match(plans, /<Drawer\s+anchor="bottom"/);
  assert.match(plans, /platformFilterOpen/);
  assert.match(plans, /display: \{ xs: "inline-flex", sm: "none" \}/);
  assert.match(plans, /display: \{ xs: "none", sm: "block" \}/);
  assert.match(plans, /borderTopLeftRadius: 24/);
  assert.match(plans, /setPlatform\(item\);\s*setPlatformFilterOpen\(false\)/);
  assert.ok(plans.includes('<Stack spacing={1.7}'));
  assert.ok(shell.includes('return t("Ready Apps")'));
  assert.ok(catalog.includes('<DeploymentWorkspaceBar value="ready">'));
  assert.doesNotMatch(catalog, /Browse ready-to-run applications, configure their services and deploy/);
  assert.doesNotMatch(catalog, /component="h1"/);
  assert.ok(catalog.includes("fullWidth"));
  assert.ok(catalogStyles.includes('width: "100%"'));
  assert.ok(!catalog.includes('maxWidth: 560'));
  assert.ok(pathSwitcher.includes("value === \"ready\" ? \"secondary\" : \"primary\""));
  assert.ok(pathSwitcher.includes('"/dashboard/v1/plans/catalog"'));
  assert.ok(pathSwitcher.includes('"/dashboard/v1/plans?mode=project"'));
  assert.ok(pathSwitcher.includes('sm: "auto"'));
  assert.ok(workspaceBar.includes('Choose how you want to deploy') === false);

  assert.ok(detail.includes("initialPlanId={selectedPlanId}"));
  assert.ok(detail.includes("catalogReturn"));
  assert.doesNotMatch(detail, /Choose a resource plan first/);
  assert.ok(wizard.includes("const preferredPlanKey = useMemo"));
  assert.ok(wizard.includes("<Autocomplete"));
  assert.ok(wizard.includes("service_plan_ids: servicePlanIds"));
});


testFn("Installed Apps uses a compact search and refresh toolbar without a duplicate page heading", () => {
  const source = read("src/components/ready_apps/ReadyAppInstallations.jsx");

  assert.ok(source.includes('placeholder="Search installed apps…"'));
  assert.ok(source.includes('aria-label="Refresh installed apps"'));
  assert.ok(source.includes("const filteredInstallations = useMemo"));
  assert.ok(source.includes("{filteredInstallations.map((installation) => ("));
  assert.ok(source.includes("No installed apps match your search."));
  assert.ok(source.includes('py: { xs: 1.25, sm: 2 }'));
  assert.doesNotMatch(source, /component="h1"|Installed Apps\s*<\/Typography>/);
  assert.doesNotMatch(source, /startIcon=\{<ArrowBackRoundedIcon/);
});

testFn("My Services toolbar removes duplicate headings and keeps search, filters and actions compact", () => {
  const toolbar = read("src/components/service/services/ServicesToolbar.jsx");
  const services = read("src/components/service/Services.jsx");

  assert.doesNotMatch(toolbar, /t\("My Services"\)/);
  assert.doesNotMatch(toolbar, /Build from scratch or start with a managed app/);
  assert.ok(toolbar.includes('placeholder="Search services by name or owner…'));
  assert.ok(toolbar.includes('aria-label="Search services"'));
  assert.ok(toolbar.includes('aria-label="Refresh services"'));
  assert.ok(toolbar.includes('aria-label="Services settings"'));
  assert.ok(toolbar.includes('height: 27'));
  assert.ok(toolbar.includes('width: 94, minWidth: 94'));
  assert.ok(toolbar.includes('key: "shared_with_me"'));
  assert.ok(toolbar.includes('key: "shared_by_me"'));
  assert.ok(services.includes('py: { xs: 1, sm: 1.75 }'));
});


testFn("Manage Ready App opens the matching catalog item rather than the Installed Apps list", () => {
  const serviceItem = read("src/components/service/services/ServiceItem.jsx");
  assert.match(serviceItem, /const catalogId = String\(s\?\.source_config\?\.catalog_id/);
  assert.match(serviceItem, /to=\{catalogId[\s\S]*?plans\/catalog\//);
  assert.match(serviceItem, /s\.application_instance_id[\s\S]*?ready-apps\/installations/);
  assert.match(serviceItem, /useLocation/);
});

testFn("Ready App overview is compact and uses one no-glow Glass surface without changing its install wizard", () => {
  const detail = read("src/components/ready_apps/ReadyAppDetail.jsx");
  const glass = read("src/components/NoGlowGlass.jsx");
  assert.match(detail, /NoGlowGlass/);
  assert.match(detail, /App overview/);
  assert.match(detail, /Included components/);
  assert.match(detail, /App information/);
  assert.match(detail, /initialPlanId=\{selectedPlanId\}/);
  assert.match(detail, /onOpenInstallation=\{\(installationId\)/);
  assert.match(glass, /import \{ Glass \} from "@samasante\/liquid-glass"/);
  assert.match(glass, /frost: 4/);
  assert.match(glass, /sheen: 0/);
  assert.match(glass, /glow: 0/);
  assert.match(glass, /specular: 0/);
  assert.match(glass, /boxShadow: "none"/);
});

testFn("Ready App cleanup remains actionable when installation details fail to load or the run is cancelled", () => {
  const detail = read("src/components/ready_apps/ReadyAppInstallation.jsx");
  assert.match(detail, /if \(!installation\)[\s\S]*?Cleanup is still available[\s\S]*?onClick=\{\(\) => setActionDialog\("delete"\)\}/);
  assert.match(detail, /"running", "stopping", "stopped", "degraded", "failed", "cancelled"[\s\S]*?Cleanup/);
  assert.match(detail, /method: "DELETE"[\s\S]*?\/installations\//);
});

testFn("ticket create and chat use the actual no-glow Liquid Glass material", () => {
  const create = read("src/components/tickets/CreateTicket.jsx");
  const detail = read("src/components/tickets/TicketDetail.jsx");
  const composer = read("src/components/tickets/ChatComposer.jsx");
  const glass = read("src/components/NoGlowGlass.jsx");
  assert.match(create, /<NoGlowGlass[\s\S]*?data-ticket-glass="create"/);
  assert.match(create, /component="form"/);
  assert.match(detail, /<NoGlowGlass[\s\S]*?data-ticket-glass="detail"/);
  assert.match(detail, /overflowY: "auto"/);
  assert.match(composer, /data-ticket-composer="true"/);
  assert.doesNotMatch(composer, /backdropFilter|WebkitBackdropFilter|0 3px 10px/);
  assert.match(composer, /inset 0 0 0 1px/);
  assert.match(glass, /glow: 0/);
  assert.match(glass, /sheen: 0/);
});

testFn("V1 cards and dashboard overlays avoid wide diffuse Liquid Glass halos", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  assert.doesNotMatch(dashboard, /0 16px 40px|0 24px 70px|0 18px 48px|0 8px 24px rgba\(0,0,0,0\.28\)/);
  assert.match(dashboard, /inset 0 1px 0 rgba\(255,255,255,0\.06\)/);
  assert.match(dashboard, /0 4px 12px rgba\(0,0,0,0\.18\)/);
});

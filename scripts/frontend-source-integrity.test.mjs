import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, "src");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(?:js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function resolveLocalImport(file, specifier) {
  if (!specifier.startsWith(".")) return null;

  const base = path.resolve(path.dirname(file), specifier);
  const candidates = [
    base,
    base + ".js",
    base + ".jsx",
    base + ".mjs",
    base + ".json",
    path.join(base, "index.js"),
    path.join(base, "index.jsx"),
    path.join(base, "index.mjs"),
  ];

  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

function importsFrom(source) {
  const found = [];
  const staticImport =
    /\b(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
  const dynamicImport = /\bimport\(\s*["']([^"']+)["']\s*\)/g;

  for (const match of source.matchAll(staticImport)) found.push(match[1]);
  for (const match of source.matchAll(dynamicImport)) found.push(match[1]);

  return [...new Set(found)];
}

test("every local JS/JSX import resolves to a real source file", () => {
  const failures = [];

  for (const file of walk(srcRoot)) {
    const source = fs.readFileSync(file, "utf8");
    for (const specifier of importsFrom(source)) {
      if (!specifier.startsWith(".")) continue;
      if (!resolveLocalImport(file, specifier)) {
        failures.push(
          path.relative(root, file) + ' -> missing local import "' + specifier + '"',
        );
      }
    }
  }

  assert.deepEqual(
    failures,
    [],
    "Broken local imports found:\n" + failures.join("\n"),
  );
});

test("startup and React runtime recovery boundaries are wired", () => {
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const main = fs.readFileSync(path.join(srcRoot, "main.jsx"), "utf8");
  const rootComponent = fs.readFileSync(path.join(srcRoot, "Root.jsx"), "utf8");
  const boundaryPath = path.join(srcRoot, "components", "error", "AppErrorBoundary.jsx");
  const boundary = fs.readFileSync(boundaryPath, "utf8");

  assert.match(index, /__PASSDEPLOYER_BOOT__/);
  assert.match(index, /unhandledrejection/);
  assert.match(index, /BOOT_TIMEOUT_MS/);
  assert.match(index, /app-boot-failed/);

  assert.match(main, /AppErrorBoundary/);
  assert.match(main, /createRoot\(rootElement\)\.render\(app\)/);
  assert.match(main, /showError/);

  assert.match(rootComponent, /useBootReady/);
  assert.match(rootComponent, /<BootReadyMarker \/>/);

  assert.match(boundary, /getDerivedStateFromError/);
  assert.match(boundary, /componentDidCatch/);
  assert.match(boundary, /unhandledrejection/);
  assert.match(boundary, /window\.history\.back/);
  assert.match(boundary, /window\.location\.assign\(["']\/["']\)/);
  assert.match(boundary, /Error message/);
});

test("application route modules referenced by App.jsx are backed by real files", () => {
  const source = fs.readFileSync(path.join(srcRoot, "App.jsx"), "utf8");
  const failures = [];

  for (const specifier of importsFrom(source)) {
    if (!specifier.startsWith("./")) continue;
    if (!resolveLocalImport(path.join(srcRoot, "App.jsx"), specifier)) {
      failures.push(specifier);
    }
  }

  assert.deepEqual(failures, []);
});

test("direct axios usage is limited to the audited public-auth/public-plans modules", () => {
  const allowed = new Set([
    "src/components/home/PlansPreview.jsx",
    "src/components/plans/plans.jsx",
    "src/components/signin_or_signup/signin_or_signup.jsx",
    "src/components/customHooks/apiRequest.jsx",
  ]);
  const failures = [];

  for (const file of walk(srcRoot)) {
    const relative = path.relative(root, file);
    const source = fs.readFileSync(file, "utf8");
    if (/\baxios(?:\.|\s*\()/.test(source) && !allowed.has(relative)) {
      failures.push(relative);
    }
  }

  assert.deepEqual(
    failures,
    [],
    "Unexpected direct axios usage found:\\n" + failures.join("\\n"),
  );
});

test("runtime error screen shows source context and can copy a diagnostic report", () => {
  const boundary = read("src/components/error/AppErrorBoundary.jsx");

  assert.match(boundary, /Copy error details/);
  assert.match(boundary, /copyErrorDetails/);
  assert.match(boundary, /navigator\.clipboard\?\.writeText/);
  assert.match(boundary, /Stack trace:/);
  assert.match(boundary, /Route:/);
  assert.match(boundary, /errorObject\.stack/);
  assert.match(boundary, /source=\{this\.state\.source\}/);
});


test("Docker builds fail fast without API configuration and pass public Vite settings at runtime", () => {
  const dockerfile = read("Dockerfile");
  const compose = read("docker-compose.yaml");
  const dockerignore = read(".dockerignore");
  const vite = read("vite.config.js");

  assert.ok(dockerfile.includes("ARG VITE_API_BASE"));
  assert.ok(dockerfile.includes('test -n "${VITE_API_BASE}"'));
  assert.ok(dockerfile.includes("ENV VITE_API_BASE=${VITE_API_BASE}"));

  const requiredComposeValue = "VITE_API_BASE: ${VITE_API_BASE:?Set VITE_API_BASE";
  assert.ok(compose.includes(requiredComposeValue), "Compose must pass VITE_API_BASE to build args.");
  assert.ok(compose.includes("environment:") && compose.includes(requiredComposeValue), "Compose must also expose API config to the Node server.");
  assert.ok(dockerignore.split("\n").includes(".env"));
  assert.ok(vite.includes('process.env.VITE_API_BASE || "api.echonode.website"'));
  assert.ok(vite.includes("process.env.VITE_API_ORIGIN ||"));
  assert.ok(vite.includes("target: devApiOrigin"));
});


test("V1 dashboard aligns the sidebar brand with the main header and moves page identity into the header", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const dashboardSidebar = read("src/components/dashboard/DashboardV1Sidebar.jsx");
  const overview = read("src/components/dashboard/DashboardOverview.jsx");
  const overviewV1 = read("src/components/dashboard/DashboardV1Overview.jsx");

  assert.match(dashboardSidebar, /height:\s*\{\s*xs:\s*62,\s*sm:\s*66\s*\}/);
  assert.match(dashboardSidebar, /minHeight:\s*\{\s*xs:\s*62,\s*sm:\s*66\s*\}/);
  assert.match(dashboard, /minHeight:\s*\{\s*xs:\s*62,\s*sm:\s*68\s*\}/);
  assert.match(dashboardSidebar, /PaaS Deployer/);
  assert.ok(dashboard.includes("getDashboardBackgroundAsset(theme.palette.mode, appearance.background)"));
  assert.ok(read("src/components/dashboard/dashboardAppearance.js").includes("export function getDashboardBackgroundAsset"));
  assert.match(dashboard, /blur\(var\(--dashboard-glass-blur, 18px\)\) saturate\(180%\)/);
  assert.match(dashboard, /blur\(var\(--dashboard-glass-blur, 18px\)\) saturate\(165%\)/);
  assert.match(dashboardSidebar, /component="footer"/);
  assert.doesNotMatch(dashboard, /dashboard-page-toolbar/);
  assert.match(dashboard, /function pageIcon\(pathname, search\)/);
  assert.match(dashboard, /const PageIcon = pageIcon\(location\.pathname, location\.search\)/);
  assert.match(dashboard, /<PageIcon sx=\{\{ fontSize:/);
  assert.doesNotMatch(dashboard, /headerSectionLabel|t\("Control plane"\)/);
  assert.match(dashboard, /fontSize: \{ xs: 18, sm: 21 \}/);
  assert.match(dashboard, /letterSpacing: "-0.035em"/);
  assert.doesNotMatch(overview, /Workspace health and recent activity/);
  assert.doesNotMatch(overview, /variant="h4"[^>]*>Overview/);
  const appearance = read("src/components/dashboard/dashboardAppearance.js");
  const personalization = read("src/components/dashboard/DashboardPersonalization.jsx");
  const profile = read("src/components/profile/profile.jsx");
  const accountMenu = read("src/components/layout/AccountMenu.jsx");
  const navbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const planCards = read("src/components/plans/plans.jsx");

  assert.ok(dashboard.includes("DASHBOARD_APPEARANCE_EVENT"));
  assert.ok(dashboard.includes("--dashboard-glass-blur"));
  const activeNavStyles = dashboardSidebar.slice(
    dashboardSidebar.indexOf("function sidebarNavItemSx"),
    dashboardSidebar.indexOf("function SidebarNavItem")
  );
  assert.ok(!dashboard.includes('import { Glass } from "@samasante/liquid-glass";'));
  assert.ok(!dashboard.includes("SIDEBAR_ACTIVE_GLASS_OPTICS"));
  assert.ok(!dashboard.includes("<Glass"));
  assert.ok(activeNavStyles.includes("function sidebarNavItemSx"));
  assert.ok(activeNavStyles.includes("height: overview ? 46 : 42"));
  assert.ok(activeNavStyles.includes("minHeight: overview ? 46 : 42"));
  assert.ok(activeNavStyles.includes("maxHeight: overview ? 46 : 42"));
  assert.ok(activeNavStyles.includes("py: 0"));
  assert.ok(activeNavStyles.includes('"&.Mui-selected::before"'));
  assert.ok(activeNavStyles.includes('"&.Mui-selected::after"'));
  assert.ok(activeNavStyles.includes('transition: "color 140ms ease, background-color 140ms ease, border-color 140ms ease"'));
  assert.ok(!activeNavStyles.includes("transform"));
  assert.ok(!activeNavStyles.includes("backdropFilter"));
  assert.ok(!activeNavStyles.includes("WebkitBackdropFilter"));
  assert.ok(!activeNavStyles.includes("filter:"));
  assert.ok(dashboardSidebar.includes('selected={activePath === "/dashboard/v1"}'));
  assert.ok(dashboardSidebar.includes("selected={selected}"));
  assert.ok(dashboardSidebar.includes('aria-current={selected ? "page" : undefined}'));
  assert.ok(dashboardSidebar.includes('backdropFilter: "none"'));
  assert.ok(dashboardSidebar.includes('"& > *": { position: "relative", zIndex: 1 }'));
  assert.ok(dashboard.includes("getDashboardBackgroundAsset(theme.palette.mode, appearance.background)"));
  assert.ok(dashboardSidebar.includes("zIndex: theme.zIndex.drawer"));
  assert.ok(dashboard.includes('zIndex: 0, isolation: "isolate"'));
  assert.ok(dashboard.includes("& .dashboard-interactive-card, & .dashboard-glass-card"));
  const genericGlassStyle = dashboard.slice(
    dashboard.indexOf('"& .dashboard-interactive-card, & .dashboard-glass-card": {'),
    dashboard.indexOf('"& .MuiDialog-paper": {'),
  );
  assert.doesNotMatch(genericGlassStyle, /"&:hover": \{/);
  assert.match(genericGlassStyle, /"& .dashboard-interactive-card:hover": \{/);
  assert.ok(dashboard.includes("blur(var(--dashboard-card-blur, 18px)) saturate(var(--dashboard-card-saturation, 155%))"));
  const genericCardRule = dashboard.slice(dashboard.indexOf('"& .MuiCard-root": {'), dashboard.indexOf('"& .MuiCardActionArea-root": {'));
  assert.doesNotMatch(genericCardRule, /backdropFilter|WebkitBackdropFilter/);
  assert.ok(dashboard.includes("MuiPopover:"));
  assert.ok(dashboard.includes("MuiDrawer:"));
  assert.ok(appearance.includes("localStorage.setItem(DASHBOARD_APPEARANCE_KEY"));
  assert.ok(personalization.includes("DASHBOARD_SURFACES.filter"));
  assert.ok(personalization.includes("DASHBOARD_GLASS_STYLES.map"));
  assert.ok(personalization.includes("saveDashboardAppearance"));
  assert.ok(personalization.includes("value={appearance.blur}"));
  assert.ok(personalization.includes("Math.round(config.opacity * 100)"));
  assert.ok(personalization.includes("value={config.radius}"));
  assert.ok(personalization.includes("DASHBOARD_BACKGROUNDS.map"));
  assert.ok(!profile.includes("DashboardAppearanceSettings"));
  assert.ok(profile.includes("profile-interface"));
  assert.ok(!fs.existsSync(path.join(root, "src/components/dashboard/DashboardAppearanceSettings.jsx")));
  const app = read("src/App.jsx");
  assert.ok(app.includes('import("./components/dashboard/DashboardPersonalization.jsx")'));
  assert.ok(app.includes('path="personalization" element={<DashboardPersonalization />}'));
  for (const surfaceId of ["navbar", "menu-bar", "nav-item", "card", "plan-card", "ready-app-card", "service-card", "service-toolbar", "new-service-card", "installed-app-card", "installed-app-toolbar"]) {
    assert.ok(appearance.includes(`id: "${surfaceId}"`), `Missing appearance surface: ${surfaceId}`);
  }
  assert.ok(dashboard.includes('data-dashboard-surface="navbar"'));
  assert.ok(dashboardSidebar.includes('data-dashboard-surface-host="menu-bar"'));
  assert.ok(dashboard.includes('data-dashboard-surface="nav-item"'));
  assert.ok(dashboard.includes("appearanceSurfaceVariables"));
  assert.ok(dashboard.includes("GlobalStyles"));
  const sidebarScrollRegion = dashboardSidebar.slice(
    dashboardSidebar.indexOf('<Box\n        component="nav"'),
    dashboardSidebar.indexOf('<Box\n        component="footer"')
  );
  assert.ok(sidebarScrollRegion.includes('marginInlineEnd: "10px"'));
  assert.ok(sidebarScrollRegion.includes('scrollbarWidth: "thin"'));
  assert.ok(sidebarScrollRegion.includes('"&::-webkit-scrollbar": { width: 5 }'));
  const contentScrollRegion = dashboard.slice(
    dashboard.indexOf('data-dashboard-v1-scroll="content"'),
    dashboard.indexOf('"& .MuiContainer-root"', dashboard.indexOf('data-dashboard-v1-scroll="content"'))
  );
  assert.ok(contentScrollRegion.includes('scrollbarWidth: "thin"'));
  assert.ok(contentScrollRegion.includes('"&::-webkit-scrollbar": {'));
  assert.ok(contentScrollRegion.includes("width: 8"));
  assert.ok(contentScrollRegion.includes('"&::-webkit-scrollbar-track": {'));
  assert.ok(contentScrollRegion.includes('"&::-webkit-scrollbar-thumb": {'));
  assert.ok(contentScrollRegion.includes('"&::-webkit-scrollbar-thumb:hover": {'));
  assert.ok(contentScrollRegion.includes('"&::-webkit-scrollbar-button": {'));
  assert.ok(contentScrollRegion.includes('backgroundClip: "padding-box"'));
  assert.ok(contentScrollRegion.includes('scrollbarColor: theme.palette.mode === "dark"'));
  assert.ok(dashboardSidebar.includes("import { prefetchDashboardRoute } from \"./dashboardRoutePrefetch.js\";"));
  assert.ok(dashboardSidebar.includes("onMouseEnter={onPrefetch}"));
  assert.ok(dashboardSidebar.includes("onFocus={onPrefetch}"));
  assert.ok(dashboardSidebar.includes("onTouchStart={onPrefetch}"));
  const routePrefetch = read("src/components/dashboard/dashboardRoutePrefetch.js");
  assert.ok(dashboardSidebar.includes("onPointerDown={onPrefetch}"));
  assert.ok(dashboardSidebar.includes("zIndex: theme.zIndex.drawer"));
  assert.ok(routePrefetch.includes('import("../tickets/CreateTicket.jsx")'));
  assert.ok(routePrefetch.includes('import("../tickets/TicketDetail.jsx")'));
  assert.ok(routePrefetch.includes('import("../ready_apps/ReadyAppDetail.jsx")'));
  assert.ok(routePrefetch.includes('import("../ready_apps/ReadyAppInstallation.jsx")'));
  assert.ok(overviewV1.includes("servicesLoading"));
  assert.ok(overviewV1.includes("statusLoading"));
  assert.ok(overviewV1.includes("ticketsLoading"));
  assert.ok(overviewV1.includes("billingLoading"));
  assert.doesNotMatch(overviewV1, /await Promise\.allSettled\(\s*\[/);
  assert.ok(dashboard.includes("<Suspense"));
  assert.ok(dashboard.includes("<Outlet />"));
  assert.ok(routePrefetch.includes("export function prefetchDashboardRoute(pathname)"));
  for (const routeChunk of ["DashboardV1Overview.jsx", "UsagePage.jsx", "ReadyAppInstallations.jsx", "Services.jsx", "DeploymentPlans.jsx", "ReadyApps.jsx", "DashboardPersonalization.jsx", "profile.jsx"]) {
    assert.ok(routePrefetch.includes(routeChunk), `Missing route prefetch target: ${routeChunk}`);
  }
  assert.ok(accountMenu.includes("blur(var(--dashboard-glass-blur, 18px)) saturate(170%)"));
  assert.ok(navbar.includes('homePath="/"'));
  assert.ok(navbar.includes("new ResizeObserver"));
  assert.ok(navbar.includes('balance={serviceDetail && !showInlineCredit ? balance : undefined}'));
  assert.ok(!navbar.includes('<Tooltip title={t("Home")}>'));
  assert.ok(accountMenu.includes("homePath = null"));
  assert.ok(accountMenu.includes("<HomeOutlinedIcon"));
  assert.ok(accountMenu.includes("{homePath ? ("));
  assert.ok(planCards.includes('data-dashboard-surface="plan-card"'));
  assert.ok(read("src/components/service/services/ServiceItem.jsx").includes('data-dashboard-surface="service-card"'));
  assert.ok(read("src/components/service/services/ServicesToolbar.jsx").includes('data-dashboard-surface="service-toolbar"'));
  assert.ok(read("src/components/ready_apps/ReadyApps.jsx").includes('data-dashboard-surface="ready-app-card"'));
  assert.ok(read("src/components/ready_apps/ReadyAppInstallations.jsx").includes('data-dashboard-surface="installed-app-card"'));
  assert.ok(read("src/components/ready_apps/ReadyAppInstallations.jsx").includes('data-dashboard-surface="installed-app-toolbar"'));
  assert.ok(read("src/components/dashboard/DeploymentPlans.jsx").includes('data-dashboard-surface="new-service-card"'));
  assert.ok(overviewV1.includes('className="dashboard-glass-card"'));
  for (const background of ["aurora", "orbit", "mesh", "contour"]) {
    for (const mode of ["dark", "light"]) {
      assert.ok(fs.existsSync(path.join(root, `public/dashboard-${background}-${mode}.svg`)));
    }
  }
});


test("AccountMenu does not pass a Fragment directly to MUI Menu", () => {
  const source = read("src/components/layout/AccountMenu.jsx");
  const menuStart = source.indexOf("<Menu");
  const menuEnd = source.indexOf("</Menu>", menuStart);
  assert.ok(menuStart >= 0 && menuEnd > menuStart, "AccountMenu Menu should exist");
  const menu = source.slice(menuStart, menuEnd);
  assert.match(menu, /\{preferences\s*\?\s*\[/);
  assert.match(menu, /key="preferences-top"/);
  assert.match(menu, /key="preferences-content"/);
  assert.match(menu, /key="preferences-bottom"/);
  assert.doesNotMatch(menu, /\{preferences\s*\?\s*\(\s*<>/);
});

test("ticket notification socket starts after StrictMode's development cleanup probe", () => {
  const source = read("src/components/tickets/TicketNotifyContext.jsx");
  assert.match(source, /timer = setTimeout\(connect, 0\);/);
  assert.match(source, /if \(closed\) return;[\s\S]{0,260}const uid = token \? decodeJwtUserId\(token\) : null;/);
});


test("dashboard Liquid Glass surfaces isolate their lighting and avoid stacked outer halos", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const sidebar = read("src/components/dashboard/DashboardV1Sidebar.jsx");
  const overview = read("src/components/dashboard/DashboardV1Overview.jsx");
  const accountMenu = read("src/components/layout/AccountMenu.jsx");
  const serviceItem = read("src/components/service/services/ServiceItem.jsx");
  const servicesToolbar = read("src/components/service/services/ServicesToolbar.jsx");
  const readyApps = read("src/components/ready_apps/ReadyApps.jsx");
  const installedApps = read("src/components/ready_apps/ReadyAppInstallations.jsx");
  const profile = read("src/components/profile/profile.jsx");
  const personalization = read("src/components/dashboard/DashboardPersonalization.jsx");
  const surfaces = dashboard.slice(
    dashboard.indexOf("const DASHBOARD_SURFACE_GLOBAL_STYLES = {"),
    dashboard.indexOf("function pageTitle(")
  );

  assert.match(surfaces, /data-dashboard-surface\]:not\(\[data-dashboard-surface="nav-item"\]\)[\s\S]*?isolation: "isolate !important"[\s\S]*?overflow: "hidden !important"/);
  assert.match(surfaces, /data-dashboard-surface-host="menu-bar"[\s\S]*?isolation: "isolate !important"[\s\S]*?overflow: "hidden !important"/);
  assert.match(surfaces, /::before'[\s\S]*?position: "absolute !important"[\s\S]*?zIndex: "0 !important"/);
  assert.match(surfaces, /MuiPaper-root \.MuiPaper-outlined[\s\S]*?backdropFilter: "none !important"[\s\S]*?boxShadow: "inset 0 1px 0/);
  assert.match(dashboard, /frosted:[\s\S]*?inset 0 1px 0/);
  assert.match(dashboard, /floating:[\s\S]*?inset 0 1px 0/);
  assert.match(dashboard, /"edge-lit":[\s\S]*?inset 0 0 0 1px/);
  assert.doesNotMatch(dashboard, /0 15px 34px|0 16px 42px/);
  assert.match(sidebar, /6px 0 18px/);
  assert.match(overview, /0 6px 18px rgba\(17, 44, 82, 0\.12\)/);
  assert.match(accountMenu, /isolation: "isolate"/);
  assert.match(accountMenu, /0 7px 18px rgba\(0,0,0,0\.2\)/);
  assert.match(serviceItem, /data-dashboard-surface="service-card"/);
  assert.match(servicesToolbar, /data-dashboard-surface="service-toolbar"/);
  assert.match(readyApps, /0 7px 18px/);
  assert.match(installedApps, /0 7px 18px/);
  assert.match(profile, /backgroundClip: "padding-box",[\s\S]*?position: "relative",[\s\S]*?isolation: "isolate"/);
  assert.match(personalization, /inset 0 1px 0/);
});


test("remaining frosted page surfaces keep their lighting isolated and local", () => {
  const legacySidebar = read("src/components/dashboard/DashboardSidebar.jsx");
  const navbar = read("src/components/layout/Navbar.jsx");
  const home = read("src/components/home/home.jsx");
  const plansPreview = read("src/components/home/PlansPreview.jsx");
  const docsWorkspace = read("src/components/docs/DocumentationWorkspace.jsx");
  const volumes = read("src/components/volumes/Volumes.jsx");
  const networks = read("src/components/networks/Networks.jsx");
  const ticketList = read("src/components/tickets/TicketList.jsx");
  const ticketDetail = read("src/components/tickets/TicketDetail.jsx");
  const createTicket = read("src/components/tickets/CreateTicket.jsx");
  const composer = read("src/components/tickets/ChatComposer.jsx");

  assert.match(legacySidebar, /position: "relative",[\s\S]*?isolation: "isolate",[\s\S]*?overflow: "hidden"/);
  assert.match(navbar, /position: "relative",[\s\S]*?isolation: "isolate"/);
  assert.doesNotMatch(navbar, /24px 0 48px/);
  assert.match(home, /isolation: "isolate"/);
  assert.doesNotMatch(home, /0 20px 50px|0 28px 64px|0 16px 48px/);
  assert.match(plansPreview, /isolation: "isolate"/);
  assert.doesNotMatch(plansPreview, /0 18px 42px|0 24px 60px/);
  assert.match(docsWorkspace, /isolation: "isolate"/);
  assert.match(volumes, /boxShadow: "none"/);
  assert.match(networks, /boxShadow: "none"/);
  assert.match(ticketList, /isolation: "isolate"/);
  assert.match(ticketDetail, /isolation: "isolate"/);
  assert.match(ticketDetail, /0 4px 12px rgba\(15,23,42,0\.045\)/);
  assert.match(createTicket, /isolation: "isolate"/);
  assert.match(createTicket, /0 4px 12px rgba\(15,23,42,0\.045\)/);
  assert.match(composer, /isolation: "isolate"/);
  assert.match(composer, /0 3px 10px/);
});


test("docs, floating navigation and sign-in glass panels keep their light inside their own surface", () => {
  const docs = read("src/components/docs/DocsHome.jsx");
  const floatingNav = read("src/components/layout/FloatingNav.jsx");
  const signIn = read("src/components/signin_or_signup/signin_or_signup.jsx");

  assert.match(docs, /position: "sticky",[\s\S]*?isolation: "isolate",[\s\S]*?overflow: "hidden"/);
  assert.match(floatingNav, /position: "relative",[\s\S]*?isolation: "isolate"/);
  assert.doesNotMatch(floatingNav, /0 8px 28px rgba\(0,0,0,0\.5\)|0 8px 28px rgba\(37,99,235,0\.35\)/);
  assert.match(signIn, /position: "relative",[\s\S]*?isolation: "isolate",[\s\S]*?overflow: "hidden"/);
  assert.doesNotMatch(signIn, /0 18px 50px rgba\(2,6,23,0\.22\)/);
});

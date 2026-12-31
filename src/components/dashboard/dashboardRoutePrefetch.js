const routeLoaders = {
  "/dashboard/v1": () => import("./DashboardV1Overview.jsx"),
  "/dashboard/v1/usage": () => import("./UsagePage.jsx"),
  "/dashboard/v1/ready-apps/installations": () => import("../ready_apps/ReadyAppInstallations.jsx"),
  "/dashboard/v1/services": () => import("../service/Services.jsx"),
  "/dashboard/v1/agents": () => import("../agents/Agents.jsx"),
  "/dashboard/v1/networks": () => import("../networks/Networks.jsx"),
  "/dashboard/v1/volumes": () => import("../volumes/Volumes.jsx"),
  "/dashboard/v1/plans": () => Promise.all([
    import("./DeploymentStudio.jsx"),
    import("./DeploymentPlans.jsx"),
  ]),
  "/dashboard/v1/plans/catalog": () => Promise.all([
    import("./DeploymentStudio.jsx"),
    import("../ready_apps/ReadyApps.jsx"),
  ]),
  "/dashboard/v1/personalization": () => import("./DashboardPersonalization.jsx"),
  "/dashboard/v1/profile": () => import("../profile/profile.jsx"),
  "/dashboard/v1/tickets": () => import("../tickets/TicketList.jsx"),
};

const prefetchPromises = new Map();

function resolveRouteLoader(pathname) {
  if (routeLoaders[pathname]) return routeLoaders[pathname];
  if (pathname.startsWith("/dashboard/v1/plans/catalog/")) return routeLoaders["/dashboard/v1/plans/catalog"];
  if (pathname.startsWith("/dashboard/v1/plans/")) return routeLoaders["/dashboard/v1/plans"];
  if (pathname.startsWith("/dashboard/v1/tickets/")) return routeLoaders["/dashboard/v1/tickets"];
  if (pathname.startsWith("/dashboard/v1/services/")) return () => import("../service_detail/ServiceDetail.jsx");
  if (pathname.startsWith("/dashboard/v1/agents/")) return () => import("../agents/AgentDetail.jsx");
  return null;
}

/**
 * Start loading a route's lazy module when the user shows navigation intent.
 * The browser/Vite module cache then serves the same module to React.lazy
 * after navigation, avoiding a cold import on click.
 */
export function prefetchDashboardRoute(pathname) {
  const loader = resolveRouteLoader(String(pathname || ""));
  if (!loader) return Promise.resolve();

  const key = String(pathname);
  const existing = prefetchPromises.get(key);
  if (existing) return existing;

  const pending = Promise.resolve()
    .then(loader)
    .catch(() => {
      // Let the real route import retry and surface its own error if needed.
      prefetchPromises.delete(key);
    });

  prefetchPromises.set(key, pending);
  return pending;
}

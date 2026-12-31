import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  Routes,
  Route,
  Outlet,
  Navigate,
  useLocation,
  useNavigationType,
  useParams,
} from "react-router-dom";
import {
  Box,
  CssBaseline,
  ThemeProvider,
  alpha,
  createTheme,
} from "@mui/material";

import SEO from "./components/seo/SEO.jsx";
import ConnectionReconnectDialog from "./components/layout/ConnectionReconnectDialog.jsx";

import Navbar from "./components/layout/Navbar.jsx";
import Home from "./components/home/home.jsx";
const Services = lazy(() => import("./components/service/Services.jsx"));
const Agents = lazy(() => import("./components/agents/Agents.jsx"));
const AgentDetail = lazy(() => import("./components/agents/AgentDetail.jsx"));
const Dashboard = lazy(() => import("./components/dashboard/Dashboard.jsx"));
const DashboardV1 = lazy(() => import("./components/dashboard/DashboardV1.jsx"));
const DashboardV1Overview = lazy(() => import("./components/dashboard/DashboardV1Overview.jsx"));
const DashboardPersonalization = lazy(() => import("./components/dashboard/DashboardPersonalization.jsx"));
const DeploymentStudio = lazy(() => import("./components/dashboard/DeploymentStudio.jsx"));
const DeploymentPlans = lazy(() => import("./components/dashboard/DeploymentPlans.jsx"));
const DashboardOverview = lazy(() => import("./components/dashboard/DashboardOverview.jsx"));
const UsagePage = lazy(() => import("./components/dashboard/UsagePage.jsx"));
const ReadyApps = lazy(() => import("./components/ready_apps/ReadyApps.jsx"));
const ReadyAppInstallations = lazy(() => import("./components/ready_apps/ReadyAppInstallations.jsx"));
const ReadyAppDetail = lazy(() => import("./components/ready_apps/ReadyAppDetail.jsx"));
const ReadyAppInstallation = lazy(() => import("./components/ready_apps/ReadyAppInstallation.jsx"));
import SigninOrSignup from "./components/signin_or_signup/signin_or_signup.jsx";
import Plans from "./components/plans/plans.jsx";
import Footer from "./components/layout/Footer.jsx";
import AboutUs from "./components/aboutUs/aboutUs.jsx";
const ServiceDetail = lazy(() => import("./components/service_detail/ServiceDetail.jsx"));
const Profile = lazy(() => import("./components/profile/profile.jsx"));
const Volumes = lazy(() => import("./components/volumes/Volumes.jsx"));
const Networks = lazy(() => import("./components/networks/Networks.jsx"));
import FloatingNav from "./components/layout/FloatingNav";
import { getSessionBoundAccessToken } from "./components/customHooks/authSession.js";
import SessionActivityHeartbeat from "./components/security/SessionActivityHeartbeat.jsx";
import SessionReauthenticationDialog from "./components/security/SessionReauthenticationDialog.jsx";
import NotFound from "./components/not_found/NotFound.jsx";
const DocsHome = lazy(() => import("./components/docs/DocsHome.jsx"));

const TicketList = lazy(() => import("./components/tickets/TicketList.jsx"));
const CreateTicket = lazy(() => import("./components/tickets/CreateTicket.jsx"));
const TicketDetail = lazy(() => import("./components/tickets/TicketDetail.jsx"));
const StaffConsole = lazy(() => import("./components/staff/StaffConsole.jsx"));
const EmailManagement = lazy(() => import("./components/emails/EmailManagement.jsx"));
const AdminDashboard = lazy(() => import("./components/admin/AdminDashboard.jsx"));

import { TicketNotifyProvider } from "./components/tickets/TicketNotifyContext.jsx";
const MessengerApp = lazy(() => import("./components/messenger/MessengerApp.jsx"));

import { HelmetProvider } from "react-helmet-async";
import { useLocale } from "./i18n/LocaleProvider.jsx";

const THEME_STORAGE_KEY = "paas-theme-mode";

const allowedThemeModes = new Set([
  "light",
  "dark",
  "system",
]);

const normalizeThemeMode = (value) =>
  allowedThemeModes.has(value) ? value : null;

const getInitialThemeMode = () => {
  if (typeof window === "undefined") return "system";

  try {
    return normalizeThemeMode(
      window.localStorage.getItem(THEME_STORAGE_KEY)
    ) || "system";
  } catch {
    return "system";
  }
};

const getInitialSystemTheme = () => {
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
  ) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  return "light";
};

function LegacyServiceRedirect() {
  const { id } = useParams();
  return <Navigate to={`/dashboard/services/${id}`} replace />;
}

function TicketDetailRedirect() {
  const { id } = useParams();
  return <Navigate to={`/dashboard/tickets/${id}`} replace />;
}

function DashboardV1ReadyAppRedirect() {
  const { id } = useParams();
  const location = useLocation();
  const target = "/dashboard/v1/plans/catalog" + (id ? "/" + id : "");
  return (
    <Navigate
      to={target + location.search + location.hash}
      replace
      state={location.state}
    />
  );
}

function DashboardV1Mode({ children }) {
  useEffect(() => {
    try {
      window.localStorage.setItem("paas-dashboard-version", "v1");
    } catch {
      // Keep the V1 route usable when local storage is unavailable.
    }
  }, []);
  return children;
}


function RouteScrollManager() {
  const location = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    // Messenger uses a full-screen fixed shell and temporarily locks the page
    // body. Always release that lock when navigation lands on a normal route,
    // including browser Back/Forward navigation.
    if (!location.pathname.startsWith("/messenger")) {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }

    // Preserve browser history restoration for Back/Forward, but never carry a
    // previous page's scroll position into a new route pushed by the app.
    if (navigationType === "POP" || location.hash) return;
    window.requestAnimationFrame(() => {
      const dashboardScroller = document.querySelector('[data-dashboard-v1-scroll="content"]');
      const serviceDetailScroller = document.querySelector('[data-service-detail-scroll="true"]');
      dashboardScroller?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      serviceDetailScroller?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    });
  }, [location.pathname, location.hash, navigationType]);

  return null;
}

const Layout = ({
  themeMode,
  onThemeModeChange,
}) => {
  const location = useLocation();
  const isDashboardSpace =
    location.pathname === "/dashboard" ||
    location.pathname.startsWith("/dashboard/") ||
    location.pathname.startsWith("/service/") ||
    location.pathname.startsWith("/services/");
  const isAuthPage = location.pathname === "/signin_or_signup";
  const isAdminSpace =
    location.pathname === "/admin" ||
    location.pathname.startsWith("/admin/");
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    try {
      setLoggedIn(
        Boolean(
          getSessionBoundAccessToken(window.localStorage)
        )
      );
    } catch {
      setLoggedIn(false);
    }
  }, []);

  const isV1Path = location.pathname === "/dashboard/v1" ||
    location.pathname.startsWith("/dashboard/v1/");
  const isV1ServiceDetailPath = /^\/dashboard\/v1\/services\/[^/]+(?:\/|$)/.test(location.pathname);
  const isDashboardPath = location.pathname === "/dashboard" ||
    location.pathname.startsWith("/dashboard/");
  let dashboardVersion = "";
  try {
    dashboardVersion = window.localStorage.getItem("paas-dashboard-version") || "";
  } catch {
    dashboardVersion = "";
  }
  if (dashboardVersion === "v1" && isDashboardPath && !isV1Path) {
    let suffix = location.pathname.slice("/dashboard".length);
    if (suffix.startsWith("/service/")) {
      suffix = "/services/" + suffix.slice("/service/".length);
    }
    return (
      <Navigate
        to={"/dashboard/v1" + suffix + location.search + location.hash}
        replace
        state={location.state}
      />
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: isV1Path ? "100dvh" : "auto",
        minHeight: isV1Path ? "100dvh" : "100vh",
        minWidth: 0,
        overflowX: "hidden",
        overflowY: isV1Path ? "hidden" : "visible",
        bgcolor: "background.default",
        color: "text.primary",
      }}
    >
      {!isDashboardSpace && !isAdminSpace && (
        <Navbar
          themeMode={themeMode}
          onThemeModeChange={onThemeModeChange}
          isAuthPage={isAuthPage}
        />
      )}

      <Box
        component="main"
        data-service-detail-scroll={isV1ServiceDetailPath ? "true" : undefined}
        sx={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          width: "100%",
          overflowY: isV1ServiceDetailPath ? "auto" : "visible",
          overflowX: "hidden",
          overscrollBehaviorY: isV1ServiceDetailPath ? "contain" : "auto",
          WebkitOverflowScrolling: "touch",
        }}
      >
        <Outlet />
      </Box>

      {!isDashboardSpace && !isAdminSpace && !isAuthPage && <Footer />}

      {!isDashboardSpace && !isAdminSpace && !isAuthPage && (
        <FloatingNav
          loggedIn={loggedIn}
        />
      )}
    </Box>
  );
};

export function App({ prerender = false }) {
  const { language, isRTL } = useLocale();
  const [themeMode, setThemeMode] = useState(getInitialThemeMode);
  const [systemTheme, setSystemTheme] = useState(getInitialSystemTheme);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia
    ) {
      const mediaQuery = window.matchMedia(
        "(prefers-color-scheme: dark)"
      );

      const updateSystemTheme = () => {
        setSystemTheme(
          mediaQuery.matches
            ? "dark"
            : "light"
        );
      };

      updateSystemTheme();

      if (
        typeof mediaQuery.addEventListener ===
        "function"
      ) {
        mediaQuery.addEventListener(
          "change",
          updateSystemTheme
        );

        return () => {
          mediaQuery.removeEventListener(
            "change",
            updateSystemTheme
          );
        };
      }

      mediaQuery.addListener(updateSystemTheme);

      return () => {
        mediaQuery.removeListener(
          updateSystemTheme
        );
      };
    }

    return undefined;
  }, []);

  const handleThemeModeChange = (nextMode) => {
    const normalized = normalizeThemeMode(nextMode);
    if (!normalized || normalized === themeMode) return;

    setThemeMode(normalized);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore localStorage errors.
    }
  };

  const resolvedMode =
    themeMode === "system"
      ? systemTheme
      : themeMode;

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    document.documentElement.dataset.theme =
      resolvedMode;

    document.documentElement.style.colorScheme =
      resolvedMode;
  }, [resolvedMode]);



  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = language;
    document.documentElement.dir = isRTL ? "rtl" : "ltr";
    if (document.body) document.body.dir = isRTL ? "rtl" : "ltr";
  }, [language, isRTL]);

  const appTheme = useMemo(
    () =>
      createTheme({
        direction: isRTL ? "rtl" : "ltr",
        palette: {
          mode: resolvedMode,

          primary: {
            main:
              resolvedMode === "dark"
                ? "#8ab4ff"
                : "#2f66ff",
          },

          secondary: {
            main:
              resolvedMode === "dark"
                ? "#b08cff"
                : "#6d5efc",
          },

          background: {
            default:
              resolvedMode === "dark"
                ? "#0b1020"
                : "#f7f9fc",

            paper:
              resolvedMode === "dark"
                ? "#111827"
                : "#ffffff",
          },

          divider: alpha(
            resolvedMode === "dark"
              ? "#ffffff"
              : "#0f172a",
            0.08
          ),
        },

        shape: {
          borderRadius: 16,
        },

        typography: {
          fontFamily: isRTL
            ? '"Vazirmatn", "Noto Sans Arabic", Tahoma, system-ui, sans-serif'
            : '"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',

          button: {
            textTransform: "none",
            fontWeight: 600,
          },
        },

        components: {
          MuiCssBaseline: {
            styleOverrides: {
              body: {
                transition:
                  "background-color 180ms ease, color 180ms ease",
              },
            },
          },

          MuiButton: {
            styleOverrides: {
              root: {
                borderRadius: 14,
              },
            },
          },

          MuiPaper: {
            styleOverrides: {
              root: {
                backgroundImage: "none",
              },
            },
          },
        },
      }),
    [resolvedMode, language, isRTL]
  );

  return (
    <HelmetProvider>
      <ThemeProvider theme={appTheme}>
        <CssBaseline enableColorScheme />

        <ConnectionReconnectDialog />
        <SessionActivityHeartbeat />
        <SessionReauthenticationDialog />

        <TicketNotifyProvider>
          <RouteScrollManager />
          <SEO prerender={prerender} />

          <Suspense
            fallback={
              <Box
                sx={{
                  minHeight: "40vh",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "text.secondary",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                Loading…
              </Box>
            }
          >
            <Routes>
              {/* Public SEO pages */}

            <Route
              path="/"
              element={
                <Layout
                  themeMode={themeMode}
                  onThemeModeChange={
                    handleThemeModeChange
                  }
                />
              }
            >
              <Route
                index
                element={<Home />}
              />

              <Route path="dashboard/v1/services/:id/:section" element={<DashboardV1Mode><ServiceDetail themeMode={themeMode} onThemeModeChange={handleThemeModeChange} /></DashboardV1Mode>} />
              <Route path="dashboard/v1/services/:id" element={<DashboardV1Mode><ServiceDetail themeMode={themeMode} onThemeModeChange={handleThemeModeChange} /></DashboardV1Mode>} />

              <Route path="dashboard/v1" element={<DashboardV1 themeMode={themeMode} onThemeModeChange={handleThemeModeChange} />}>
                <Route index element={<DashboardV1Overview />} />
                <Route path="usage" element={<UsagePage />} />
                <Route path="ready-apps" element={<Navigate to="/dashboard/v1/plans/catalog" replace />} />
                <Route path="ready-apps/installations" element={<ReadyAppInstallations />} />
                <Route path="ready-apps/installations/:id" element={<ReadyAppInstallation />} />
                <Route path="ready-apps/:id" element={<DashboardV1ReadyAppRedirect />} />
                <Route path="services" element={<Services />} />
                <Route path="agents" element={<Agents />} />
                <Route path="agents/:id" element={<AgentDetail />} />
                <Route path="networks" element={<Networks />} />
                <Route path="volumes" element={<Volumes />} />
                <Route path="plans" element={<DeploymentStudio />}>
                  <Route index element={<DeploymentPlans />} />
                  <Route path="catalog" element={<ReadyApps />} />
                  <Route path="catalog/:id" element={<ReadyAppDetail />} />
                </Route>
                <Route path="tickets" element={<TicketList />} />
                <Route path="tickets/new" element={<CreateTicket />} />
                <Route path="tickets/:id" element={<TicketDetail />} />
                <Route path="personalization" element={<DashboardPersonalization />} />
                <Route path="profile" element={<Profile embedded />} />
              </Route>

              <Route path="dashboard" element={<Dashboard themeMode={themeMode} onThemeModeChange={handleThemeModeChange} />}>
                <Route index element={<DashboardOverview />} />
                <Route path="usage" element={<UsagePage />} />
                <Route path="ready-apps" element={<ReadyApps />} />
                <Route path="ready-apps/installations" element={<ReadyAppInstallations />} />
                <Route path="ready-apps/installations/:id" element={<ReadyAppInstallation />} />
                <Route path="ready-apps/:id" element={<ReadyAppDetail />} />
                <Route path="services" element={<Services />} />
                <Route path="agents" element={<Agents />} />
                <Route path="agents/:id" element={<AgentDetail />} />
                <Route path="networks" element={<Networks />} />
                <Route path="volumes" element={<Volumes />} />
                <Route path="plans" element={<Plans />} />
                <Route path="tickets" element={<TicketList />} />
                <Route path="tickets/new" element={<CreateTicket />} />
                <Route path="tickets/:id" element={<TicketDetail />} />
                <Route path="profile" element={<Profile embedded />} />
              </Route>

              {/* Service detail keeps its own chrome (outside the list shell) */}
              <Route path="dashboard/service/:id" element={<LegacyServiceRedirect />} />
              <Route
                path="dashboard/services/:id/:section"
                element={<ServiceDetail themeMode={themeMode} onThemeModeChange={handleThemeModeChange} />}
              />
              <Route
                path="dashboard/services/:id"
                element={<ServiceDetail themeMode={themeMode} onThemeModeChange={handleThemeModeChange} />}
              />

              <Route
                path="services"
                element={<Navigate to="/dashboard/services" replace />}
              />
              <Route path="services/:id" element={<LegacyServiceRedirect />} />
              <Route path="service/:id" element={<LegacyServiceRedirect />} />
              <Route path="service_detail/:id" element={<LegacyServiceRedirect />} />
              <Route path="volumes" element={<Navigate to="/dashboard/volumes" replace />} />
              <Route path="networks" element={<Navigate to="/dashboard/networks" replace />} />
              <Route path="plans" element={<Plans />} />
              <Route path="tickets" element={<Navigate to="/dashboard/tickets" replace />} />
              <Route path="tickets/new" element={<Navigate to="/dashboard/tickets/new" replace />} />
              <Route path="tickets/:id" element={<TicketDetailRedirect />} />
              <Route path="profile" element={<Navigate to="/dashboard/profile" replace />} />

              <Route path="signin_or_signup" element={<SigninOrSignup />} />
              <Route path="aboutUs" element={<AboutUs />} />

              <Route path="staff" element={<StaffConsole />} />
              <Route path="staff/tickets" element={<StaffConsole />} />
              <Route path="admin/emails" element={<EmailManagement />} />
            </Route>

            {/* Documentation workspace — intentionally outside the public site layout */}
            <Route
              path="/docs"
              element={
                <DocsHome
                  themeMode={themeMode}
                  onThemeModeChange={handleThemeModeChange}
                />
              }
            />
            <Route
              path="/docs/*"
              element={
                <DocsHome
                  themeMode={themeMode}
                  onThemeModeChange={handleThemeModeChange}
                />
              }
            />

            {/* Messenger */}

            <Route
              path="/messenger"
              element={
                <MessengerApp
                  themeMode={themeMode}
                  onThemeModeChange={
                    handleThemeModeChange
                  }
                />
              }
            />

            <Route
              path="/messenger/*"
              element={
                <MessengerApp
                  themeMode={themeMode}
                  onThemeModeChange={handleThemeModeChange}
                />
              }
            />

            {/* Admin */}

            <Route
              path="/admin"
              element={<AdminDashboard themeMode={themeMode} onThemeModeChange={handleThemeModeChange} />}
            />

            <Route
              path="/admin/*"
              element={<AdminDashboard themeMode={themeMode} onThemeModeChange={handleThemeModeChange} />}
            />

            <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </TicketNotifyProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
}

export default App;
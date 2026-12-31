import React, { useState } from "react";
import { Box } from "@mui/material";
import { Outlet, Navigate, useLocation } from "react-router-dom";
import DashboardNavbar from "./DashboardNavbar.jsx";
import DashboardSidebar, { SIDEBAR_WIDTH } from "./DashboardSidebar.jsx";

/**
 * Dashboard shell: shared navbar + sidebar. Child routes render in the content area.
 * Service detail is intentionally outside this layout (has its own chrome).
 */
export default function Dashboard({ themeMode, onThemeModeChange }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  // Keep the original dashboard available, but route its internal links back
  // into V1 while the user is working in the V1 workspace.
  let dashboardVersion = "";
  try {
    dashboardVersion = window.localStorage.getItem("paas-dashboard-version") || "";
  } catch {
    dashboardVersion = "";
  }
  if (dashboardVersion === "v1" && !location.pathname.startsWith("/dashboard/v1")) {
    const suffix = location.pathname.slice("/dashboard".length);
    return (
      <Navigate
        to={"/dashboard/v1" + suffix + location.search + location.hash}
        replace
        state={location.state}
      />
    );
  }

  // Legacy: /dashboard?tab=services|networks|volumes → path routes
  const tab = new URLSearchParams(location.search).get("tab");
  if (location.pathname === "/dashboard" && tab) {
    const allowed = new Set(["services", "networks", "volumes"]);
    if (allowed.has(tab)) {
      return <Navigate to={`/dashboard/${tab}`} replace />;
    }
  }
  return (
    <Box
      sx={{
        minHeight: "100vh",
        width: "100%",
        bgcolor: "background.default",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <DashboardNavbar
        onMenuClick={() => setMobileOpen(true)}
        themeMode={themeMode}
        onThemeModeChange={onThemeModeChange}
      />

      <Box
        sx={{
          flex: 1,
          display: "flex",
          minHeight: 0,
          width: "100%",
        }}
      >
        <DashboardSidebar
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
        />

        <Box
          component="main"
          sx={{
            flex: 1,
            minWidth: 0,
            overflowX: { xs: "clip", md: "visible" },
            "& .MuiPaper-root": { minWidth: 0 },
            "& .MuiTableContainer-root": { maxWidth: "100%", overflowX: "auto" },
            width: { xs: "100%", md: `calc(100% - ${SIDEBAR_WIDTH}px)` },
            maxWidth: { md: `calc(100% - ${SIDEBAR_WIDTH}px)` },
          }}
        >
          <Box
            sx={{
              width: "100%",
              minWidth: 0,
              boxSizing: "border-box",
              maxWidth: 1480,
              mx: "auto",
              px: { xs: 0, sm: 1.5, md: 2.5 },
              py: { xs: 0, sm: 1.5, md: 2.5 },
            }}
          >
            <Box
              sx={{
                width: "100%",
                minHeight: {
                  xs: "calc(100dvh - 56px)",
                  sm: "calc(100vh - 72px)",
                },
                border: { xs: "none", sm: "1px solid" },
                borderColor: "divider",
                borderRadius: { xs: 0, sm: 3 },
                overflow: "hidden",
                bgcolor: "background.paper",
                boxShadow: {
                  xs: "none",
                  sm: "0 8px 30px rgba(15, 23, 42, 0.05)",
                },
              }}
            >
              <Outlet />
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

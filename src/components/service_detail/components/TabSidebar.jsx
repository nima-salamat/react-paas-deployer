import React from "react";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";
import { Paper, Box, Tabs, Tab } from "@mui/material";
import SpaceDashboardRoundedIcon from "@mui/icons-material/SpaceDashboardRounded";
import RocketLaunchRoundedIcon from "@mui/icons-material/RocketLaunchRounded";
import SubjectIcon from "@mui/icons-material/Subject";
import SettingsIcon from "@mui/icons-material/Settings";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";

const ALL_TABS = [
  { value: "overview", label: "Overview", icon: <SpaceDashboardRoundedIcon fontSize="small" /> },
  { value: "create", label: "Create deploy", icon: <RocketLaunchRoundedIcon fontSize="small" /> },
  { value: "logs", label: "Logs", icon: <SubjectIcon fontSize="small" /> },
  { value: "settings", label: "Settings", icon: <SettingsIcon fontSize="small" /> },
  { value: "sharing", label: "Sharing", icon: <ShareOutlinedIcon fontSize="small" /> },
  { value: "shell", label: "Shell", icon: <TerminalRoundedIcon fontSize="small" /> },
];

export default function TabSidebar({
  activeTab,
  setActiveTab,
  allowedTabs = null,
}) {
  const { t } = useLocale();
  const tabs = allowedTabs
    ? ALL_TABS.filter((tab) => allowedTabs.includes(tab.value))
    : ALL_TABS;

  return (
    <TranslatedTextTree>
      <Paper
        elevation={0}
        data-service-detail-sticky="true"
        data-service-detail-glass-exempt="true"
        sx={{
          position: "sticky",
          // The fixed Service Detail navbar ends at ~76px on desktop.
          // Keep section navigation below it while the page scrolls.
          top: 92,
          width: "100%",
          borderRadius: 2.25,
          border: "1px solid",
          borderColor: "divider",
          maxHeight: "none",
          overflow: "hidden",
          zIndex: 5,
          backgroundImage: (theme) =>
            theme.palette.mode === "dark"
              ? "linear-gradient(180deg, #0f172a, #1e293b)"
              : "linear-gradient(180deg, #ffffff, #f8fafc)",
        }}
      >
        <Box sx={{ px: { xs: 0.5, sm: 0.75 }, py: 0.4 }}>
          <Tabs
            orientation="horizontal"
            value={activeTab}
            onChange={(event, value) => setActiveTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            sx={{
              minHeight: 40,
              "& .MuiTabs-scroller": { overflowX: "auto !important" },
              "& .MuiTabs-indicator": {
                height: 2.5,
                borderRadius: "3px 3px 0 0",
              },
              "& .MuiTab-root": {
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                py: 0.8,
                px: { xs: 1.1, sm: 1.6 },
                minWidth: "max-content",
                minHeight: 40,
                borderRadius: 1.5,
                mb: 0,
                textTransform: "none",
                fontWeight: 650,
                fontSize: 13,
                color: "text.secondary",
                "& .MuiTab-iconWrapper": { mr: 0.7, mb: "0 !important" },
                "&.Mui-selected": {
                  color: "primary.main",
                  bgcolor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(59,130,246,0.12)"
                      : "rgba(59,130,246,0.08)",
                },
                "&:hover": {
                  bgcolor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(255,255,255,0.04)"
                      : "rgba(0,0,0,0.03)",
                },
              },
            }}
          >
            {tabs.map((tab) => (
              <Tab
                key={tab.value}
                value={tab.value}
                icon={tab.icon}
                iconPosition="start"
                label={t(tab.label)}
              />
            ))}
          </Tabs>
        </Box>
      </Paper>
    </TranslatedTextTree>
  );
}

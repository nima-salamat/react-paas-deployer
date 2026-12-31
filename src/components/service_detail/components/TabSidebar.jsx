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
          borderRadius: 2.5,
          border: "1px solid",
          borderColor: "divider",
          maxHeight: "calc(100dvh - 108px)",
          overflow: "auto",
          backgroundImage: (theme) =>
            theme.palette.mode === "dark"
              ? "linear-gradient(180deg, #0f172a, #1e293b)"
              : "linear-gradient(180deg, #ffffff, #f8fafc)",
        }}
      >
        <Box sx={{ p: 1.5 }}>
          <Tabs
            orientation="vertical"
            value={activeTab}
            onChange={(event, value) => setActiveTab(value)}
            variant="fullWidth"
            sx={{
              minHeight: 0,
              "& .MuiTabs-indicator": {
                left: 0,
                width: 3,
                borderRadius: "0 4px 4px 0",
              },
              "& .MuiTab-root": {
                alignItems: "flex-start",
                textAlign: "left",
                py: 1.25,
                px: 1.75,
                minHeight: 48,
                borderRadius: 1.5,
                mb: 0.5,
                textTransform: "none",
                fontWeight: 600,
                fontSize: 14,
                color: "text.secondary",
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

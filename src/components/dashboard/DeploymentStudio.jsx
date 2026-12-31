import React from "react";
import { Box, Tab, Tabs, Typography } from "@mui/material";
import { useLocation, useNavigate, Outlet } from "react-router-dom";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

const BASE = "/dashboard/v1/plans";

export default function DeploymentStudio() {
  const { t } = useLocale();
  const location = useLocation();
  const navigate = useNavigate();
  const onCatalog = location.pathname.startsWith(BASE + "/catalog");

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ mb: { xs: 2, md: 2.75 } }}>
        <Typography
          variant="overline"
          sx={{ color: "primary.main", fontWeight: 900, letterSpacing: "0.12em", lineHeight: 1.6 }}
        >
          {t("DEPLOYMENT WORKSPACE")}
        </Typography>
        <Typography
          component="h1"
          sx={{ mt: 0.35, fontSize: { xs: 25, sm: 30 }, lineHeight: 1.15, fontWeight: 950, letterSpacing: "-0.04em" }}
        >
          {t("Plans & deploy")}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.65, maxWidth: 720 }}>
          {t("Choose the resources first, then decide whether to start with a blank service or a ready-to-deploy application.")}
        </Typography>
      </Box>

      <Tabs
        value={onCatalog ? "catalog" : "plans"}
        onChange={(_, value) => navigate((value === "catalog" ? BASE + "/catalog" : BASE) + location.search)}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{
          minHeight: 46,
          mb: 2.25,
          borderBottom: "1px solid",
          borderColor: "divider",
          "& .MuiTab-root": {
            minHeight: 46, px: { xs: 1.5, sm: 2 },
            fontSize: 12.5, fontWeight: 850, textTransform: "none",
          },
          "& .MuiTabs-indicator": { height: 3, borderRadius: "3px 3px 0 0" },
        }}
      >
        <Tab value="plans" label={t("Resource plans")} />
        <Tab value="catalog" label={t("Ready App catalog")} />
      </Tabs>

      <Outlet />
    </Box>
  );
}

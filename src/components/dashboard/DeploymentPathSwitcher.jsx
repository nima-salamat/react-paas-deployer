import React from "react";
import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import AppsRoundedIcon from "@mui/icons-material/AppsRounded";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

export default function DeploymentPathSwitcher({ value, fullWidth = false }) {
  const navigate = useNavigate();
  const { t } = useLocale();
  const activeColor = value === "ready" ? "secondary" : "primary";

  const handleChange = (_, nextValue) => {
    if (!nextValue || nextValue === value) return;
    navigate(
      nextValue === "ready"
        ? "/dashboard/v1/plans/catalog"
        : "/dashboard/v1/plans?mode=project"
    );
  };

  return (
    <ToggleButtonGroup
      exclusive
      value={value}
      onChange={handleChange}
      size="small"
      aria-label={t("Deployment type")}
      sx={{
        width: fullWidth ? { xs: "100%", sm: "auto" } : "auto",
        gap: 0.75,
        "& .MuiToggleButtonGroup-grouped": {
          flex: fullWidth ? { xs: 1, sm: "0 1 auto" } : "0 1 auto",
          minWidth: 0,
          border: "1px solid",
          borderColor: "divider",
          borderRadius: { xs: "12px !important", sm: "10px !important" },
          px: { xs: 1.05, sm: 1.5 },
          py: { xs: 0.95, sm: 0.8 },
          minHeight: { xs: 44, sm: 40 },
          textTransform: "none",
          fontSize: 12,
          fontWeight: 850,
          whiteSpace: "nowrap",
          transition: "background-color 140ms ease, border-color 140ms ease, color 140ms ease",
          "&.Mui-selected": {
            color: (theme) => theme.palette[activeColor].main,
            bgcolor: (theme) => alpha(
              theme.palette[activeColor].main,
              theme.palette.mode === "dark" ? 0.18 : 0.085
            ),
            borderColor: (theme) => alpha(theme.palette[activeColor].main, 0.6),
            "&:hover": {
              bgcolor: (theme) => alpha(
                theme.palette[activeColor].main,
                theme.palette.mode === "dark" ? 0.25 : 0.13
              ),
            },
          },
        },
      }}
    >
      <ToggleButton value="project">
        <TerminalRoundedIcon sx={{ fontSize: 17, mr: 0.7 }} />
        {t("New service")}
      </ToggleButton>
      <ToggleButton value="ready">
        <AppsRoundedIcon sx={{ fontSize: 17, mr: 0.7 }} />
        {t("Ready Apps")}
      </ToggleButton>
    </ToggleButtonGroup>
  );
}

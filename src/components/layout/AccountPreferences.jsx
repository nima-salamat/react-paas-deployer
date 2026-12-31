import React from "react";
import {
  Box,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import TranslateOutlinedIcon from "@mui/icons-material/TranslateOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import SettingsBrightnessOutlinedIcon from "@mui/icons-material/SettingsBrightnessOutlined";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

export default function AccountPreferences({
  themeMode = "system",
  onThemeModeChange,
}) {
  const { language, setLanguage, t } = useLocale();

  const handleLanguageChange = (_, nextLanguage) => {
    if (nextLanguage && nextLanguage !== language) {
      void setLanguage(nextLanguage);
    }
  };

  const handleThemeChange = (_, nextMode) => {
    if (nextMode && nextMode !== themeMode) {
      onThemeModeChange?.(nextMode);
    }
  };

  const groupSx = {
    direction: "ltr",
    flexShrink: 0,
    "& .MuiToggleButtonGroup-grouped": {
      minWidth: 34,
      minHeight: 31,
      px: 0.8,
      py: 0.45,
      borderColor: "divider",
      color: "text.secondary",
      "&.Mui-selected": {
        color: "primary.main",
        bgcolor: "action.selected",
        fontWeight: 850,
      },
      "&.Mui-selected:hover": {
        bgcolor: "action.selected",
      },
    },
  };

  return (
    <Stack spacing={1.15} sx={{ px: 1.25, py: 1.05 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.25}>
        <Stack direction="row" alignItems="center" spacing={0.8} sx={{ minWidth: 0 }}>
          <TranslateOutlinedIcon sx={{ fontSize: 17, color: "text.secondary" }} />
          <Typography variant="caption" fontWeight={800} color="text.secondary">
            {t("Language")}
          </Typography>
        </Stack>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={language}
          onChange={handleLanguageChange}
          aria-label={t("Interface language")}
          sx={groupSx}
        >
          <ToggleButton value="fa" aria-label="Persian" title={t("Persian")}>
            FA
          </ToggleButton>
          <ToggleButton value="en-us" aria-label="English" title={t("English")}>
            EN
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.25}>
        <Stack direction="row" alignItems="center" spacing={0.8} sx={{ minWidth: 0 }}>
          <SettingsBrightnessOutlinedIcon sx={{ fontSize: 17, color: "text.secondary" }} />
          <Typography variant="caption" fontWeight={800} color="text.secondary">
            {t("Theme")}
          </Typography>
        </Stack>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={themeMode}
          onChange={handleThemeChange}
          aria-label={t("Change theme")}
          sx={groupSx}
        >
          <ToggleButton value="light" aria-label={t("Light")} title={t("Light")}>
            <LightModeOutlinedIcon sx={{ fontSize: 16 }} />
          </ToggleButton>
          <ToggleButton value="system" aria-label={t("System")} title={t("System")}>
            <SettingsBrightnessOutlinedIcon sx={{ fontSize: 16 }} />
          </ToggleButton>
          <ToggleButton value="dark" aria-label={t("Dark")} title={t("Dark")}>
            <DarkModeOutlinedIcon sx={{ fontSize: 16 }} />
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>
    </Stack>
  );
}

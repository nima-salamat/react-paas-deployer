import React, { useEffect, useState } from "react";
import { Box, Button, ButtonBase, Chip, Slider, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import BlurOnRoundedIcon from "@mui/icons-material/BlurOnRounded";
import WallpaperRoundedIcon from "@mui/icons-material/WallpaperRounded";
import { useTheme } from "@mui/material/styles";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import {
  DASHBOARD_APPEARANCE_EVENT, DASHBOARD_BACKGROUNDS, DEFAULT_DASHBOARD_APPEARANCE,
  getDashboardBackgroundAsset, readDashboardAppearance, saveDashboardAppearance,
} from "./dashboardAppearance.js";

export default function DashboardAppearanceSettings() {
  const theme = useTheme();
  const { t } = useLocale();
  const [appearance, setAppearance] = useState(readDashboardAppearance);

  useEffect(() => {
    const sync = () => setAppearance(readDashboardAppearance());
    window.addEventListener(DASHBOARD_APPEARANCE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(DASHBOARD_APPEARANCE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = (patch) => setAppearance(saveDashboardAppearance(patch));
  const backgroundMode = theme.palette.mode === "light" ? "light" : "dark";

  return (
    <Box sx={{ mt: 2.5 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.65 }}>
        <WallpaperRoundedIcon color="primary" sx={{ fontSize: 19 }} />
        <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>{t("Liquid Glass appearance")}</Typography>
        <Chip size="small" label={t("Local")} variant="outlined" sx={{ ml: "auto", height: 22, fontSize: 10 }} />
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.8, lineHeight: 1.65 }}>
        {t("Choose an ambient SVG background and tune how strongly glass surfaces blur what is behind them. These preferences are saved in this browser.")}
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: { xs: 1, sm: 1.25 } }}>
        {DASHBOARD_BACKGROUNDS.map((option) => {
          const selected = appearance.background === option.id;
          const image = getDashboardBackgroundAsset(backgroundMode, option.id);
          return (
            <ButtonBase
              key={option.id}
              onClick={() => update({ background: option.id })}
              aria-pressed={selected}
              sx={{
                display: "flex", flexDirection: "column", alignItems: "stretch",
                minWidth: 0, p: 0.7, borderRadius: "13px", textAlign: "start",
                border: "1px solid",
                borderColor: selected ? alpha(theme.palette.primary.main, 0.72) : alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.08 : 0.065),
                bgcolor: selected ? alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.12 : 0.055) : alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.22 : 0.32),
                boxShadow: selected ? `0 0 0 2px ${alpha(theme.palette.primary.main, 0.13)}, inset 0 1px 0 rgba(255,255,255,0.08)` : "inset 0 1px 0 rgba(255,255,255,0.035)",
                transition: "background-color 150ms ease, border-color 150ms ease, transform 150ms ease",
                "&:hover": { borderColor: alpha(theme.palette.primary.main, 0.48), transform: "translateY(-1px)" },
                "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
              }}
            >
              <Box sx={{
                position: "relative", width: "100%", aspectRatio: "1.72 / 1",
                overflow: "hidden", borderRadius: "9px",
                backgroundColor: theme.palette.background.default,
                backgroundImage: `url("${image}")`, backgroundSize: "cover", backgroundPosition: "center",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12)",
              }}>
                <Box sx={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(255,255,255,0.04), rgba(4,12,24,0.18))" }} />
                {selected ? <Box sx={{
                  position: "absolute", top: 6, insetInlineEnd: 6, width: 23, height: 23,
                  display: "grid", placeItems: "center", borderRadius: "50%",
                  color: "#fff", bgcolor: theme.palette.primary.main, boxShadow: "0 3px 10px rgba(0,0,0,0.22)",
                }}><CheckRoundedIcon sx={{ fontSize: 15 }} /></Box> : null}
              </Box>
              <Box sx={{ width: "100%", px: 0.35, pt: 0.9, pb: 0.25 }}>
                <Typography variant="body2" sx={{ fontWeight: selected ? 900 : 750, fontSize: 12.5 }}>{t(option.label)}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25, lineHeight: 1.4, minHeight: 30 }}>
                  {t(option.description)}
                </Typography>
              </Box>
            </ButtonBase>
          );
        })}
      </Box>
      <Box sx={{
        mt: 2.2, p: { xs: 1.35, sm: 1.65 }, borderRadius: "13px",
        bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.27 : 0.43),
        border: "1px solid", borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.065 : 0.05),
        backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(145%)",
        WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(145%)",
      }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
          <Stack direction="row" alignItems="center" spacing={0.8} sx={{ flex: 1, minWidth: 0 }}>
            <BlurOnRoundedIcon color="primary" sx={{ fontSize: 20 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={850}>{t("Glass blur")}</Typography>
              <Typography variant="caption" color="text.secondary">{t("Controls blur across the dashboard glass surfaces.")}</Typography>
            </Box>
          </Stack>
          <Chip size="small" label={`${appearance.blur} px`} color="primary" variant="outlined" sx={{ minWidth: 66, fontWeight: 850, fontVariantNumeric: "tabular-nums" }} />
        </Stack>
        <Slider
          value={appearance.blur}
          onChange={(_, value) => update({ blur: Array.isArray(value) ? value[0] : value })}
          min={0} max={36} step={1} valueLabelDisplay="auto"
          valueLabelFormat={(value) => `${value}px`}
          aria-label={t("Glass blur")}
          marks={[{ value: 0, label: t("Off") }, { value: 18, label: t("Balanced") }, { value: 36, label: t("Strong") }]}
          sx={{ mt: 1.1, mb: 0.4, mx: 0.25, width: "calc(100% - 4px)" }}
        />
      </Box>
      <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1.35 }}>
        <Button size="small" color="inherit" startIcon={<RestartAltRoundedIcon />} onClick={() => update(DEFAULT_DASHBOARD_APPEARANCE)} sx={{ color: "text.secondary", fontWeight: 800 }}>
          {t("Reset appearance")}
        </Button>
      </Stack>
    </Box>
  );
}

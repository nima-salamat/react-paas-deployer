import React, { useEffect, useState } from "react";
import {
  Accordion, AccordionDetails, AccordionSummary, Box, Button, Chip, Divider,
  FormControl, FormControlLabel, Grid, MenuItem, Paper, Select, Slider, Stack,
  Switch, Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import BlurOnRoundedIcon from "@mui/icons-material/BlurOnRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import RoundedCornerRoundedIcon from "@mui/icons-material/RoundedCornerRounded";
import WallpaperRoundedIcon from "@mui/icons-material/WallpaperRounded";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import {
  DASHBOARD_APPEARANCE_EVENT, DASHBOARD_BACKGROUNDS, DASHBOARD_GLASS_STYLES,
  DASHBOARD_SURFACES, DEFAULT_DASHBOARD_APPEARANCE, getDashboardBackgroundAsset,
  readDashboardAppearance, saveDashboardAppearance,
} from "./dashboardAppearance.js";

const SURFACE_GROUPS = [
  { id: "chrome", label: "Dashboard chrome", items: DASHBOARD_SURFACES.filter((surface) => surface.group === "chrome") },
  { id: "cards", label: "Content surfaces", items: DASHBOARD_SURFACES.filter((surface) => surface.group === "cards") },
];

function SurfacePreview({ surface, globalBlur, mode }) {
  const dark = mode === "dark";
  const blur = surface.blur == null ? globalBlur : surface.blur;
  const background = dark
    ? "linear-gradient(135deg, rgba(255,255,255,0.12), rgba(23,37,59,0.72) 56%, rgba(67,94,140,0.12))"
    : "linear-gradient(135deg, rgba(255,255,255,0.9), rgba(224,235,250,0.76) 56%, rgba(113,151,210,0.18))";
  const shadow = surface.style === "floating"
    ? "inset 0 1px 0 rgba(255,255,255,0.92), inset 0 -1px 0 rgba(40,65,100,0.05)"
    : surface.style === "edge-lit"
      ? "inset 0 0 0 1px rgba(125,170,255,0.24), inset 0 1px 0 rgba(255,255,255,0.88)"
      : surface.style === "layered"
        ? "inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(40,65,100,0.08)"
        : "inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(40,65,100,0.05)";
  const edgeStrength = surface.style === "edge-lit" ? 1.18
    : surface.style === "floating" || surface.style === "layered" ? 1.04
      : surface.style === "smoked" ? 0.58 : surface.style === "clear" ? 0.68 : 0.86;
  const edgeOpacity = (value) => Math.min(0.96, value * edgeStrength);
  const edgeBorder = dark
    ? {
        top: alpha("#ffffff", edgeOpacity(0.24)),
        left: alpha("#93c5fd", edgeOpacity(0.2)),
        right: alpha("#020817", edgeOpacity(0.42)),
        bottom: alpha("#020817", edgeOpacity(0.48)),
      }
    : {
        top: alpha("#ffffff", edgeOpacity(0.9)),
        left: alpha("#3b82f6", edgeOpacity(0.34)),
        right: alpha("#536783", edgeOpacity(0.17)),
        bottom: alpha("#30445f", edgeOpacity(0.2)),
      };
  const directionalShadow = [
    "inset 0 1px 0 " + edgeBorder.top,
    "inset 1px 0 0 " + edgeBorder.left,
    "inset -1px 0 0 " + edgeBorder.right,
    "inset 0 -1px 0 " + edgeBorder.bottom,
  ].join(", ");

  return (
    <Box aria-hidden="true" sx={{
      position: "relative", height: 58, overflow: "hidden", borderRadius: "12px",
      background, border: "1px solid", borderColor: alpha(dark ? "#c7dcff" : "#5575aa", 0.16),
    }}>
      <Box sx={{
        position: "absolute", inset: "9px 12px", borderRadius: surface.radius + "px",
        backgroundColor: alpha(dark ? "#182941" : "#ffffff", surface.opacity),
        border: "1px solid",
        borderColor: alpha(dark ? "#b9d3ff" : "#5279b8", surface.style === "edge-lit" ? 0.42 : 0.18),
        borderTopColor: edgeBorder.top,
        borderLeftColor: edgeBorder.left,
        borderRightColor: edgeBorder.right,
        borderBottomColor: edgeBorder.bottom,
        backdropFilter: "blur(" + blur + "px) saturate(155%)",
        WebkitBackdropFilter: "blur(" + blur + "px) saturate(155%)",
        boxShadow: [shadow, directionalShadow].join(", "),
      }} />
      <Stack direction="row" spacing={0.55} sx={{
        position: "absolute", insetInlineStart: 18, top: "50%",
        transform: "translateY(-50%)", pointerEvents: "none",
      }}>
        <Box sx={{ width: 5, height: 5, borderRadius: "50%", bgcolor: alpha(dark ? "#dceaff" : "#315a98", 0.45) }} />
        <Box sx={{ width: 27, height: 4, borderRadius: "99px", bgcolor: alpha(dark ? "#dceaff" : "#315a98", 0.3) }} />
        <Box sx={{ width: 13, height: 4, borderRadius: "99px", bgcolor: alpha(dark ? "#dceaff" : "#315a98", 0.18) }} />
      </Stack>
    </Box>
  );
}

function SurfaceEditor({ definition, config, globalBlur, onChange, theme, t }) {
  const customBlur = config.blur !== null;
  const update = (patch) => onChange(definition.id, patch);
  const selectedStyle = DASHBOARD_GLASS_STYLES.find((style) => style.id === config.style);

  return (
    <Accordion disableGutters elevation={0} sx={{
      border: "1px solid",
      borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.09 : 0.075),
      borderRadius: "14px !important", overflow: "hidden",
      backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.28 : 0.52),
      "&::before": { display: "none" },
    }}>
      <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
        <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0, width: "100%", pr: 1 }}>
          <Box sx={{
            width: 34, height: 34, borderRadius: "11px", flexShrink: 0,
            display: "grid", placeItems: "center", color: "primary.main",
            bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.17 : 0.085),
          }}>
            {definition.id === "navbar"
              ? <WallpaperRoundedIcon fontSize="small" />
              : definition.id.includes("menu")
                ? <RoundedCornerRoundedIcon fontSize="small" />
                : <BlurOnRoundedIcon fontSize="small" />}
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 850 }}>{t(definition.label)}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.4 }}>
              {t(definition.description)}
            </Typography>
          </Box>
          <Chip size="small" label={t(selectedStyle?.label || "Frosted")} variant="outlined" sx={{ height: 22, fontSize: 10, flexShrink: 0 }} />
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0, px: { xs: 1.5, sm: 2 } }}>
        <SurfacePreview surface={config} globalBlur={globalBlur} mode={theme.palette.mode} />
        <Grid container spacing={1.6} sx={{ mt: 0.2 }}>
          <Grid item xs={12} sm={6}>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.65, fontWeight: 750 }}>
              {t("Glass style")}
            </Typography>
            <FormControl fullWidth size="small">
              <Select value={config.style} onChange={(event) => update({ style: event.target.value })}>
                {DASHBOARD_GLASS_STYLES.map((style) => (
                  <MenuItem key={style.id} value={style.id}>
                    <Box>
                      <Typography variant="body2" fontWeight={750}>{t(style.label)}</Typography>
                      <Typography variant="caption" color="text.secondary">{t(style.description)}</Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ minHeight: 40 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={750}>{t("Blur strength")}</Typography>
              <Chip size="small" label={(config.blur == null ? globalBlur : config.blur) + "px"} variant="outlined" sx={{ height: 22, fontVariantNumeric: "tabular-nums" }} />
            </Stack>
            <FormControlLabel
              sx={{ mt: -0.1, mb: -0.4 }}
              control={<Switch size="small" checked={!customBlur} onChange={(event) => update({ blur: event.target.checked ? null : globalBlur })} />}
              label={<Typography variant="caption">{t("Use global blur")}</Typography>}
            />
            <Slider
              value={config.blur == null ? globalBlur : config.blur}
              onChange={(_, value) => update({ blur: Array.isArray(value) ? value[0] : value })}
              min={0} max={36} step={1} disabled={!customBlur}
              aria-label={t("Blur strength")} sx={{ mt: 0.25, mb: 0.1 }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="caption" color="text.secondary" fontWeight={750}>{t("Corner radius")}</Typography>
              <Chip size="small" label={config.radius + "px"} variant="outlined" sx={{ height: 22 }} />
            </Stack>
            <Slider value={config.radius} onChange={(_, value) => update({ radius: Array.isArray(value) ? value[0] : value })} min={0} max={32} step={1} aria-label={t("Corner radius")} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="caption" color="text.secondary" fontWeight={750}>{t("Surface opacity")}</Typography>
              <Chip size="small" label={Math.round(config.opacity * 100) + "%"} variant="outlined" sx={{ height: 22 }} />
            </Stack>
            <Slider value={Math.round(config.opacity * 100)} onChange={(_, value) => update({ opacity: (Array.isArray(value) ? value[0] : value) / 100 })} min={12} max={96} step={2} aria-label={t("Surface opacity")} />
          </Grid>
          <Grid item xs={12}>
            <Stack direction="row" justifyContent="flex-end">
              <Button size="small" color="inherit" startIcon={<RestartAltRoundedIcon />} onClick={() => update(DEFAULT_DASHBOARD_APPEARANCE.surfaces[definition.id])} sx={{ color: "text.secondary", fontWeight: 750 }}>
                {t("Reset surface")}
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </AccordionDetails>
    </Accordion>
  );
}

export default function DashboardPersonalization() {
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
  const updateSurface = (id, patch) => {
    setAppearance(saveDashboardAppearance({
      surfaces: { [id]: { ...appearance.surfaces[id], ...patch } },
    }));
  };
  const backgroundMode = theme.palette.mode === "light" ? "light" : "dark";

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" spacing={1.2} sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary">
          {t("Tune the look and feel of your dashboard. Changes are previewed immediately and saved in this browser.")}
        </Typography>
        <Button size="small" color="inherit" startIcon={<RestartAltRoundedIcon />} onClick={() => update(DEFAULT_DASHBOARD_APPEARANCE)} sx={{ alignSelf: { xs: "flex-start", sm: "center" }, color: "text.secondary", fontWeight: 800 }}>
          {t("Reset all")}
        </Button>
      </Stack>

      <Paper className="dashboard-glass-card" elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, mb: 2 }}>
        <Stack direction="row" alignItems="center" spacing={0.9} sx={{ mb: 0.6 }}>
          <WallpaperRoundedIcon color="primary" fontSize="small" />
          <Typography variant="subtitle1" fontWeight={900}>{t("Dashboard background")}</Typography>
          <Chip size="small" label={t("Saved locally")} variant="outlined" sx={{ ml: "auto", height: 22, fontSize: 10 }} />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.4 }}>
          {t("Choose an ambient SVG background and tune how strongly glass surfaces blur what is behind them. These preferences are saved in this browser.")}
        </Typography>
        <Grid container spacing={1.2}>
          {DASHBOARD_BACKGROUNDS.map((option) => {
            const selected = appearance.background === option.id;
            const image = getDashboardBackgroundAsset(backgroundMode, option.id);
            return (
              <Grid item xs={6} sm={3} key={option.id}>
                <Button
                  fullWidth variant="text" onClick={() => update({ background: option.id })}
                  aria-pressed={selected}
                  sx={{
                    display: "flex", flexDirection: "column", alignItems: "stretch",
                    p: 0.7, minWidth: 0, border: "1px solid",
                    borderColor: selected ? alpha(theme.palette.primary.main, 0.68) : alpha(theme.palette.text.primary, 0.09),
                    bgcolor: selected ? alpha(theme.palette.primary.main, 0.08) : "transparent",
                    borderRadius: "12px", textAlign: "start",
                    "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.075) },
                  }}
                >
                  <Box sx={{
                    position: "relative", width: "100%", aspectRatio: "1.8 / 1",
                    borderRadius: "8px", overflow: "hidden",
                    backgroundImage: 'url("' + image + '")', backgroundSize: "cover", backgroundPosition: "center",
                  }}>
                    {selected ? <Box sx={{
                      position: "absolute", top: 5, insetInlineEnd: 5, width: 22, height: 22,
                      display: "grid", placeItems: "center", borderRadius: "50%",
                      bgcolor: theme.palette.primary.main, color: "#fff",
                    }}><CheckRoundedIcon sx={{ fontSize: 14 }} /></Box> : null}
                  </Box>
                  <Box sx={{ pt: 0.75, px: 0.2, width: "100%" }}>
                    <Typography variant="body2" sx={{ fontWeight: selected ? 900 : 750 }}>{t(option.label)}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.35, mt: 0.2 }}>{t(option.description)}</Typography>
                  </Box>
                </Button>
              </Grid>
            );
          })}
        </Grid>
        <Divider sx={{ my: 1.8, borderColor: alpha(theme.palette.text.primary, 0.08) }} />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2} alignItems={{ xs: "stretch", sm: "center" }}>
          <Stack direction="row" spacing={0.8} alignItems="center" sx={{ flex: 1 }}>
            <BlurOnRoundedIcon color="primary" />
            <Box>
              <Typography variant="body2" fontWeight={850}>{t("Global default blur")}</Typography>
              <Typography variant="caption" color="text.secondary">{t("Used by surfaces that inherit the global blur setting.")}</Typography>
            </Box>
          </Stack>
          <Chip size="small" color="primary" variant="outlined" label={appearance.blur + "px"} sx={{ minWidth: 66, fontWeight: 850, fontVariantNumeric: "tabular-nums" }} />
        </Stack>
        <Slider
          value={appearance.blur}
          onChange={(_, value) => update({ blur: Array.isArray(value) ? value[0] : value })}
          min={0} max={36} step={1} valueLabelDisplay="auto"
          valueLabelFormat={(value) => value + "px"}
          aria-label={t("Global default blur")}
          marks={[{ value: 0, label: t("Off") }, { value: 18, label: t("Balanced") }, { value: 36, label: t("Strong") }]}
          sx={{ mt: 1, mb: 0.2, mx: 0.25, width: "calc(100% - 4px)" }}
        />
      </Paper>

      {SURFACE_GROUPS.map((group) => (
        <Box key={group.id} sx={{ mb: 2.2 }}>
          <Stack direction="row" alignItems="center" spacing={0.8} sx={{ mb: 1.1 }}>
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 900 }}>{t(group.label)}</Typography>
            <Divider sx={{ flex: 1, borderColor: alpha(theme.palette.text.primary, 0.08) }} />
          </Stack>
          <Grid container spacing={1.2}>
            {group.items.map((definition) => (
              <Grid item xs={12} md={6} key={definition.id}>
                <SurfaceEditor
                  definition={definition}
                  config={appearance.surfaces[definition.id]}
                  globalBlur={appearance.blur}
                  onChange={updateSurface}
                  theme={theme}
                  t={t}
                />
              </Grid>
            ))}
          </Grid>
        </Box>
      ))}
    </Box>
  );
}

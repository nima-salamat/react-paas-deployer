import React from "react";
import { Box, Paper, Stack, Typography, useTheme } from "@mui/material";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";

function ResourceDial({ label, value, isStopped, isFailed, isTransitioning }) {
  const { t } = useLocale();
  const theme = useTheme();
  const numericValue = value == null ? null : Number(value);
  const hasValue = numericValue !== null && Number.isFinite(numericValue) && !isStopped && !isFailed && !isTransitioning;
  const percent = hasValue ? Math.min(100, Math.max(0, numericValue)) : 0;
  const color = isFailed
    ? theme.palette.error.main
    : percent >= 90
      ? theme.palette.error.main
      : percent >= 75
        ? theme.palette.warning.main
        : theme.palette.primary.main;
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  const centerText = isStopped
    ? t("Stopped")
    : isFailed
      ? t("Failed")
      : hasValue
        ? String(Math.round(percent)) + "%"
        : "—";

  return (
    <Box
      sx={{
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 0.9,
      }}
    >
      <Typography
        variant="subtitle2"
        sx={{ fontWeight: 800, letterSpacing: "0.01em" }}
      >
        {t(label)}
      </Typography>
      <Box
        role="meter"
        aria-label={t(label)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={hasValue ? Math.round(percent) : undefined}
        aria-valuetext={centerText}
        sx={{
          position: "relative",
          width: { xs: 150, sm: 190, md: 204 },
          maxWidth: "100%",
          aspectRatio: "1 / 1",
        }}
      >
        <svg
          viewBox="0 0 140 140"
          width="100%"
          height="100%"
          aria-hidden="true"
          style={{ display: "block" }}
        >
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={theme.palette.action.disabledBackground}
            strokeWidth="11"
          />
          {hasValue ? (
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - percent / 100)}
              transform="rotate(-90 70 70)"
              style={{ transition: "stroke-dashoffset 500ms ease, stroke 200ms ease" }}
            />
          ) : null}
        </svg>
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <Typography
            component="span"
            sx={{
              fontSize: isStopped || isFailed ? { xs: 17, sm: 19 } : { xs: 31, sm: 37 },
              lineHeight: 1,
              fontWeight: 850,
              letterSpacing: "-0.045em",
              fontVariantNumeric: "tabular-nums",
              color: isStopped ? "text.secondary" : isFailed ? "error.main" : hasValue ? color : "text.disabled",
            }}
          >
            {centerText}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

export default function ServiceResourceGauges({
  serviceCpu,
  serviceRam,
  serviceRunning,
  serviceStatus,
}) {
  const { t } = useLocale();
  const status = String(serviceStatus || "").toLowerCase();
  const isFailed = ["failed", "error"].includes(status);
  const isTransitioning = ["queued", "deploying", "stopping"].includes(status);
  const isStopped = !isFailed && !isTransitioning && (serviceRunning === false || ["stopped", "exited"].includes(status));

  return (
    <Paper
      elevation={0}
      sx={{
        width: "100%",
        minWidth: 0,
        mb: 1.5,
        p: { xs: 1.5, sm: 2.1, md: 2.5 },
        borderRadius: 2.5,
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <Typography variant="subtitle1" sx={{ fontWeight: 850, mb: 1.8 }}>
        {t("Resource usage")}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: { xs: 1, sm: 2 },
          alignItems: "center",
        }}
      >
        <ResourceDial label="CPU" value={serviceCpu} isStopped={isStopped} isFailed={isFailed} isTransitioning={isTransitioning} />
        <ResourceDial label="RAM" value={serviceRam} isStopped={isStopped} isFailed={isFailed} isTransitioning={isTransitioning} />
      </Box>
    </Paper>
  );
}

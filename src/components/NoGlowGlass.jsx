import React from "react";
import { Glass } from "@samasante/liquid-glass";
import { alpha, useTheme } from "@mui/material/styles";

// Use the library for the glass material, but disable its decorative glow and
// rim optics. Reflection stays inside the rounded surface; no external halo.
export const NO_GLOW_GLASS_OPTICS = Object.freeze({
  strength: 0,
  depth: 0,
  curvature: 0,
  bend: 0,
  bendWidth: 0,
  dispersion: 0,
  frost: 4,
  brightness: 0,
  saturate: 1.08,
  specular: 0,
  sheen: 0,
  glow: 0,
});

export default function NoGlowGlass({
  children,
  className,
  style,
  optics,
  ...props
}) {
  const theme = useTheme();
  const dark = theme.palette.mode === "dark";

  return (
    <Glass
      {...props}
      className={className}
      optics={{ ...NO_GLOW_GLASS_OPTICS, ...(optics || {}) }}
      style={{
        display: "block",
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        backgroundClip: "padding-box",
        borderRadius: 18,
        border: "1px solid " + alpha(theme.palette.divider, 0.88),
        backgroundColor: alpha(theme.palette.background.paper, dark ? 0.6 : 0.78),
        boxShadow: "none",
        ...style,
      }}
    >
      {children}
    </Glass>
  );
}

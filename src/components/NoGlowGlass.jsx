import React from "react";
import { Glass } from "@samasante/liquid-glass";
import { alpha, useTheme } from "@mui/material/styles";

// Keep the shared Glass wrapper for layout compatibility, but disable its
// refraction, frost, specular rim and every emitted glow. The surface stays matte.
export const NO_GLOW_GLASS_OPTICS = Object.freeze({
  strength: 0,
  depth: 0,
  curvature: 0,
  bend: 0,
  bendWidth: 0,
  dispersion: 0,
  frost: 0,
  brightness: 0,
  saturate: 1,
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
  const borderRadius = style?.borderRadius ?? 18;
  const clipRadius = typeof borderRadius === "number" ? `${borderRadius}px` : borderRadius;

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
        contain: "paint",
        clipPath: `inset(0 round ${clipRadius})`,
        WebkitClipPath: `inset(0 round ${clipRadius})`,
        backgroundClip: "padding-box",
        borderRadius,
        border: "1px solid " + alpha(theme.palette.divider, 0.88),
        backgroundColor: theme.palette.background.paper,
        backdropFilter: "none",
        WebkitBackdropFilter: "none",
        filter: "none",
        WebkitFilter: "none",
        boxShadow: "none",
        ...style,
      }}
    >
      {children}
    </Glass>
  );
}

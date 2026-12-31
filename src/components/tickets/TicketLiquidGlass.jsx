import React from "react";
import { Glass } from "@samasante/liquid-glass";
import { useTheme } from "@mui/material/styles";

// One refractive surface per ticket panel. Keep refraction restrained so long
// conversations remain readable while the rim and specular edge still read as
// liquid glass rather than a flat smoky blur.
export const TICKET_LIQUID_GLASS_OPTICS = Object.freeze({
  mapSize: 512,
  clipToShape: true,
  softEdge: true,
  strength: 0.12,
  depth: 0.26,
  curvature: 0.34,
  dispersion: 0.1,
  bend: 0.22,
  bendWidth: 0.065,
  frost: 1.35,
  brightness: 0.14,
  specular: 0.88,
  sheen: 0.62,
  sheenWidth: 1.8,
  sheenFalloff: 1.35,
  sheenAngle: 38,
  glow: 0.045,
  glowSpread: 0.85,
  glowFalloff: 1.25,
});

export default function TicketLiquidGlass({ children, className, style, ...props }) {
  const theme = useTheme();
  const dark = theme.palette.mode === "dark";
  const borderRadius = style?.borderRadius ?? 20;

  return (
    <Glass
      {...props}
      data-ticket-liquid-glass="true"
      className={className}
      radius={typeof borderRadius === "number" ? borderRadius : undefined}
      optics={TICKET_LIQUID_GLASS_OPTICS}
      style={{
        display: "block",
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        boxSizing: "border-box",
        border: 0,
        borderRadius,
        backgroundColor: dark ? "rgba(10, 20, 38, 0.34)" : "rgba(242, 248, 255, 0.32)",
        backgroundImage: dark
          ? "linear-gradient(138deg, rgba(255,255,255,0.085), rgba(38,72,118,0.17) 42%, rgba(91,72,160,0.075) 100%)"
          : "linear-gradient(138deg, rgba(255,255,255,0.58), rgba(224,239,255,0.27) 48%, rgba(122,151,255,0.085) 100%)",
        backdropFilter: "blur(20px) saturate(158%)",
        WebkitBackdropFilter: "blur(20px) saturate(158%)",
        boxShadow: dark
          ? "inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -1px 0 rgba(0,0,0,0.18)"
          : "inset 0 1px 0 rgba(255,255,255,0.48), inset 0 -1px 0 rgba(38,73,124,0.055)",
        ...style,
      }}
    >
      {children}
    </Glass>
  );
}

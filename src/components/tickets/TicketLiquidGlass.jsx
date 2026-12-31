import React, { forwardRef } from "react";
import { Glass } from "@samasante/liquid-glass";
import { useTheme } from "@mui/material/styles";

// These are material-mode optics, not a generic CSS blur. GlassMaterial uses
// frost as backdrop blur in px, and on Chromium applies its generated SVG
// displacement map to the live backdrop (strength / bend / dispersion).
const BASE_OPTICS = Object.freeze({
  mapSize: 512,
  clipToShape: true,
  softEdge: true,
  strength: 0.064,
  depth: 0.72,
  curvature: 0.42,
  bend: 0.62,
  bendWidth: 0.13,
  dispersion: 0.38,
  frost: 7,
  saturate: 1.28,
  brightness: 0.045,
  specular: 1.18,
  sheen: 0.82,
  sheenWidth: 3.2,
  sheenFalloff: 1.35,
  sheenAngle: 38,
  glow: 0.19,
  glowSpread: 1,
  glowFalloff: 0.8,
});

export const TICKET_LIQUID_GLASS_OPTICS = Object.freeze({
  create: Object.freeze({ ...BASE_OPTICS, strength: 0.07, dispersion: 0.42, frost: 8, sheen: 0.9 }),
  panel: Object.freeze({ ...BASE_OPTICS, strength: 0.055, dispersion: 0.34, frost: 7 }),
  messageReceived: Object.freeze({ ...BASE_OPTICS, strength: 0.048, dispersion: 0.3, frost: 5.5, glow: 0.13 }),
  messageSent: Object.freeze({ ...BASE_OPTICS, strength: 0.052, dispersion: 0.34, frost: 5.5, glow: 0.16 }),
  composer: Object.freeze({ ...BASE_OPTICS, strength: 0.05, dispersion: 0.32, frost: 6, glow: 0.14 }),
  editor: Object.freeze({ ...BASE_OPTICS, strength: 0.046, dispersion: 0.28, frost: 5, glow: 0.12 }),
  header: Object.freeze({ ...BASE_OPTICS, strength: 0.042, dispersion: 0.24, frost: 5, glow: 0.11 }),
  footer: Object.freeze({ ...BASE_OPTICS, strength: 0.045, dispersion: 0.28, frost: 5, glow: 0.12 }),
  attachment: Object.freeze({ ...BASE_OPTICS, strength: 0.035, dispersion: 0.2, frost: 4, glow: 0.08 }),
});

const TONES = {
  create: {
    radius: 22,
    darkFill: "rgba(12, 24, 44, 0.24)",
    lightFill: "rgba(240, 247, 255, 0.24)",
    darkImage: "linear-gradient(128deg, rgba(255,255,255,0.13), rgba(83,135,215,0.09) 42%, rgba(19,33,61,0.10)), radial-gradient(115% 85% at 3% 0%, rgba(93,157,255,0.17), transparent 67%)",
    lightImage: "linear-gradient(128deg, rgba(255,255,255,0.42), rgba(212,231,255,0.19) 46%, rgba(144,171,222,0.08)), radial-gradient(115% 85% at 3% 0%, rgba(106,157,246,0.13), transparent 67%)",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.2), inset 0 0 42px rgba(87,143,232,0.08)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.72), inset 0 -1px 0 rgba(45,75,125,0.07), inset 0 0 38px rgba(91,143,230,0.07)",
  },
  panel: {
    radius: 0,
    darkFill: "rgba(9, 19, 36, 0.21)",
    lightFill: "rgba(238, 246, 255, 0.2)",
    darkImage: "linear-gradient(132deg, rgba(255,255,255,0.085), rgba(56,94,151,0.075) 48%, rgba(12,23,43,0.11)), radial-gradient(105% 90% at 0% 0%, rgba(73,137,235,0.11), transparent 70%)",
    lightImage: "linear-gradient(132deg, rgba(255,255,255,0.32), rgba(217,233,253,0.13) 48%, rgba(132,163,218,0.07)), radial-gradient(105% 90% at 0% 0%, rgba(88,145,233,0.09), transparent 70%)",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.16), inset 0 -1px 0 rgba(0,0,0,0.2), inset 0 0 60px rgba(87,143,232,0.045)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.62), inset 0 -1px 0 rgba(45,75,125,0.06), inset 0 0 56px rgba(91,143,230,0.045)",
  },
  messageReceived: {
    radius: "16px 16px 16px 5px",
    darkFill: "rgba(28, 48, 77, 0.28)",
    lightFill: "rgba(246, 250, 255, 0.36)",
    darkImage: "linear-gradient(138deg, rgba(255,255,255,0.12), rgba(78,117,176,0.10) 54%, rgba(37,54,83,0.1))",
    lightImage: "linear-gradient(138deg, rgba(255,255,255,0.5), rgba(211,229,251,0.19) 58%, rgba(143,172,220,0.08))",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(0,0,0,0.16), inset 0 0 24px rgba(119,164,235,0.08)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.72), inset 0 -1px 0 rgba(45,75,125,0.06), inset 0 0 24px rgba(91,143,230,0.06)",
  },
  messageSent: {
    radius: "16px 16px 5px 16px",
    darkFill: "rgba(46, 91, 159, 0.38)",
    lightFill: "rgba(48, 112, 214, 0.58)",
    darkImage: "linear-gradient(132deg, rgba(255,255,255,0.18), rgba(91,143,220,0.12) 48%, rgba(39,59,119,0.14))",
    lightImage: "linear-gradient(132deg, rgba(255,255,255,0.24), rgba(108,160,242,0.10) 48%, rgba(29,78,172,0.13))",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.25), inset 0 -1px 0 rgba(0,0,0,0.13), inset 0 0 25px rgba(154,192,255,0.09)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -1px 0 rgba(15,54,125,0.12), inset 0 0 25px rgba(205,225,255,0.12)",
  },
  composer: {
    radius: 16,
    darkFill: "rgba(15, 31, 53, 0.3)",
    lightFill: "rgba(244, 249, 255, 0.34)",
    darkImage: "linear-gradient(130deg, rgba(255,255,255,0.11), rgba(64,106,168,0.11) 58%, rgba(14,26,47,0.1))",
    lightImage: "linear-gradient(130deg, rgba(255,255,255,0.48), rgba(218,233,254,0.18) 58%, rgba(135,167,220,0.08))",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(0,0,0,0.16), inset 0 0 28px rgba(111,158,230,0.07)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.72), inset 0 -1px 0 rgba(45,75,125,0.06), inset 0 0 26px rgba(91,143,230,0.06)",
  },
  editor: {
    radius: 12,
    darkFill: "rgba(16, 32, 54, 0.24)",
    lightFill: "rgba(248, 251, 255, 0.3)",
    darkImage: "linear-gradient(132deg, rgba(255,255,255,0.09), rgba(75,115,178,0.08) 64%, rgba(16,28,50,0.07))",
    lightImage: "linear-gradient(132deg, rgba(255,255,255,0.42), rgba(219,234,253,0.16) 64%, rgba(140,169,218,0.06))",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.18), inset 0 0 26px rgba(111,158,230,0.055)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.68), inset 0 0 26px rgba(91,143,230,0.045)",
  },
  header: {
    radius: 0,
    darkFill: "rgba(15, 29, 49, 0.32)",
    lightFill: "rgba(243, 249, 255, 0.32)",
    darkImage: "linear-gradient(115deg, rgba(255,255,255,0.11), rgba(73,115,180,0.075) 60%, rgba(12,24,43,0.1))",
    lightImage: "linear-gradient(115deg, rgba(255,255,255,0.46), rgba(215,232,254,0.16) 60%, rgba(134,166,218,0.08))",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 0 rgba(0,0,0,0.17)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.68), inset 0 -1px 0 rgba(45,75,125,0.055)",
  },
  footer: {
    radius: 0,
    darkFill: "rgba(12, 25, 44, 0.34)",
    lightFill: "rgba(242, 248, 255, 0.34)",
    darkImage: "linear-gradient(122deg, rgba(255,255,255,0.10), rgba(60,103,168,0.09) 62%, rgba(12,22,40,0.11))",
    lightImage: "linear-gradient(122deg, rgba(255,255,255,0.44), rgba(219,234,254,0.18) 62%, rgba(137,169,219,0.08))",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.17), inset 0 -1px 0 rgba(0,0,0,0.18)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.66), inset 0 -1px 0 rgba(45,75,125,0.05)",
  },
  attachment: {
    radius: 12,
    darkFill: "rgba(26, 44, 70, 0.25)",
    lightFill: "rgba(247, 251, 255, 0.34)",
    darkImage: "linear-gradient(132deg, rgba(255,255,255,0.12), rgba(68,108,168,0.08))",
    lightImage: "linear-gradient(132deg, rgba(255,255,255,0.48), rgba(215,232,254,0.15))",
    darkShadow: "inset 0 1px 0 rgba(255,255,255,0.18), inset 0 0 16px rgba(111,158,230,0.06)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.65), inset 0 0 16px rgba(91,143,230,0.045)",
  },
};

export const TICKET_LIQUID_GLASS_TONES = Object.freeze(TONES);

const TicketLiquidGlass = forwardRef(function TicketLiquidGlass(
  { children, className, style, tone = "panel", optics, ...props },
  _ref,
) {
  const theme = useTheme();
  const dark = theme.palette.mode === "dark";
  const recipe = TONES[tone] || TONES.panel;
  const borderRadius = style?.borderRadius ?? recipe.radius;

  return (
    <Glass
      {...props}
      data-ticket-liquid-glass="true"
      data-ticket-glass-tone={tone}
      className={className}
      radius={typeof borderRadius === "number" ? borderRadius : undefined}
      optics={optics || TICKET_LIQUID_GLASS_OPTICS[tone] || TICKET_LIQUID_GLASS_OPTICS.panel}
      style={{
        display: "block",
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        boxSizing: "border-box",
        border: 0,
        borderRadius,
        backgroundColor: dark ? recipe.darkFill : recipe.lightFill,
        backgroundImage: dark ? recipe.darkImage : recipe.lightImage,
        boxShadow: dark ? recipe.darkShadow : recipe.lightShadow,
        ...style,
      }}
    >
      {children}
    </Glass>
  );
});

export default TicketLiquidGlass;

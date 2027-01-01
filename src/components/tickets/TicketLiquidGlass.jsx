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
  saturate: 1.48,
  brightness: 0.065,
  specular: 1.18,
  sheen: 0.82,
  sheenWidth: 3.2,
  sheenFalloff: 1.35,
  sheenAngle: 32,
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
    darkFill: "rgba(6, 29, 71, 0.42)",
    lightFill: "rgba(193, 222, 255, 0.32)",
    darkImage: "linear-gradient(128deg, rgba(139,195,255,0.24), rgba(41,121,230,0.22) 42%, rgba(21,58,135,0.30)), radial-gradient(115% 85% at 3% 0%, rgba(36,130,255,0.31), transparent 67%), radial-gradient(100% 95% at 96% 100%, rgba(0,202,255,0.15), transparent 68%)",
    lightImage: "linear-gradient(128deg, rgba(255,255,255,0.58), rgba(113,177,255,0.30) 46%, rgba(43,108,220,0.18)), radial-gradient(115% 85% at 3% 0%, rgba(37,125,255,0.24), transparent 67%), radial-gradient(100% 95% at 96% 100%, rgba(0,184,255,0.13), transparent 68%)",
    darkShadow: "inset 0 1px 0 rgba(180,218,255,0.34), inset 0 -1px 0 rgba(0,0,0,0.22), inset 0 0 48px rgba(38,126,255,0.17), inset 0 0 90px rgba(0,174,255,0.07)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(37,93,175,0.11), inset 0 0 44px rgba(54,132,255,0.12), inset 0 0 82px rgba(0,170,255,0.055)",
  },
  panel: {
    radius: 0,
    darkFill: "rgba(4, 20, 52, 0.38)",
    lightFill: "rgba(203, 226, 255, 0.30)",
    darkImage: "linear-gradient(132deg, rgba(128,185,255,0.17), rgba(35,100,198,0.17) 48%, rgba(8,31,79,0.28)), radial-gradient(105% 90% at 0% 0%, rgba(33,126,255,0.24), transparent 70%), radial-gradient(110% 100% at 100% 100%, rgba(0,190,255,0.09), transparent 72%)",
    lightImage: "linear-gradient(132deg, rgba(255,255,255,0.48), rgba(109,171,255,0.24) 48%, rgba(54,117,218,0.15)), radial-gradient(105% 90% at 0% 0%, rgba(45,132,255,0.19), transparent 70%), radial-gradient(110% 100% at 100% 100%, rgba(0,181,255,0.09), transparent 72%)",
    darkShadow: "inset 0 1px 0 rgba(180,218,255,0.24), inset 0 -1px 0 rgba(0,0,0,0.24), inset 0 0 72px rgba(38,126,255,0.12)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.76), inset 0 -1px 0 rgba(37,93,175,0.09), inset 0 0 70px rgba(54,132,255,0.095)",
  },
  messageReceived: {
    radius: "16px 16px 16px 5px",
    darkFill: "rgba(13, 43, 88, 0.43)",
    lightFill: "rgba(213, 233, 255, 0.55)",
    darkImage: "linear-gradient(138deg, rgba(139,196,255,0.22), rgba(51,119,207,0.19) 54%, rgba(16,45,91,0.22)), radial-gradient(110% 100% at 0% 0%, rgba(38,139,255,0.17), transparent 70%)",
    lightImage: "linear-gradient(138deg, rgba(255,255,255,0.65), rgba(132,185,255,0.26) 58%, rgba(65,125,218,0.13)), radial-gradient(100% 100% at 0% 0%, rgba(54,139,255,0.15), transparent 72%)",
    darkShadow: "inset 0 1px 0 rgba(186,220,255,0.28), inset 0 -1px 0 rgba(0,0,0,0.16), inset 0 0 30px rgba(64,145,255,0.13)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.84), inset 0 -1px 0 rgba(37,93,175,0.08), inset 0 0 28px rgba(53,133,255,0.10)",
  },
  messageSent: {
    radius: "16px 16px 5px 16px",
    darkFill: "rgba(20, 76, 157, 0.58)",
    lightFill: "rgba(40, 112, 226, 0.70)",
    darkImage: "linear-gradient(132deg, rgba(178,218,255,0.24), rgba(53,132,235,0.23) 48%, rgba(20,53,131,0.27)), radial-gradient(115% 100% at 0% 0%, rgba(0,194,255,0.14), transparent 72%)",
    lightImage: "linear-gradient(132deg, rgba(255,255,255,0.33), rgba(101,165,255,0.16) 48%, rgba(16,75,181,0.22)), radial-gradient(115% 100% at 0% 0%, rgba(135,212,255,0.16), transparent 72%)",
    darkShadow: "inset 0 1px 0 rgba(198,229,255,0.34), inset 0 -1px 0 rgba(0,0,0,0.14), inset 0 0 34px rgba(111,178,255,0.15)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.52), inset 0 -1px 0 rgba(10,48,118,0.15), inset 0 0 32px rgba(197,225,255,0.18)",
  },
  composer: {
    radius: 16,
    darkFill: "rgba(6, 29, 66, 0.42)",
    lightFill: "rgba(205, 229, 255, 0.40)",
    darkImage: "linear-gradient(130deg, rgba(139,195,255,0.20), rgba(40,112,207,0.19) 58%, rgba(8,30,72,0.24)), radial-gradient(110% 110% at 0% 0%, rgba(30,132,255,0.22), transparent 68%)",
    lightImage: "linear-gradient(130deg, rgba(255,255,255,0.58), rgba(118,181,255,0.24) 58%, rgba(46,111,218,0.14)), radial-gradient(110% 110% at 0% 0%, rgba(43,132,255,0.17), transparent 68%)",
    darkShadow: "inset 0 1px 0 rgba(180,218,255,0.27), inset 0 -1px 0 rgba(0,0,0,0.18), inset 0 0 34px rgba(42,132,255,0.13)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(37,93,175,0.08), inset 0 0 32px rgba(54,132,255,0.10)",
  },
  editor: {
    radius: 12,
    darkFill: "rgba(8, 34, 73, 0.35)",
    lightFill: "rgba(220, 237, 255, 0.35)",
    darkImage: "linear-gradient(132deg, rgba(139,195,255,0.17), rgba(44,111,199,0.16) 64%, rgba(8,31,69,0.2)), radial-gradient(100% 90% at 0% 0%, rgba(42,133,255,0.16), transparent 72%)",
    lightImage: "linear-gradient(132deg, rgba(255,255,255,0.54), rgba(126,183,255,0.20) 64%, rgba(57,119,218,0.11)), radial-gradient(100% 90% at 0% 0%, rgba(53,139,255,0.14), transparent 72%)",
    darkShadow: "inset 0 1px 0 rgba(180,218,255,0.23), inset 0 0 30px rgba(53,137,255,0.10)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.78), inset 0 0 28px rgba(54,132,255,0.085)",
  },
  header: {
    radius: 0,
    darkFill: "rgba(7, 27, 60, 0.42)",
    lightFill: "rgba(208, 229, 255, 0.39)",
    darkImage: "linear-gradient(115deg, rgba(156,205,255,0.19), rgba(48,113,199,0.16) 60%, rgba(7,26,62,0.23)), radial-gradient(100% 120% at 0% 0%, rgba(37,137,255,0.19), transparent 74%)",
    lightImage: "linear-gradient(115deg, rgba(255,255,255,0.58), rgba(121,180,255,0.21) 60%, rgba(51,113,212,0.12)), radial-gradient(100% 120% at 0% 0%, rgba(48,134,255,0.15), transparent 74%)",
    darkShadow: "inset 0 1px 0 rgba(185,220,255,0.27), inset 0 -1px 0 rgba(0,0,0,0.18)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.78), inset 0 -1px 0 rgba(37,93,175,0.075)",
  },
  footer: {
    radius: 0,
    darkFill: "rgba(5, 24, 54, 0.45)",
    lightFill: "rgba(202, 226, 255, 0.42)",
    darkImage: "linear-gradient(122deg, rgba(140,193,255,0.18), rgba(39,105,190,0.17) 62%, rgba(5,24,57,0.25)), radial-gradient(100% 110% at 100% 100%, rgba(0,182,255,0.12), transparent 72%)",
    lightImage: "linear-gradient(122deg, rgba(255,255,255,0.56), rgba(111,174,255,0.23) 62%, rgba(42,104,209,0.13)), radial-gradient(100% 110% at 100% 100%, rgba(0,174,255,0.11), transparent 72%)",
    darkShadow: "inset 0 1px 0 rgba(178,216,255,0.24), inset 0 -1px 0 rgba(0,0,0,0.2)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.76), inset 0 -1px 0 rgba(37,93,175,0.07)",
  },
  attachment: {
    radius: 12,
    darkFill: "rgba(11, 40, 82, 0.39)",
    lightFill: "rgba(214, 233, 255, 0.43)",
    darkImage: "linear-gradient(132deg, rgba(150,205,255,0.2), rgba(48,116,201,0.16)), radial-gradient(110% 100% at 0% 0%, rgba(34,132,255,0.17), transparent 75%)",
    lightImage: "linear-gradient(132deg, rgba(255,255,255,0.58), rgba(116,178,255,0.22)), radial-gradient(110% 100% at 0% 0%, rgba(45,132,255,0.14), transparent 75%)",
    darkShadow: "inset 0 1px 0 rgba(180,218,255,0.23), inset 0 0 20px rgba(53,137,255,0.10)",
    lightShadow: "inset 0 1px 0 rgba(255,255,255,0.78), inset 0 0 18px rgba(54,132,255,0.08)",
  },
};
export const TICKET_LIQUID_GLASS_TONES = Object.freeze(TONES);

const TicketLiquidGlass = forwardRef(function TicketLiquidGlass(
  { children, className, style, tone = "panel", optics, ...props },
) {
  const theme = useTheme();
  const dark = theme.palette.mode === "dark";
  const recipe = TONES[tone] || TONES.panel;
  const borderRadius = style?.borderRadius ?? recipe.radius;
  const edgeShadow = [
    "inset 0 1px 0 rgba(255,255,255," + (dark ? "0.24" : "0.9") + ")",
    "inset 1px 0 0 rgba(164,204,255," + (dark ? "0.18" : "0.4") + ")",
    "inset -1px 0 0 rgba(2,8,23," + (dark ? "0.34" : "0.12") + ")",
    "inset 0 -1px 0 rgba(2,8,23," + (dark ? "0.4" : "0.16") + ")",
  ].join(", ");
  const edgeBorder = dark
    ? {
        top: "rgba(205,228,255,0.34)",
        left: "rgba(145,190,255,0.22)",
        right: "rgba(2,8,23,0.38)",
        bottom: "rgba(2,8,23,0.46)",
      }
    : {
        top: "rgba(255,255,255,0.94)",
        left: "rgba(103,151,218,0.42)",
        right: "rgba(64,86,119,0.16)",
        bottom: "rgba(48,67,96,0.2)",
      };

  return (
    <Glass
      {...props}
      data-ticket-liquid-glass="true"
      data-ticket-glass-tone={tone}
      className={className}
      radius={typeof borderRadius === "number" ? borderRadius : undefined}
      optics={optics || TICKET_LIQUID_GLASS_OPTICS[tone] || TICKET_LIQUID_GLASS_OPTICS.panel}
      style={{
        ...style,
        display: "block",
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        boxSizing: "border-box",
        border: style?.border ?? ("1px solid " + (dark ? "rgba(164,204,255,0.15)" : "rgba(80,125,190,0.12)")),
        borderTopColor: style?.borderTopColor ?? edgeBorder.top,
        borderLeftColor: style?.borderLeftColor ?? edgeBorder.left,
        borderRightColor: style?.borderRightColor ?? edgeBorder.right,
        borderBottomColor: style?.borderBottomColor ?? edgeBorder.bottom,
        borderRadius,
        backgroundColor: style?.backgroundColor ?? (dark ? recipe.darkFill : recipe.lightFill),
        backgroundImage: style?.backgroundImage ?? (dark ? recipe.darkImage : recipe.lightImage),
        boxShadow: [dark ? recipe.darkShadow : recipe.lightShadow, edgeShadow, style?.boxShadow].filter(Boolean).join(", "),
      }}
    >
      {children}
    </Glass>
  );
});

export default TicketLiquidGlass;

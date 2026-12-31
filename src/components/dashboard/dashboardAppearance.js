export const DASHBOARD_APPEARANCE_KEY = "paas-dashboard-appearance-v1";
export const DASHBOARD_APPEARANCE_EVENT = "paas-dashboard-appearance-change";

export const DASHBOARD_BACKGROUNDS = [
  { id: "aurora", label: "Aurora", description: "Soft flowing color fields and calm light." },
  { id: "orbit", label: "Orbit", description: "Quiet orbital rings and layered depth." },
  { id: "mesh", label: "Mesh", description: "A fine technical mesh with subtle nodes." },
  { id: "contour", label: "Contour", description: "Smooth topographic lines and curves." },
];

export const DEFAULT_DASHBOARD_APPEARANCE = Object.freeze({ background: "aurora", blur: 18 });
const BACKGROUND_IDS = new Set(DASHBOARD_BACKGROUNDS.map((item) => item.id));

export function normalizeDashboardAppearance(value) {
  const candidate = value && typeof value === "object" ? value : {};
  const parsedBlur = Number(candidate.blur);
  return {
    background: BACKGROUND_IDS.has(candidate.background) ? candidate.background : DEFAULT_DASHBOARD_APPEARANCE.background,
    blur: Number.isFinite(parsedBlur) ? Math.min(36, Math.max(0, Math.round(parsedBlur))) : DEFAULT_DASHBOARD_APPEARANCE.blur,
  };
}

export function readDashboardAppearance() {
  if (typeof window === "undefined") return { ...DEFAULT_DASHBOARD_APPEARANCE };
  try {
    const stored = window.localStorage.getItem(DASHBOARD_APPEARANCE_KEY);
    return normalizeDashboardAppearance(stored ? JSON.parse(stored) : null);
  } catch {
    return { ...DEFAULT_DASHBOARD_APPEARANCE };
  }
}

export function saveDashboardAppearance(patch) {
  const next = normalizeDashboardAppearance({ ...readDashboardAppearance(), ...patch });
  if (typeof window !== "undefined") {
    try { window.localStorage.setItem(DASHBOARD_APPEARANCE_KEY, JSON.stringify(next)); } catch { /* storage can be restricted */ }
    try { window.dispatchEvent(new CustomEvent(DASHBOARD_APPEARANCE_EVENT, { detail: next })); } catch { /* embedded contexts may not support custom events */ }
  }
  return next;
}

export function getDashboardBackgroundAsset(mode, background) {
  const selected = BACKGROUND_IDS.has(background) ? background : DEFAULT_DASHBOARD_APPEARANCE.background;
  return `/dashboard-${selected}-${mode === "light" ? "light" : "dark"}.svg`;
}

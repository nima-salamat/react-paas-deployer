export const DASHBOARD_APPEARANCE_KEY = "paas-dashboard-appearance-v1";
export const DASHBOARD_APPEARANCE_EVENT = "paas-dashboard-appearance-change";

export const DASHBOARD_BACKGROUNDS = [
  { id: "aurora", label: "Aurora", description: "Soft flowing color fields and calm light." },
  { id: "orbit", label: "Orbit", description: "Quiet orbital rings and layered depth." },
  { id: "mesh", label: "Mesh", description: "A fine technical mesh with subtle nodes." },
  { id: "contour", label: "Contour", description: "Smooth topographic lines and curves." },
];

export const DASHBOARD_GLASS_STYLES = [
  { id: "frosted", label: "Frosted", description: "Soft, evenly diffused glass." },
  { id: "floating", label: "Floating", description: "A lifted surface with a deeper shadow." },
  { id: "edge-lit", label: "Edge-lit", description: "Light is concentrated around the rim." },
  { id: "smoked", label: "Smoked", description: "A darker, more tinted glass surface." },
  { id: "layered", label: "Layered", description: "Several subtle highlights create depth." },
  { id: "clear", label: "Clear glass", description: "A lighter tint with minimal elevation." },
];

export const DASHBOARD_SURFACES = [
  { id: "navbar", label: "Top navbar", description: "The floating header across the top.", group: "chrome", defaults: { style: "floating", blur: null, radius: 20, opacity: 0.62 } },
  { id: "menu-bar", label: "Sidebar panel", description: "The translucent surface behind the navigation.", group: "chrome", defaults: { style: "frosted", blur: null, radius: 18, opacity: 0.28 } },
  { id: "nav-item", label: "Sidebar menu items", description: "The selected and hovered navigation capsules.", group: "chrome", defaults: { style: "edge-lit", blur: null, radius: 22, opacity: 0.22 } },
  { id: "card", label: "General cards", description: "The default look for cards without a dedicated style.", group: "cards", defaults: { style: "frosted", blur: null, radius: 14, opacity: 0.62 } },
  { id: "plan-card", label: "Plan cards", description: "Resource plans and plan selection cards.", group: "cards", defaults: { style: "layered", blur: null, radius: 16, opacity: 0.64 } },
  { id: "ready-app-card", label: "Ready App cards", description: "The app catalog and Ready Apps choice card.", group: "cards", defaults: { style: "frosted", blur: null, radius: 16, opacity: 0.68 } },
  { id: "service-card", label: "Service cards", description: "Service cards and service rows.", group: "cards", defaults: { style: "frosted", blur: null, radius: 15, opacity: 0.62 } },
  { id: "service-toolbar", label: "Services toolbar", description: "Search, filters and actions above the services list.", group: "cards", defaults: { style: "floating", blur: null, radius: 12, opacity: 0.54 } },
  { id: "new-service-card", label: "New service card", description: "The create-service choice on the deployment page.", group: "cards", defaults: { style: "edge-lit", blur: null, radius: 17, opacity: 0.68 } },
  { id: "installed-app-card", label: "Installed App cards", description: "Each app tile on the Installed Apps page.", group: "cards", defaults: { style: "layered", blur: null, radius: 16, opacity: 0.66 } },
  { id: "installed-app-toolbar", label: "Installed Apps toolbar", description: "Search and controls above installed apps.", group: "cards", defaults: { style: "frosted", blur: null, radius: 12, opacity: 0.56 } },
];

const BACKGROUND_IDS = new Set(DASHBOARD_BACKGROUNDS.map((item) => item.id));
const STYLE_IDS = new Set(DASHBOARD_GLASS_STYLES.map((item) => item.id));
const SURFACE_BY_ID = new Map(DASHBOARD_SURFACES.map((item) => [item.id, item]));
const DEFAULT_SURFACES = Object.freeze(Object.fromEntries(DASHBOARD_SURFACES.map(({ id, defaults }) => [id, Object.freeze({ ...defaults })])));

export const DEFAULT_DASHBOARD_APPEARANCE = Object.freeze({ background: "aurora", blur: 18, surfaces: DEFAULT_SURFACES });
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function normalizeDashboardAppearance(value) {
  const candidate = value && typeof value === "object" ? value : {};
  const parsedBlur = Number(candidate.blur);
  const blur = Number.isFinite(parsedBlur) ? clamp(Math.round(parsedBlur), 0, 36) : DEFAULT_DASHBOARD_APPEARANCE.blur;
  const suppliedSurfaces = candidate.surfaces && typeof candidate.surfaces === "object" ? candidate.surfaces : {};
  const surfaces = {};

  for (const [id, definition] of SURFACE_BY_ID) {
    const incoming = suppliedSurfaces[id] && typeof suppliedSurfaces[id] === "object" ? suppliedSurfaces[id] : {};
    const defaults = definition.defaults;
    const rawBlur = Object.prototype.hasOwnProperty.call(incoming, "blur") ? incoming.blur : null;
    const parsedSurfaceBlur = rawBlur == null ? null : Number(rawBlur);
    const parsedRadius = Number(incoming.radius);
    const parsedOpacity = Number(incoming.opacity);
    surfaces[id] = {
      style: STYLE_IDS.has(incoming.style) ? incoming.style : defaults.style,
      blur: rawBlur == null ? null : Number.isFinite(parsedSurfaceBlur) ? clamp(Math.round(parsedSurfaceBlur), 0, 36) : null,
      radius: Number.isFinite(parsedRadius) ? clamp(Math.round(parsedRadius), 0, 32) : defaults.radius,
      opacity: Number.isFinite(parsedOpacity) ? clamp(parsedOpacity, 0.12, 0.96) : defaults.opacity,
    };
  }
  return {
    background: BACKGROUND_IDS.has(candidate.background) ? candidate.background : DEFAULT_DASHBOARD_APPEARANCE.background,
    blur,
    surfaces,
  };
}

export function readDashboardAppearance() {
  if (typeof window === "undefined") return normalizeDashboardAppearance(DEFAULT_DASHBOARD_APPEARANCE);
  try {
    const stored = window.localStorage.getItem(DASHBOARD_APPEARANCE_KEY);
    return normalizeDashboardAppearance(stored ? JSON.parse(stored) : null);
  } catch {
    return normalizeDashboardAppearance(DEFAULT_DASHBOARD_APPEARANCE);
  }
}

export function saveDashboardAppearance(patch) {
  const current = readDashboardAppearance();
  const nextCandidate = { ...current, ...(patch && typeof patch === "object" ? patch : {}), surfaces: { ...current.surfaces } };
  if (patch?.surfaces && typeof patch.surfaces === "object") {
    for (const [id, surfacePatch] of Object.entries(patch.surfaces)) {
      if (!SURFACE_BY_ID.has(id) || !surfacePatch || typeof surfacePatch !== "object") continue;
      nextCandidate.surfaces[id] = { ...current.surfaces[id], ...surfacePatch };
    }
  }
  const next = normalizeDashboardAppearance(nextCandidate);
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
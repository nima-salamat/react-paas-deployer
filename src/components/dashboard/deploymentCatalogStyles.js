/**
 * Shared visual contracts for the Dashboard V1 deployment catalogs.
 * Keep plan search, Ready Apps search, catalog grids and toolbar controls
 * aligned so the two deployment paths feel like one workspace.
 */

export const DEPLOYMENT_CATALOG_GRID_SX = {
  display: "grid",
  // Explicit tracks preserve the empty slot when a row has fewer cards.
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
    lg: "repeat(3, minmax(0, 1fr))",
  },
  width: "100%",
  gap: { xs: 1.5, sm: 2 },
  alignItems: "stretch",
  "& > *": {
    minWidth: 0,
    width: "100%",
  },
};

export const DEPLOYMENT_SEARCH_FIELD_SX = {
  width: "100%",
  minWidth: 0,
  "& .MuiOutlinedInput-root": {
    minHeight: 46,
    borderRadius: "10px",
    bgcolor: "background.paper",
  },
  "& .MuiOutlinedInput-input": {
    py: 1.25,
    fontSize: { xs: 13, sm: 14 },
  },
};

export const DEPLOYMENT_COUNT_CHIP_SX = {
  height: 27,
  fontSize: 11,
  fontWeight: 650,
  "& .MuiChip-label": {
    px: 1,
    fontWeight: 650,
  },
};

export const DEPLOYMENT_REFRESH_BUTTON_SX = {
  width: 36,
  height: 36,
  flexShrink: 0,
  border: "1px solid",
  borderColor: "divider",
  borderRadius: "9px",
};

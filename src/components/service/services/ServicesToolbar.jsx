import React from "react";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Chip,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  Menu,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import SettingsIcon from "@mui/icons-material/Settings";
import FilterListIcon from "@mui/icons-material/FilterList";
import AppsOutlinedIcon from "@mui/icons-material/AppsOutlined";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import StorageOutlinedIcon from "@mui/icons-material/StorageOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";

export default function ServicesToolbar({
  query,
  setQuery,
  onSearch,
  onClearSearch = null,
  viewMode,
  setViewMode,
  kindFilter,
  setKindFilter,
  kindCounts,
  autoRefresh,
  setAutoRefresh,
  refreshInterval,
  setRefreshInterval,
  onRefresh,
  refreshDisabled,
  menuAnchorEl,
  setMenuAnchorEl,
  showSearch = true,
  shareScope = "mine",
  setShareScope = null,
  shareCounts = { mine: 0, shared_with_me: 0, shared_by_me: 0 },
}) {
  const { t } = useLocale();
  return (
    <TranslatedTextTree>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 0.75, sm: 0.9 },
          mb: { xs: 1.5, sm: 2 },
          borderRadius: "12px",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Stack spacing={0.8}>
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={0.75}
            alignItems={{ xs: "stretch", md: "center" }}
          >
            {showSearch && (
              <Box
                component="form"
                onSubmit={(event) => {
                  event.preventDefault();
                  onSearch();
                }}
                sx={{ flex: 1, minWidth: 0, width: "100%" }}
              >
                <TextField
                  fullWidth
                  size="small"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search services by name or owner…"
                  inputProps={{ "aria-label": "Search services by name or owner" }}
                  InputProps={{
                    startAdornment: (
                      <SearchRoundedIcon sx={{ ml: 0.4, mr: 0.8, fontSize: 19, color: "text.secondary" }} />
                    ),
                    endAdornment: (
                      <Stack direction="row" alignItems="center" spacing={0.25}>
                        {query ? (
                          <IconButton
                            size="small"
                            aria-label="Clear search"
                            onClick={() => (onClearSearch ? onClearSearch() : setQuery(""))}
                          >
                            <Typography component="span" sx={{ fontSize: 16, lineHeight: 1 }}>×</Typography>
                          </IconButton>
                        ) : null}
                        <Tooltip title="Search">
                          <IconButton
                            size="small"
                            type="submit"
                            aria-label="Search services"
                            sx={{
                              width: 30,
                              height: 30,
                              borderRadius: "8px",
                              color: "primary.main",
                              bgcolor: "action.hover",
                            }}
                          >
                            <SearchRoundedIcon sx={{ fontSize: 18 }} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    ),
                  }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      minHeight: 38,
                      borderRadius: "9px",
                      bgcolor: "action.hover",
                      "& fieldset": { borderColor: "transparent" },
                      "&:hover fieldset": { borderColor: "divider" },
                      "&.Mui-focused fieldset": { borderColor: "primary.main" },
                    },
                    "& .MuiOutlinedInput-input": {
                      py: 0.85,
                      fontSize: 12.5,
                    },
                  }}
                />
              </Box>
            )}

            <Stack
              direction="row"
              alignItems="center"
              spacing={0.5}
              sx={{
                minWidth: 0,
                width: { xs: "100%", md: "auto" },
                justifyContent: { xs: "space-between", md: "flex-end" },
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                spacing={0.45}
                sx={{
                  minWidth: 0,
                  overflowX: "auto",
                  overflowY: "hidden",
                  scrollbarWidth: "none",
                  "&::-webkit-scrollbar": { display: "none" },
                  WebkitOverflowScrolling: "touch",
                }}
              >
                <Tooltip title="Filter services">
                  <FilterListIcon sx={{ display: { xs: "none", sm: "block" }, flexShrink: 0, fontSize: 17, color: "text.secondary", mr: 0.15 }} />
                </Tooltip>
                {[
                  { key: "all", label: `All (${kindCounts.all})` },
                  {
                    key: "app",
                    label: `App (${kindCounts.app})`,
                    icon: <WidgetsOutlinedIcon sx={{ fontSize: 14 }} />,
                  },
                  {
                    key: "db",
                    label: `Database (${kindCounts.db})`,
                    icon: <StorageOutlinedIcon sx={{ fontSize: 14 }} />,
                    color: "info",
                  },
                ].map((filter) => (
                  <Chip
                    key={filter.key}
                    icon={filter.icon}
                    label={filter.label}
                    size="small"
                    color={kindFilter === filter.key ? filter.color || "primary" : "default"}
                    variant={kindFilter === filter.key ? "filled" : "outlined"}
                    onClick={() => setKindFilter(filter.key)}
                    sx={{
                      height: 27,
                      flexShrink: 0,
                      fontSize: 10.5,
                      fontWeight: 750,
                      "& .MuiChip-label": { px: 0.9 },
                      "& .MuiChip-icon": { ml: 0.65, mr: -0.3 },
                    }}
                  />
                ))}
              </Stack>

              <FormControl size="small" sx={{ width: 94, minWidth: 94, flexShrink: 0 }}>
                <InputLabel id="services-view-label">View</InputLabel>
                <Select
                  labelId="services-view-label"
                  value={viewMode}
                  onChange={(event) => setViewMode(event.target.value)}
                  label="View"
                  sx={{
                    height: 36,
                    borderRadius: "9px",
                    fontSize: 11.5,
                    "& .MuiSelect-select": { py: 0.8, pr: 3.4 },
                  }}
                >
                  <MenuItem value="cards">Cards</MenuItem>
                  <MenuItem value="rows">List</MenuItem>
                  <MenuItem value="overview">Overview</MenuItem>
                </Select>
              </FormControl>

              <Stack direction="row" alignItems="center" spacing={0.35} sx={{ flexShrink: 0 }}>
                {shareScope === "mine" && (
                  <Tooltip title="App Library">
                    <IconButton
                      component={RouterLink}
                      to="/dashboard/ready-apps"
                      size="small"
                      aria-label="App Library"
                      sx={{ width: 34, height: 34, border: "1px solid", borderColor: "divider", borderRadius: "9px" }}
                    >
                      <AppsOutlinedIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Tooltip>
                )}
                <Tooltip title="Refresh">
                  <span>
                    <IconButton
                      onClick={onRefresh}
                      disabled={refreshDisabled}
                      size="small"
                      aria-label="Refresh services"
                      sx={{ width: 34, height: 34, border: "1px solid", borderColor: "divider", borderRadius: "9px" }}
                    >
                      <RefreshIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Settings">
                  <IconButton
                    onClick={(event) => setMenuAnchorEl(event.currentTarget)}
                    size="small"
                    aria-label="Services settings"
                    sx={{ width: 34, height: 34, border: "1px solid", borderColor: "divider", borderRadius: "9px" }}
                  >
                    <SettingsIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
          </Stack>

          {typeof setShareScope === "function" && (
            <Stack
              direction="row"
              spacing={0.55}
              alignItems="center"
              sx={{
                pt: 0.7,
                borderTop: "1px solid",
                borderColor: "divider",
                overflowX: "auto",
                overflowY: "hidden",
                scrollbarWidth: "none",
                "&::-webkit-scrollbar": { display: "none" },
                WebkitOverflowScrolling: "touch",
              }}
            >
              {[
                { key: "mine", label: `${t("Mine")} (${shareCounts.mine ?? 0})` },
                { key: "shared_with_me", label: `${t("Shared with me")} (${shareCounts.shared_with_me ?? 0})` },
                { key: "shared_by_me", label: `${t("I shared")} (${shareCounts.shared_by_me ?? 0})` },
              ].map((scope) => (
                <Chip
                  key={scope.key}
                  label={scope.label}
                  size="small"
                  color={shareScope === scope.key ? "secondary" : "default"}
                  variant={shareScope === scope.key ? "filled" : "outlined"}
                  onClick={() => setShareScope(scope.key)}
                  sx={{
                    height: 25,
                    flexShrink: 0,
                    fontSize: 10.5,
                    fontWeight: 750,
                    "& .MuiChip-label": { px: 1 },
                  }}
                />
              ))}
            </Stack>
          )}
        </Stack>

        <Menu
          anchorEl={menuAnchorEl}
          open={Boolean(menuAnchorEl)}
          onClose={() => setMenuAnchorEl(null)}
          disableScrollLock
          PaperProps={{ sx: { borderRadius: 2, minWidth: 220, mt: 1 } }}
        >
          <Box sx={{ px: 2, py: 1.5 }}>
            <Typography variant="subtitle2" fontWeight={800} gutterBottom>
              Settings
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={autoRefresh}
                  onChange={(event) => setAutoRefresh(event.target.checked)}
                  size="small"
                />
              }
              label="Auto refresh"
            />
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="caption" color="text.secondary" display="block" mb={0.75}>
                Interval
              </Typography>
              <Select
                fullWidth
                size="small"
                value={refreshInterval}
                onChange={(event) => setRefreshInterval(Number(event.target.value))}
                disabled={!autoRefresh}
              >
                <MenuItem value={2000}>2s</MenuItem>
                <MenuItem value={5000}>5s</MenuItem>
                <MenuItem value={10000}>10s</MenuItem>
                <MenuItem value={30000}>30s</MenuItem>
              </Select>
            </Box>
          </Box>
        </Menu>
      </Paper>
    </TranslatedTextTree>
  );
}}

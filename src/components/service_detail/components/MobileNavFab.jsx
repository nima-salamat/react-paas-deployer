import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Drawer,
  Typography,
  Stack,
  IconButton,
  Divider,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Fab,
  Tooltip,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import SpaceDashboardRoundedIcon from "@mui/icons-material/SpaceDashboardRounded";
import RocketLaunchRoundedIcon from "@mui/icons-material/RocketLaunchRounded";
import SubjectIcon from "@mui/icons-material/Subject";
import SettingsIcon from "@mui/icons-material/Settings";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import CloseIcon from "@mui/icons-material/Close";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";

const ALL_TABS = [
  { value: "overview", label: "Overview", icon: <SpaceDashboardRoundedIcon /> },
  { value: "create", label: "Deploys", icon: <RocketLaunchRoundedIcon /> },
  { value: "logs", label: "Logs", icon: <SubjectIcon /> },
  { value: "settings", label: "Settings", icon: <SettingsIcon /> },
  { value: "sharing", label: "Sharing", icon: <ShareOutlinedIcon /> },
  { value: "shell", label: "Shell", icon: <TerminalRoundedIcon /> },
];

/**
 * Compact Service Detail section navigation for small screens.
 * Service status and resource summaries live in the page header, not in this menu.
 */
export default function MobileNavFab({
  allowedTabs = null,
  activeTab,
  setActiveTab,
  glassTokens = null,
  anchorOffset = { bottom: 24, left: 24 },
}) {
  const theme = useTheme();
  const isSm = useMediaQuery(theme.breakpoints.down("sm"));
  const tabs = allowedTabs
    ? ALL_TABS.filter((tab) => allowedTabs.includes(tab.value))
    : ALL_TABS;
  const [open, setOpen] = useState(false);
  const [sheetOffset, setSheetOffset] = useState(0);
  const sheetStartY = useRef(0);
  const sheetDragging = useRef(false);

  const bottom = anchorOffset?.bottom ?? 24;
  const left = anchorOffset?.left ?? 24;
  const fabSize = isSm ? 52 : 56;

  const go = (value) => {
    setActiveTab(value);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) setSheetOffset(0);
  }, [open]);

  const onSheetTouchStart = (event) => {
    sheetDragging.current = true;
    sheetStartY.current = event.touches[0].clientY;
  };
  const onSheetTouchMove = (event) => {
    if (!sheetDragging.current) return;
    const dy = event.touches[0].clientY - sheetStartY.current;
    if (dy > 0) setSheetOffset(dy);
  };
  const onSheetTouchEnd = () => {
    sheetDragging.current = false;
    if (sheetOffset > 80) setOpen(false);
    setSheetOffset(0);
  };

  return (
    <TranslatedTextTree>
      <>
        <Box
          sx={{
            position: "fixed",
            zIndex: 20,
            bottom,
            left,
            right: "auto",
            pointerEvents: "none",
          }}
        >
          <Tooltip title={open ? "Close sections" : "Service sections"} placement="right">
            <Fab
              onClick={() => setOpen(true)}
              size={isSm ? "medium" : "large"}
              color="primary"
              aria-label="Open service sections"
              sx={{
                pointerEvents: "auto",
                borderRadius: 3,
                background: glassTokens?.background || undefined,
                border: glassTokens?.border ? `1px solid ${glassTokens.border}` : undefined,
                backdropFilter: glassTokens?.blur ? `blur(${glassTokens.blur}) saturate(${glassTokens.saturation})` : undefined,
                WebkitBackdropFilter: glassTokens?.blur ? `blur(${glassTokens.blur}) saturate(${glassTokens.saturation})` : undefined,
                boxShadow: glassTokens?.shadow || (theme.palette.mode === "dark"
                  ? "inset 0 1px 0 rgba(255,255,255,0.12), 0 3px 10px rgba(0,0,0,0.18)"
                  : "inset 0 1px 0 rgba(255,255,255,0.7), 0 3px 10px rgba(37,99,235,0.10)"),
                width: fabSize,
                height: fabSize,
              }}
            >
              <WidgetsOutlinedIcon sx={{ fontSize: 22, color: "#fff" }} />
            </Fab>
          </Tooltip>
        </Box>

        <Drawer
          anchor="bottom"
          open={open}
          onClose={() => setOpen(false)}
          PaperProps={{
            onTouchStart: onSheetTouchStart,
            onTouchMove: onSheetTouchMove,
            onTouchEnd: onSheetTouchEnd,
            sx: {
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              background: glassTokens?.background || undefined,
              borderTop: glassTokens?.border ? `1px solid ${glassTokens.border}` : undefined,
              backdropFilter: glassTokens?.blur ? `blur(${glassTokens.blur}) saturate(${glassTokens.saturation})` : undefined,
              WebkitBackdropFilter: glassTokens?.blur ? `blur(${glassTokens.blur}) saturate(${glassTokens.saturation})` : undefined,
              boxShadow: glassTokens?.shadow || undefined,
              maxHeight: "78vh",
              transform: sheetOffset ? `translateY(${sheetOffset}px)` : undefined,
              transition: sheetDragging.current ? "none" : "transform 0.2s ease",
              pb: "env(safe-area-inset-bottom, 0px)",
            },
          }}
        >
          <Box sx={{ px: 2, pt: 1.25, pb: 0.75 }}>
            <Box
              sx={{
                width: 40,
                height: 4,
                borderRadius: 99,
                bgcolor: "divider",
                mx: "auto",
                mb: 1.25,
              }}
            />
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
              <Typography variant="subtitle1" fontWeight={800} noWrap>
                Service sections
              </Typography>
              <IconButton size="small" onClick={() => setOpen(false)} aria-label="Close">
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Box>

          <Divider sx={{ my: 1 }} />

          <List sx={{ px: 1, pb: 2 }}>
            {tabs.map((tab) => {
              const selected = activeTab === tab.value;
              return (
                <ListItemButton
                  key={tab.value}
                  selected={selected}
                  onClick={() => go(tab.value)}
                  sx={{
                    borderRadius: 2,
                    mb: 0.5,
                    py: 1.25,
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40, color: selected ? "primary.main" : "text.secondary" }}>
                    {tab.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={tab.label}
                    primaryTypographyProps={{ fontWeight: selected ? 800 : 600 }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        </Drawer>
      </>
    </TranslatedTextTree>
  );
}

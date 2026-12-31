import React from "react";
import {
  Box,
  Button,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  alpha,
  Divider,
  IconButton,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useLocation, useNavigate } from "react-router-dom";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import MiscellaneousServicesOutlinedIcon from "@mui/icons-material/MiscellaneousServicesOutlined";
import HubIcon from "@mui/icons-material/Hub";
import VolumeIcon from "../VolumeIcon.jsx";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import QueryStatsOutlinedIcon from "@mui/icons-material/QueryStatsOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import AppsOutlinedIcon from "@mui/icons-material/AppsOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

export const SIDEBAR_WIDTH = 232;

const NAV_ITEMS = [
  {
    group: "Workspace",
    items: [
      { id: "overview", label: "Overview", path: "/dashboard", icon: DashboardOutlinedIcon },
      { id: "ready-apps", label: "App Library", path: "/dashboard/ready-apps", icon: AppsOutlinedIcon },
      { id: "my-ready-apps", label: "Installed Apps", path: "/dashboard/ready-apps/installations", icon: Inventory2OutlinedIcon },
    ],
  },
  {
    group: "Infrastructure",
    items: [
      { id: "services", label: "Services", path: "/dashboard/services", icon: MiscellaneousServicesOutlinedIcon },
      { id: "networks", label: "Networks", path: "/dashboard/networks", icon: HubIcon },
      { id: "volumes", label: "Volumes", path: "/dashboard/volumes", icon: VolumeIcon },
    ],
  },
  {
    group: "Automation",
    items: [
      { id: "agents", label: "Agents", path: "/dashboard/agents", icon: SmartToyOutlinedIcon },
    ],
  },
  {
    group: "Account",
    items: [
      { id: "usage", label: "Usage", path: "/dashboard/usage", icon: QueryStatsOutlinedIcon },
      { id: "plans", label: "Plans", path: "/dashboard/plans", icon: SellOutlinedIcon },
      { id: "tickets", label: "Tickets", path: "/dashboard/tickets", icon: ConfirmationNumberOutlinedIcon },
      { id: "profile", label: "Profile", path: "/dashboard/profile", icon: PersonOutlineOutlinedIcon },
    ],
  },
];

function resolveActiveId(pathname) {
  if (pathname === "/dashboard") return "overview";
  if (pathname.startsWith("/dashboard/ready-apps/installations")) return "my-ready-apps";
  if (pathname.startsWith("/dashboard/ready-apps")) return "ready-apps";
  if (pathname.startsWith("/dashboard/services")) return "services";
  if (pathname.startsWith("/dashboard/networks")) return "networks";
  if (pathname.startsWith("/dashboard/volumes")) return "volumes";
  if (pathname.startsWith("/dashboard/usage")) return "usage";
  if (pathname.startsWith("/dashboard/plans")) return "plans";
  if (pathname.startsWith("/dashboard/tickets")) return "tickets";
  if (pathname.startsWith("/dashboard/agents")) return "agents";
  if (pathname.startsWith("/dashboard/profile") || pathname === "/profile") return "profile";
  // legacy query tabs
  return "services";
}

function SidebarContent({ onNavigate }) {
  const theme = useTheme();
  const { t } = useLocale();
  const location = useLocation();
  const navigate = useNavigate();
  const activeId = resolveActiveId(location.pathname);

  const go = (path) => {
    navigate(path);
    onNavigate?.();
  };

  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        py: 1.25,
        px: 1,
      }}
    >
      {NAV_ITEMS.map((group, gi) => (
        <Box key={group.group} sx={{ mb: gi < NAV_ITEMS.length - 1 ? 1.25 : 0 }}>
          <Typography
            sx={{
              px: 1.25,
              pt: gi === 0 ? 0.5 : 1,
              pb: 0.75,
              fontSize: 10.5,
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "text.secondary",
            }}
          >
            {t(group.group)}
          </Typography>
          <List disablePadding dense>
            {group.items.map(({ id, label, path, icon: Icon }) => {
              const selected = activeId === id;
              return (
                <ListItemButton
                  key={id}
                  selected={selected}
                  onClick={() => go(path)}
                  sx={{
                    mb: 0.35,
                    borderRadius: 2,
                    minHeight: 40,
                    px: 1.25,
                    "&.Mui-selected": {
                      bgcolor: alpha(
                        theme.palette.primary.main,
                        theme.palette.mode === "dark" ? 0.18 : 0.1
                      ),
                      color: "text.primary",
                      "&:hover": {
                        bgcolor: alpha(
                          theme.palette.primary.main,
                          theme.palette.mode === "dark" ? 0.24 : 0.14
                        ),
                      },
                    },
                    "&:hover": {
                      bgcolor: alpha(
                        theme.palette.text.primary,
                        theme.palette.mode === "dark" ? 0.06 : 0.04
                      ),
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 36, color: selected ? "primary.main" : "text.secondary" }}>
                    <Icon sx={{ fontSize: 20 }} />
                  </ListItemIcon>
                  <ListItemText
                    primary={t(label)}
                    primaryTypographyProps={{
                      fontWeight: selected ? 800 : 650,
                      fontSize: 13.5,
                    }}
                  />
                </ListItemButton>
              );
            })}
          </List>
          {gi < NAV_ITEMS.length - 1 && (
            <Divider sx={{ mt: 1.25, mx: 0.5, borderColor: alpha(theme.palette.divider, 0.8) }} />
          )}
        </Box>
      ))}
      <Box sx={{ mt: "auto", px: 0.4, pt: 1.4 }}>
        <Button
          fullWidth
          size="small"
          variant="outlined"
          startIcon={<AutoAwesomeOutlinedIcon />}
          onClick={() => go("/dashboard/v1")}
          sx={{ minHeight: 38, borderRadius: 2, fontWeight: 800, fontSize: 11.5 }}
        >
          {t("Explore V1 workspace")}
        </Button>
      </Box>
    </Box>
  );
}

/**
 * Permanent sidebar on md+, temporary drawer on mobile.
 */
export default function DashboardSidebar({ mobileOpen, onClose, desktopOverlay = false }) {
  const theme = useTheme();
  const { t } = useLocale();

  const paperSx = {
    width: SIDEBAR_WIDTH,
    boxSizing: "border-box",
    borderRight: "1px solid",
    borderColor: alpha(theme.palette.divider, 0.95),
    bgcolor: alpha(
      theme.palette.background.paper,
      theme.palette.mode === "dark" ? 0.92 : 0.96
    ),
    backdropFilter: "blur(16px)",
  };

  return (
    <>
      {/* Mobile drawer */}
      <Drawer
        variant="temporary"
        open={Boolean(mobileOpen)}
        onClose={onClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: "block", md: "none" },
          "& .MuiDrawer-paper": {
            ...paperSx,
            top: 0,
            height: "100%",
          },
        }}
      >
        <Box
          sx={{
            minHeight: 56,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: 2,
            borderBottom: "1px solid",
            borderColor: "divider",
            fontWeight: 850,
            fontSize: 14,
          }}
        >
          {t("Menu")}
          <IconButton
            size="small"
            aria-label={t("Close dashboard menu")}
            onClick={onClose}
            sx={{ borderRadius: 1.5 }}
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Box>
        <SidebarContent onNavigate={onClose} />
      </Drawer>

      {/* Permanent on Dashboard; temporary animated drawer on Service Detail desktop. */}
      <Drawer
        variant={desktopOverlay ? "temporary" : "permanent"}
        anchor="left"
        open={desktopOverlay ? Boolean(mobileOpen) : true}
        onClose={desktopOverlay ? onClose : undefined}
        ModalProps={desktopOverlay ? { keepMounted: true } : undefined}
        sx={{
          display: { xs: "none", md: "block" },
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            ...paperSx,
            position: desktopOverlay ? "fixed" : "relative",
            top: desktopOverlay ? 0 : undefined,
            height: desktopOverlay ? "100dvh" : "100%",
            border: "none",
            borderRight: "1px solid",
            borderColor: alpha(theme.palette.divider, 0.95),
          },
        }}
      >
        <SidebarContent />
      </Drawer>
    </>
  );
}

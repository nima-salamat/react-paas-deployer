import React from "react";
import { Box, Paper, Stack } from "@mui/material";
import DeploymentPathSwitcher from "./DeploymentPathSwitcher.jsx";

/**
 * Shared, compact control bar for the two deployment paths.
 * Keep the choice visible without giving it its own oversized hero section.
 */
export default function DeploymentWorkspaceBar({ value, children }) {
  return (
    <Paper
      className="dashboard-page-toolbar"
      variant="outlined"
      sx={{
        minWidth: 0,
        p: { xs: 1.15, sm: 1.15 },
        borderRadius: "14px",
        bgcolor: "background.paper",
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "stretch", sm: "center" }}
        justifyContent="space-between"
        gap={{ xs: 0.9, sm: 1 }}
      >
        <DeploymentPathSwitcher value={value} fullWidth />
        {children ? (
          <Box
            sx={{
              minWidth: 0,
              width: { xs: "100%", sm: "auto" },
              ml: { sm: "auto" },
              display: "flex",
              justifyContent: { xs: "stretch", sm: "flex-end" },
              alignItems: "center",
            }}
          >
            {children}
          </Box>
        ) : null}
      </Stack>
    </Paper>
  );
}

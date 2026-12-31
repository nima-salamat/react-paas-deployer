import React from "react";
import { Outlet } from "react-router-dom";
import { Box } from "@mui/material";

export default function DeploymentStudio() {
  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <Outlet />
    </Box>
  );
}

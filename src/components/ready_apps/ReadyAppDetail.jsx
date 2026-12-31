import React, { useEffect, useState } from "react";
import TranslatedTextTree from "../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import {
  Alert,
  Box,
  Button,
  Card,
  Container,
  Link,
  Skeleton,
  Stack,
  Typography,
  Chip,
  Divider,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import LaunchRoundedIcon from "@mui/icons-material/LaunchRounded";
import apiRequest from "../customHooks/apiRequest";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ReadyAppWizard from "./ReadyAppWizard.jsx";
import NoGlowGlass from "../NoGlowGlass.jsx";
import ReadyAppBrandMark from "./ReadyAppBrandMark.jsx";
import PlatformIcon from "../plans/PlatformIcon.jsx";

const API_ROOT =
  "https://" +
  String(import.meta.env.VITE_API_BASE || "")
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
const CATALOG_ROOT = API_ROOT + "/api/application-catalog";

function AppLogo({ app, size = 58 }) {
  return (    <TranslatedTextTree>

    <Box
      sx={(theme) => ({
        width: size,
        height: size,
        borderRadius: 4,
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
        flexShrink: 0,
        position: "relative",
        background:
          theme.palette.mode === "dark"
            ? "linear-gradient(145deg, rgba(81,129,255,.26), rgba(126,87,255,.14))"
            : "linear-gradient(145deg, rgba(81,129,255,.10), rgba(126,87,255,.07))",
        border: "1px solid",
        borderColor: alpha(theme.palette.primary.main, 0.18),
      })}
    >
      <ReadyAppBrandMark app={app} size={size * 0.68} />
    </Box>
    </TranslatedTextTree>
  );
}

export default function ReadyAppDetail() {
  const { t } = useLocale();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isPlanCatalog = location.pathname.startsWith("/dashboard/v1/plans/catalog");
  const selectedPlanId = new URLSearchParams(location.search).get("plan") || "";
  const catalogBase = isPlanCatalog
    ? "/dashboard/v1/plans/catalog"
    : location.pathname.startsWith("/dashboard/v1")
      ? "/dashboard/v1/ready-apps"
      : "/dashboard/ready-apps";
  const catalogReturn = catalogBase + location.search;
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const response = await apiRequest({
          method: "GET",
          url: CATALOG_ROOT + "/apps/" + encodeURIComponent(id) + "/",
        });
        if (!mounted) return;
        setApp(response.data);
      } catch (err) {
        if (!mounted) return;
        setError(
          String(
            err?.response?.data?.detail ||
              err?.response?.data?.error ||
              "Couldn't load this app."
          )
        );
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
        <Skeleton variant="rounded" width={120} height={28} />
        <Card variant="outlined" sx={{ mt: 2.5, borderRadius: 5, p: { xs: 2.5, md: 4 } }}>
          <Stack spacing={2}>
            <Skeleton variant="rounded" width={84} height={84} />
            <Skeleton variant="rounded" width="34%" height={40} />
            <Skeleton variant="rounded" width="68%" height={20} />
          </Stack>
        </Card>
      </Container>
    );
  }

  if (error || !app) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Button
          startIcon={<ArrowBackRoundedIcon />}
          onClick={() => navigate(catalogReturn)}
        >
          {isPlanCatalog ? "Ready App catalog" : "App Library"}
        </Button>
        <Alert severity="error" sx={{ mt: 2, borderRadius: 2.5 }}>
          {error || "Application not found."}
        </Alert>
      </Container>
    );
  }

  const variant =
    app.variants?.find((item) => item.availability === "supported") ||
    app.variants?.[0];
  const components = app.managed_components || [];

  return (
    <TranslatedTextTree>
      <>
        <Container maxWidth="lg" sx={{ py: { xs: 1.75, md: 3 } }}>
          <Stack spacing={1.5}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <Button
                size="small"
                startIcon={<ArrowBackRoundedIcon />}
                onClick={() => navigate(catalogReturn)}
                sx={{ flexShrink: 0, fontWeight: 800 }}
              >
                {isPlanCatalog ? "Ready App catalog" : "App Library"}
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ ml: "auto", fontWeight: 800, letterSpacing: ".06em" }}>
                {t("App overview")}
              </Typography>
            </Stack>

            <NoGlowGlass
              data-ready-app-overview="true"
              style={{ borderRadius: 20 }}
            >
              <Box sx={{ p: { xs: 1.75, sm: 2.25, md: 3 } }}>
                <Stack spacing={{ xs: 2, md: 2.5 }}>
                  <Stack
                    direction={{ xs: "column", md: "row" }}
                    alignItems={{ xs: "stretch", md: "center" }}
                    spacing={{ xs: 1.6, md: 2 }}
                  >
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                      <AppLogo app={app} size={58} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          component="h1"
                          sx={{
                            fontSize: { xs: 23, sm: 27, md: 32 },
                            lineHeight: 1.12,
                            fontWeight: 900,
                            letterSpacing: "-.035em",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {app.name}
                        </Typography>
                        <Stack direction="row" spacing={0.7} useFlexGap flexWrap="wrap" sx={{ mt: 0.8 }}>
                          <Chip size="small" label={t(app.category || "Other")} />
                          {app.software_version ? (
                            <Chip size="small" variant="outlined" label={"v" + app.software_version} />
                          ) : null}
                          {variant?.availability ? (
                            <Chip
                              size="small"
                              color={variant.availability === "supported" ? "success" : "warning"}
                              variant="outlined"
                              label={t(variant.availability === "supported" ? "Available to deploy" : "Unavailable")}
                            />
                          ) : null}
                        </Stack>
                      </Box>
                    </Stack>

                    <Button
                      variant="contained"
                      size="medium"
                      endIcon={<ArrowForwardRoundedIcon />}
                      onClick={() => setWizardOpen(true)}
                      disabled={!variant || variant.availability !== "supported"}
                      sx={{
                        minWidth: { xs: "100%", md: 154 },
                        alignSelf: { xs: "stretch", md: "center" },
                        borderRadius: 2,
                        px: 2,
                        py: 1.05,
                        fontWeight: 850,
                        flexShrink: 0,
                      }}
                    >
                      Install
                    </Button>
                  </Stack>

                  <Typography color="text.secondary" sx={{ maxWidth: 860, lineHeight: 1.65, fontSize: { xs: 13.5, sm: 14 } }}>
                    {t(app.description || "A curated app, ready to deploy.")}
                  </Typography>

                  <Divider />

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.55fr) minmax(220px, .85fr)" },
                      columnGap: { xs: 2, md: 3.5 },
                      rowGap: 2.5,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 900, mb: 1.1 }}>
                        {t("Included components")}
                      </Typography>
                      {components.length ? (
                        <Box
                          sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
                            columnGap: 2,
                          }}
                        >
                          {components.map((component, index) => (
                            <Stack
                              key={component.id || component.key || component.label || index}
                              direction="row"
                              spacing={1}
                              alignItems="center"
                              sx={{
                                minWidth: 0,
                                py: 1.05,
                                borderBottom: "1px solid",
                                borderColor: "divider",
                              }}
                            >
                              <Box sx={{ width: 30, height: 30, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 1.5, bgcolor: "action.hover" }}>
                                <PlatformIcon
                                  platformKey={component.id || component.key || component.label}
                                  label={component.label || component.role}
                                  size={18}
                                />
                              </Box>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" sx={{ fontWeight: 800, overflowWrap: "anywhere" }}>
                                  {component.label || component.key || component.id}
                                </Typography>
                                {component.role ? (
                                  <Typography variant="caption" color="text.secondary">
                                    {t(component.role)}
                                  </Typography>
                                ) : null}
                              </Box>
                            </Stack>
                          ))}
                        </Box>
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          {t("Managed runtime")}
                        </Typography>
                      )}
                    </Box>

                    <Stack spacing={1.2} sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 900 }}>
                        {t("App information")}
                      </Typography>
                      <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.7}>
                        <Chip size="small" variant="outlined" label={t(app.category || "Other")} />
                        {app.software_version ? (
                          <Chip size="small" variant="outlined" label={"v" + app.software_version} />
                        ) : null}
                        {variant?.name ? (
                          <Chip size="small" variant="outlined" label={t(variant.name)} />
                        ) : null}
                      </Stack>
                      {app.links?.documentation ? (
                        <Link
                          href={app.links.documentation}
                          target="_blank"
                          rel="noreferrer"
                          sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontWeight: 800, width: "fit-content" }}
                        >
                          {t("Documentation")}
                          <LaunchRoundedIcon sx={{ fontSize: 16 }} />
                        </Link>
                      ) : null}
                    </Stack>
                  </Box>
                </Stack>
              </Box>
            </NoGlowGlass>

            {variant && variant.availability !== "supported" ? (
              <Alert severity="warning" sx={{ borderRadius: 2 }}>
                {t(variant.unavailable_reason || "This app isn't available right now.")}
              </Alert>
            ) : null}
          </Stack>
        </Container>

        <ReadyAppWizard
          open={wizardOpen}
          app={app}
          initialPlanId={selectedPlanId}
          onClose={() => setWizardOpen(false)}
          onOpenInstallation={(installationId) => {
            setWizardOpen(false);
            navigate((location.pathname.startsWith("/dashboard/v1") ? "/dashboard/v1" : "/dashboard") + "/ready-apps/installations/" + installationId);
          }}
        />
      </>
    </TranslatedTextTree>
  );
}

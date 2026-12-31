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
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import LaunchRoundedIcon from "@mui/icons-material/LaunchRounded";
import apiRequest from "../customHooks/apiRequest";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ReadyAppWizard from "./ReadyAppWizard.jsx";
import ReadyAppBrandMark from "./ReadyAppBrandMark.jsx";
import PlatformIcon from "../plans/PlatformIcon.jsx";

const API_ROOT =
  "https://" +
  String(import.meta.env.VITE_API_BASE || "")
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
const CATALOG_ROOT = API_ROOT + "/api/application-catalog";

function AppLogo({ app, size = 84 }) {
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
        boxShadow: "0 18px 44px rgba(0,0,0,.10)",
      })}
    >
      <ReadyAppBrandMark app={app} size={size * 0.68} />
    </Box>
    </TranslatedTextTree>
  );
}

function Meta({ label, value }) {
  const { t } = useLocale();
  return (    <TranslatedTextTree>

    <Box>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ textTransform: "uppercase", letterSpacing: ".08em", fontWeight: 800 }}
      >
        {t(label)}
      </Typography>
      <Typography sx={{ mt: .2, fontWeight: 850 }}>{value || "—"}</Typography>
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

  if (isPlanCatalog && !selectedPlanId) {
    return (
      <Container maxWidth="md" sx={{ py: { xs: 2.5, md: 4 } }}>
        <Card variant="outlined" sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: 3 }}>
          <Stack spacing={1.1} alignItems="flex-start">
            <Typography variant="h6" fontWeight={900}>Choose a resource plan first</Typography>
            <Typography variant="body2" color="text.secondary">
              Select a Docker resource plan in Plans & deploy before opening a Ready App configuration.
            </Typography>
            <Button
              variant="contained"
              onClick={() => navigate("/dashboard/v1/plans?mode=ready")}
              sx={{ mt: 0.5, fontWeight: 850 }}
            >
              Choose plan
            </Button>
          </Stack>
        </Card>
      </Container>
    );
  }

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

  return (    <TranslatedTextTree>

    <>
      <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4.5 } }}>
        <Stack spacing={3}>
          <Button
            startIcon={<ArrowBackRoundedIcon />}
            onClick={() => navigate(catalogReturn)}
            sx={{ alignSelf: "flex-start", px: 0, fontWeight: 800 }}
          >
              {isPlanCatalog ? "Ready App catalog" : "App Library"}
          </Button>

          <Card
            variant="outlined"
            sx={(theme) => ({
              borderRadius: 5,
              overflow: "hidden",
              borderColor: alpha(theme.palette.divider, .85),
              background:
                theme.palette.mode === "dark"
                  ? "linear-gradient(145deg, rgba(16,29,53,.98), rgba(10,19,36,.98))"
                  : "linear-gradient(145deg, rgba(255,255,255,1), rgba(247,249,255,1))",
            })}
          >
            <Box sx={{ p: { xs: 2.5, md: 4 } }}>
              <Stack
                direction={{ xs: "column", md: "row" }}
                spacing={2.5}
                alignItems={{ xs: "flex-start", md: "center" }}
              >
                <AppLogo app={app} />

                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography
                      component="h1"
                      sx={{
                        fontSize: { xs: 31, md: 45 },
                        lineHeight: 1,
                        fontWeight: 950,
                        letterSpacing: "-.05em",
                      }}
                    >
                      {app.name}
                    </Typography>
                    {app.software_version && (
                      <Box
                        sx={{
                          px: 1,
                          py: .45,
                          borderRadius: 1.6,
                          bgcolor: "action.hover",
                          color: "text.secondary",
                          fontSize: 12,
                          fontWeight: 800,
                        }}
                      >
                        v{app.software_version}
                      </Box>
                    )}
                  </Stack>
                  <Typography color="text.secondary" sx={{ mt: 1.2, maxWidth: 680, lineHeight: 1.65 }}>
                    {t(app.description || "A curated app, ready to deploy.")}
                  </Typography>
                </Box>

                <Button
                  variant="contained"
                  size="large"
                  endIcon={<ArrowForwardRoundedIcon />}
                  onClick={() => setWizardOpen(true)}
                  disabled={!variant || variant.availability !== "supported"}
                  sx={{
                    minWidth: 150,
                    borderRadius: 2.4,
                    px: 2.2,
                    py: 1.2,
                    fontWeight: 900,
                    alignSelf: { xs: "stretch", md: "center" },
                  }}
                >
                  Install
                </Button>
              </Stack>
            </Box>
          </Card>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1.5fr 1fr" },
              gap: 2,
            }}
          >
            <Card variant="outlined" sx={{ borderRadius: 4, p: { xs: 2.2, md: 2.8 } }}>
              <Stack direction="row" spacing={1.1} alignItems="center">
                <ReadyAppBrandMark app={app} size={24} />
                <Typography sx={{ fontWeight: 900 }}>Included</Typography>
              </Stack>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))" },
                  gap: 1,
                  mt: 2,
                }}
              >
                {components.map((component) => (
                  <Box
                    key={component.label}
                    sx={{
                      p: 1.4,
                      borderRadius: 2.5,
                      bgcolor: "action.hover",
                    }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      <PlatformIcon
                        platformKey={component.id || component.key || component.label}
                        label={component.label || component.role}
                        size={19}
                      />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 850 }}>{component.label}</Typography>
                        {component.role && (
                          <Typography variant="caption" color="text.secondary">
                            {component.role ? t(component.role) : ""}
                          </Typography>
                        )}
                      </Box>
                    </Stack>
                  </Box>
                ))}
              </Box>

              {!components.length && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.4 }}>
                  Managed runtime.
                </Typography>
              )}
            </Card>

            <Card variant="outlined" sx={{ borderRadius: 4, p: { xs: 2.2, md: 2.8 } }}>
              <Typography sx={{ fontWeight: 900 }}>At a glance</Typography>
              <Stack direction="row" spacing={4} sx={{ mt: 2.2 }}>
                <Meta label="Category" value={t(app.category || "other")} />
                <Meta label="Version" value={app.software_version ? "v" + app.software_version : null} />
              </Stack>

              {app.links?.documentation && (
                <Link
                  href={app.links.documentation}
                  target="_blank"
                  rel="noreferrer"
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: .5,
                    mt: 2.4,
                    fontWeight: 800,
                  }}
                >
                  Documentation
                  <LaunchRoundedIcon sx={{ fontSize: 16 }} />
                </Link>
              )}
            </Card>
          </Box>

          {variant && variant.availability !== "supported" && (
            <Alert severity="warning" sx={{ borderRadius: 2.5 }}>
              {t(variant.unavailable_reason || "This app isn't available right now.")}
            </Alert>
          )}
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

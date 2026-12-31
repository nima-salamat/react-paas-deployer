/**
 * Services list page — modular entry.
 * Submodules live in ./services/
 */
import TranslatedTextTree from "../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import apiRequest from "../customHooks/apiRequest";

import ServiceItem from "./services/ServiceItem";
import ServiceEditDialog from "./services/ServiceEditDialog";
import ServiceDeleteDialog from "./services/ServiceDeleteDialog";
import ServicesToolbar from "./services/ServicesToolbar";
import ShareServiceDialog from "./services/ShareServiceDialog";
import {
  API_BASE,
  NETWORK_API_ROOT,
  VOLUME_API_ROOT,
  PLANS_API,
  SERVICE_ACTION_ROOT,
  SERVICE_API,
  SHARE_UNIFIED_URL,
  shareDetailUrl,
  shareLeaveUrl,
  getKey,
  friendlyError,
  extractList,
  buildUrl,
  resolveServiceKind,
  volumesAttachedToService,
  sameListById,
  clampPct,
} from "./services/helpers";

function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item != null ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });
  const setValue = useCallback(
    (value) => {
      setStoredValue((prev) => {
        const next = typeof value === "function" ? value(prev) : value;
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [key]
  );
  return [storedValue, setValue];
}

export default function ServicesListMui({
  apiUrl = "/services/service/",
  pageSize = 10,
  showSearch = true,
  extraQueryParams = {},
  onOpen = null,
}) {
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const dashboardBase = location.pathname.startsWith("/dashboard/v1") ? "/dashboard/v1" : "/dashboard";

  const extraQueryParamsStr = JSON.stringify(extraQueryParams);

  const [viewMode, setViewMode] = useLocalStorage("services_view_mode", "cards");
  const [autoRefresh, setAutoRefresh] = useLocalStorage(
    "services_auto_refresh",
    false
  );
  const [refreshInterval, setRefreshInterval] = useLocalStorage(
    "services_refresh_interval",
    5000
  );

  const [services, setServices] = useState([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [query, setQuery] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [servicesFetchError, setServicesFetchError] = useState(null);

  // Share scope: mine | shared_with_me | shared_by_me
  const [shareScope, setShareScope] = useState("mine");
  const [sharedWithMe, setSharedWithMe] = useState([]); // share rows
  const [sharedByMe, setSharedByMe] = useState([]); // share rows
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareTargetService, setShareTargetService] = useState(null);
  const [shareExisting, setShareExisting] = useState(null);
  const [messengerGroups, setMessengerGroups] = useState([]);

  const [planCache, setPlanCache] = useState({});
  const [networkCache, setNetworkCache] = useState({});
  const [statusMap, setStatusMap] = useState({});

  const [networks, setNetworks] = useState([]);
  const [networksLoading, setNetworksLoading] = useState(false);
  const [networksFetchError, setNetworksFetchError] = useState(null);
  const [volumes, setVolumes] = useState([]);
  const [volumesLoading, setVolumesLoading] = useState(false);

  const [actionLoading, setActionLoading] = useState(false);
  const [editingDraft, setEditingDraft] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteServiceLoading, setDeleteServiceLoading] = useState(false);
  const [deleteServiceError, setDeleteServiceError] = useState(null);
  const [plansForPlatform, setPlansForPlatform] = useState({});
  const [plansForPlatformErrors, setPlansForPlatformErrors] = useState({});
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);
  const [alertState, setAlertState] = useState(null);

  const mountedRef = useRef(true);
  const editingOpenRef = useRef(false);
  const plansForPlatformRef = useRef({});
  const volumesRef = useRef([]);
  const servicesRef = useRef([]);
  const statusBusyRef = useRef(false);
  const serviceFetchSeqRef = useRef(0);
  const shareFetchSeqRef = useRef(0);
  const unshareInFlightRef = useRef(new Set());
  const queryRef = useRef(query);

  useEffect(() => {
    mountedRef.current = true;
    // Warm ServiceDetail chunk while the user is browsing the list.
    import("../service_detail/ServiceDetail.jsx").catch(() => {});
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    editingOpenRef.current = Boolean(editingDraft);
  }, [editingDraft]);
  useEffect(() => {
    plansForPlatformRef.current = plansForPlatform;
  }, [plansForPlatform]);
  useEffect(() => {
    volumesRef.current = volumes;
  }, [volumes]);
  useEffect(() => {
    servicesRef.current = services;
  }, [services]);
  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  const showAlert = useCallback((severity, message) => {
    setAlertState({ severity, message });
  }, []);

  const handleAuthError = useCallback(
    (e) => {
      if (e?.response?.status === 401 || e?.response?.status === 403) {
        showAlert("error", "Not authenticated. Redirecting…");
        setAutoRefresh(false);
        setTimeout(() => {
          if (mountedRef.current) navigate("/signin_or_signup");
        }, 800);
        return true;
      }
      return false;
    },
    [navigate, showAlert, setAutoRefresh]
  );

  // ─── Services list ───────────────────────────────────────────────────────

  const fetchServices = useCallback(
    async (isBackground = false, overrides = {}) => {
      if (isBackground && editingOpenRef.current) return;
      const requestSeq = ++serviceFetchSeqRef.current;
      const effectivePage = Number(overrides.pageOverride ?? page) || 1;
      const effectiveQuery = overrides.queryOverride ?? query;

      if (!isBackground) {
        setLoading(effectivePage === 1);
        setLoadingMore(effectivePage > 1);
        setServicesFetchError(null);
      }
      try {
        const targetPage = isBackground ? 1 : effectivePage;
        const targetPageSize = isBackground
          ? Math.max(effectivePage * pageSize, pageSize)
          : pageSize;
        
        const params = JSON.parse(extraQueryParamsStr);
        const url = buildUrl(
          apiUrl,
          params,
          targetPage,
          targetPageSize,
          effectiveQuery
        );
        const res = await apiRequest({ method: "GET", url });
        if (!mountedRef.current || requestSeq !== serviceFetchSeqRef.current) return;

        const results = extractList(res.data);

        setServices((prev) => {
          if (!isBackground) {
            return effectivePage === 1
              ? results
              : [
                  ...prev,
                  ...results.filter((r) => !prev.some((p) => getKey(p) === getKey(r))),
                ];
          }
          const incomingIds = new Set(results.map(getKey));
          const previousById = new Map(prev.map((item) => [getKey(item), item]));
          const merged = results.map((item) => {
            const previous = previousById.get(getKey(item));
            return previous &&
              previous.name === item.name &&
              previous.status === item.status &&
              previous.plan === item.plan &&
              previous.network === item.network &&
              previous.created_at === item.created_at
              ? previous
              : previous
              ? { ...previous, ...item }
              : item;
          });
          prev.forEach((item) => {
            if (!incomingIds.has(getKey(item))) merged.push(item);
          });
          return merged;
        });

        setPlanCache((prev) => {
          let next = prev;
          for (const s of results) {
            if (s.plan && typeof s.plan === "object") {
              const id = s.plan.id ?? s.plan.pk;
              if (id != null && !prev[id]) {
                if (next === prev) next = { ...prev };
                next[id] = s.plan;
              }
            }
          }
          return next;
        });
        setNetworkCache((prev) => {
          let next = prev;
          for (const s of results) {
            if (s.network && typeof s.network === "object") {
              const id = s.network.id ?? s.network.pk;
              if (id != null && !prev[id]) {
                if (next === prev) next = { ...prev };
                next[id] = s.network;
              }
            }
          }
          return next;
        });

        if (!isBackground && requestSeq === serviceFetchSeqRef.current) setHasNext(Boolean(res.data?.next));
      } catch (e) {
        if (!mountedRef.current || requestSeq !== serviceFetchSeqRef.current) return;
        if (handleAuthError(e)) return;
        if (!isBackground) {
          if (e?.response?.status === 404) {
            setServices([]);
            setHasNext(false);
            setServicesFetchError(null);
          } else {
            setServicesFetchError(friendlyError(e, "Failed to load services."));
            if (effectivePage === 1) setServices([]);
            setHasNext(false);
          }
        }
      } finally {
        if (mountedRef.current && !isBackground && requestSeq === serviceFetchSeqRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [apiUrl, extraQueryParamsStr, page, pageSize, query, handleAuthError]
  );

  /** Live CPU/RAM via service_status (same API as ServiceDetail). */

  const fetchShares = useCallback(async (queryOverride) => {
    const requestSeq = ++shareFetchSeqRef.current;
    try {
      const params = new URLSearchParams();
      const q = String(
        queryOverride === undefined ? queryRef.current : queryOverride
      ).trim();
      if (q) params.set("q_search", q);
      const url = params.toString()
        ? SHARE_UNIFIED_URL + "?" + params.toString()
        : SHARE_UNIFIED_URL;
      const res = await apiRequest({ method: "GET", url });
      if (!mountedRef.current || requestSeq !== shareFetchSeqRef.current) return;
      const data = res?.data || {};
      const nextSharedWithMe = Array.isArray(data.shared_with_me) ? data.shared_with_me : [];
      const nextSharedByMe = Array.isArray(data.shared_by_me) ? data.shared_by_me : [];
      setSharedWithMe(nextSharedWithMe);
      setSharedByMe(nextSharedByMe);
      return {
        sharedWithMe: nextSharedWithMe,
        sharedByMe: nextSharedByMe,
      };
    } catch (e) {
      // A failed background refresh should not undo an optimistic unshare.
      if (requestSeq === shareFetchSeqRef.current) {
        console.warn("fetchShares failed", e);
      }
      return null;
    }
  }, []);

  const loadMessengerGroups = useCallback(async () => {
    try {
      // Best-effort: messenger conversations of type group
      const res = await apiRequest({
        method: "GET",
        url: `${API_BASE}/messenger/conversations/?page_size=50`,
      });
      const list = extractList(res?.data);
      setMessengerGroups(
        list
          .filter((c) => String(c.type || "").toLowerCase() === "group")
          .map((c) => ({
            id: c.id ?? c.pk ?? c.public_id,
            title: c.title || c.name || "Group",
          }))
      );
    } catch {
      setMessengerGroups([]);
    }
  }, []);

  const fetchStatusBatch = useCallback(async () => {
    if (editingOpenRef.current || statusBusyRef.current) return;
    const list = servicesRef.current || [];
    if (!list.length) return;
    statusBusyRef.current = true;
    try {
      // Limit concurrent status checks to avoid hammering API
      const slice = list.slice(0, 12);
      setStatusMap((prev) => {
        const next = { ...prev };
        slice.forEach((s) => {
          const sid = s.id ?? s.pk;
          if (sid != null) next[String(sid)] = { ...(prev[String(sid)] || {}), loading: true, error: false };
        });
        return next;
      });
      const entries = await Promise.all(
        slice.map(async (s) => {
          const sid = s.id ?? s.pk;
          if (sid == null) return null;
          try {
            const res = await apiRequest({
              method: "POST",
              url: `${API_BASE}/api/services/service_status/`,
              data: { service_id: sid },
            });
            if (res.status === 200 && res.data) {
              return [
                String(sid),
                {
                  running: Boolean(res.data.running),
                  cpu: clampPct(res.data.cpu),
                  ram: clampPct(res.data.ram),
                  loading: false,
                  error: false,
                },
              ];
            }
          } catch {
            return [String(sid), { running: null, cpu: null, ram: null, loading: false, error: true }];
          }
        })
      );
      if (!mountedRef.current) return;
      setStatusMap((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const entry of entries) {
          if (!entry) continue;
          const [id, val] = entry;
          const old = prev[id];
          const merged = {
            ...val,
            cpu: val.cpu ?? old?.cpu ?? null,
            ram: val.ram ?? old?.ram ?? null,
            running: val.running ?? old?.running ?? null,
          };
          if (
            !old ||
            old.cpu !== merged.cpu ||
            old.ram !== merged.ram ||
            old.running !== merged.running ||
            old.loading !== merged.loading ||
            old.error !== merged.error
          ) {
            next[id] = merged;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    } finally {
      statusBusyRef.current = false;
    }
  }, []);

  // ─── Networks / volumes (mount-once, no page-coupled refresh) ────────────

  const fetchNetworks = useCallback(
    async (opts = {}) => {
      const silent = Boolean(opts.silent);
      if (silent && editingOpenRef.current) return;
      if (!silent) {
        setNetworksLoading(true);
        setNetworksFetchError(null);
      }
      try {
        const res = await apiRequest({
          method: "GET",
          url: `${NETWORK_API_ROOT}?page_size=100`,
        });
        if (!mountedRef.current) return;
        const items = extractList(res.data);
        setNetworks((prev) =>
          sameListById(prev, items) ? prev : items
        );
      } catch (e) {
        if (!mountedRef.current) return;
        if (handleAuthError(e)) return;
        if (e?.response?.status === 404) {
          setNetworksFetchError(null);
        } else if (!silent) {
          setNetworksFetchError(friendlyError(e, "Failed to load networks."));
        }
      } finally {
        if (mountedRef.current && !silent) setNetworksLoading(false);
      }
    },
    [handleAuthError]
  );

  const fetchVolumes = useCallback(
    async (opts = {}) => {
      const silent = Boolean(opts.silent);
      if (silent && editingOpenRef.current) return;
      if (!silent) setVolumesLoading(true);
      try {
        const res = await apiRequest({
          method: "GET",
          url: `${VOLUME_API_ROOT}?page_size=100`,
        });
        if (!mountedRef.current) return;
        const items = extractList(res.data);
        setVolumes((prev) => (sameListById(prev, items) ? prev : items));
      } catch (e) {
        if (e?.response?.status !== 404) handleAuthError(e);
        if (mountedRef.current && !silent) setVolumes([]);
      } finally {
        if (mountedRef.current && !silent) setVolumesLoading(false);
      }
    },
    [handleAuthError]
  );

  useEffect(() => {
    fetchServices(false);
    fetchShares();
  }, [fetchServices, fetchShares]);

  useEffect(() => {
    fetchNetworks({ silent: false });
    fetchVolumes({ silent: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-refresh services; status polled less often to avoid card blink
  useEffect(() => {
    if (!autoRefresh) return undefined;
    let statusTick = 0;
    const tick = async () => {
      if (editingOpenRef.current) return;
      await fetchServices(true);
      statusTick += 1;
      // status only every 2nd poll (or every poll if interval >= 10s)
      if (statusTick % 2 === 0 || Number(refreshInterval) >= 10000) {
        await fetchStatusBatch();
      }
    };
    const id = setInterval(
      tick,
      Math.max(3000, Number(refreshInterval) || 5000)
    );
    return () => clearInterval(id);
  }, [autoRefresh, refreshInterval, fetchServices, fetchStatusBatch]);

  // One status fetch after list first loads (not on every services change)
  const statusBootRef = useRef(false);
  useEffect(() => {
    if (statusBootRef.current) return;
    if (!services.length) return;
    statusBootRef.current = true;
    const t = setTimeout(() => {
      if (mountedRef.current && !editingOpenRef.current) fetchStatusBatch();
    }, 800);
    return () => clearTimeout(t);
  }, [services.length, fetchStatusBatch]);

  // ─── Plans for edit ──────────────────────────────────────────────────────

  const fetchPlansForPlatform = useCallback(
    async (platform) => {
      if (!platform) return [];
      if (plansForPlatformRef.current[platform]) {
        return plansForPlatformRef.current[platform];
      }
      try {
        let res;
        try {
          res = await apiRequest({
            method: "POST",
            url: `${PLANS_API}platforms/`,
            data: { platform },
          });
        } catch {
          res = await apiRequest({
            method: "GET",
            url: `${PLANS_API}?page_size=100`,
          });
        }
        let plans = extractList(res.data);
        if (!Array.isArray(plans)) {
          plans = Array.isArray(res.data) ? res.data : [];
        }
        plans = plans.filter(
          (p) =>
            !p.platform ||
            String(p.platform).toLowerCase() === String(platform).toLowerCase()
        );
        setPlansForPlatform((s) => {
          const next = { ...s, [platform]: plans };
          plansForPlatformRef.current = next;
          return next;
        });
        setPlansForPlatformErrors((s) => {
          const next = { ...s };
          delete next[platform];
          return next;
        });
        return plans;
      } catch (e) {
        if (e?.response?.status === 404) {
          setPlansForPlatform((s) => {
            const next = { ...s, [platform]: [] };
            plansForPlatformRef.current = next;
            return next;
          });
          return [];
        }
        handleAuthError(e);
        setPlansForPlatformErrors((s) => ({
          ...s,
          [platform]: friendlyError(e, "Failed to load plans."),
        }));
        return [];
      }
    },
    [handleAuthError]
  );

  // ─── Actions ─────────────────────────────────────────────────────────────

  const createNetworkInline = useCallback(
    async (name) => {
      try {
        const res = await apiRequest({
          method: "POST",
          url: NETWORK_API_ROOT,
          data: { name },
        });
        await fetchNetworks({ silent: false });
        showAlert("success", "Network created.");
        return res.data;
      } catch (e) {
        if (handleAuthError(e)) return null;
        showAlert("error", friendlyError(e, "Failed to create network."));
        return null;
      }
    },
    [fetchNetworks, handleAuthError, showAlert]
  );



  const toggleServiceStatus = useCallback(
    async (service, currentStatus) => {
      const serviceId = service.id ?? service.pk;
      const running = String(currentStatus || "").toLowerCase() === "running";
      const action = running ? "stop_service" : "start_service";

      setServices((prev) =>
        prev.map((s) =>
          String(s.id ?? s.pk) === String(serviceId)
            ? { ...s, status: "updating..." }
            : s
        )
      );

      try {
        await apiRequest({
          method: "POST",
          url: `${SERVICE_ACTION_ROOT}${action}/`,
          data: { service_id: serviceId },
        });
        setServices((prev) =>
          prev.map((s) =>
            String(s.id ?? s.pk) === String(serviceId)
              ? { ...s, status: running ? "stopping" : "queued" }
              : s
          )
        );
        showAlert("success", running ? t("Stop requested.") : t("Start requested."));
        setTimeout(() => {
          if (mountedRef.current && !editingOpenRef.current) {
            fetchServices(true);
            fetchStatusBatch();
          }
        }, 2000);
      } catch (e) {
        if (handleAuthError(e)) return;
        setServices((prev) =>
          prev.map((s) =>
            String(s.id ?? s.pk) === String(serviceId)
              ? { ...s, status: currentStatus }
              : s
          )
        );
        showAlert("error", friendlyError(e, "Failed to change status."));
      }
    },
    [handleAuthError, showAlert, fetchServices, fetchStatusBatch]
  );

  const deleteService = useCallback((serviceOrId) => {
    const target =
      serviceOrId && typeof serviceOrId === "object"
        ? serviceOrId
        : servicesRef.current.find(
            (s) => String(s.id ?? s.pk) === String(serviceOrId)
          ) || null;

    if (!target) return;
    setDeleteServiceError(null);
    setDeleteTarget(target);
  }, []);

  const confirmDeleteService = useCallback(async () => {
    const serviceId = deleteTarget?.id ?? deleteTarget?.pk;
    if (!serviceId) return;

    setDeleteServiceLoading(true);
    setDeleteServiceError(null);
    try {
      await apiRequest({
        method: "DELETE",
        url: `${SERVICE_API}${serviceId}/`,
      });
      setServices((prev) =>
        prev.filter((s) => String(s.id ?? s.pk) !== String(serviceId))
      );
      setDeleteTarget(null);
      showAlert("success", "Service deleted.");
    } catch (e) {
      if (handleAuthError(e)) return;
      setDeleteServiceError(friendlyError(e, "Failed to delete."));
    } finally {
      setDeleteServiceLoading(false);
    }
  }, [deleteTarget, handleAuthError, showAlert]);


  const handleOpen = useCallback(
    (s) => {
      if (typeof onOpen === "function") {
        onOpen(s);
        return;
      }
      const id = s.id ?? s.pk;
      // Warm the ServiceDetail chunk before navigation so the route opens faster.
      import("../service_detail/ServiceDetail.jsx").catch(() => {});
      navigate(`${dashboardBase}/services/${id}`, {
        state: { serviceSeed: s },
      });
    },
    [dashboardBase, navigate, onOpen]
  );

  const handlePrefetchService = useCallback((s) => {
    if (!s) return;
    // Prefetch route chunk on hover / focus so open feels instant.
    import("../service_detail/ServiceDetail.jsx").catch(() => {});
  }, []);

  const handleEdit = useCallback((s) => {
    const planIsObj = s.plan && typeof s.plan === "object";
    const netIsObj = s.network && typeof s.network === "object";
    const planId = planIsObj ? s.plan.id ?? s.plan.pk : s.plan;
    const networkId = netIsObj ? s.network.id ?? s.network.pk : s.network;
    const attached = volumesAttachedToService(
      volumesRef.current,
      s.id ?? s.pk
    );
    setEditingDraft({
      service: s,
      selectedNetwork: networkId ?? null,
      selectedPlanId: planId ?? null,
      selectedVolumeIds: attached,
      initialVolumeIds: attached.slice(),
    });
  }, []);

  const closeEdit = () => setEditingDraft(null);

  const saveEdit = async () => {
    if (!editingDraft) return;

    const svc = editingDraft.service;
    const serviceId = svc.id ?? svc.pk;
    const originalNetworkId =
      svc.network?.id ?? svc.network?.pk ?? svc.network ?? null;
    const originalPlanId =
      svc.plan?.id ?? svc.plan?.pk ?? svc.plan ?? null;
    const nextNetworkId = editingDraft.selectedNetwork ?? null;
    const nextPlanId = editingDraft.selectedPlanId
      ? String(editingDraft.selectedPlanId)
      : null;

    const desired = new Set(
      (editingDraft.selectedVolumeIds || []).map(String)
    );
    const initial = new Set(
      (editingDraft.initialVolumeIds || []).map(String)
    );

    const networkChanged =
      String(nextNetworkId ?? "") !== String(originalNetworkId ?? "");
    const planChanged =
      Boolean(nextPlanId) &&
      String(nextPlanId) !== String(originalPlanId ?? "");

    setActionLoading(true);
    let changed = false;

    try {
      if (networkChanged) {
        await apiRequest({
          method: "PATCH",
          url: `${SERVICE_API}${serviceId}/`,
          data: { network: nextNetworkId },
        });
        changed = true;

        const selectedNetwork = networks.find(
          (n) => String(n.id ?? n.pk) === String(nextNetworkId)
        );
        setEditingDraft((prev) =>
          prev
            ? {
                ...prev,
                service: {
                  ...prev.service,
                  network:
                    nextNetworkId == null
                      ? null
                      : selectedNetwork || nextNetworkId,
                },
              }
            : prev
        );
      }

      if (planChanged) {
        const currentPlan =
          svc.plan && typeof svc.plan === "object" ? svc.plan : null;
        const currentPlatform = String(
          currentPlan?.platform || svc.platform || ""
        ).toLowerCase();
        const availablePlans =
          plansForPlatformRef.current[currentPlatform] || [];
        const appliedPlan = availablePlans.find(
          (p) => String(p.id ?? p.pk) === String(nextPlanId)
        );

        const response = await apiRequest({
          method: "POST",
          url: `${PLANS_API}plans/${nextPlanId}/apply/`,
          data: {
            target_type: "service",
            target_id: serviceId,
            applyImmediately: false,
          },
        });

        if (
          response.status < 200 ||
          response.status >= 300 ||
          response.data?.result === "error"
        ) {
          throw new Error(
            response.data?.detail ||
              response.data?.error ||
              "Unable to apply plan."
          );
        }

        changed = true;
        setEditingDraft((prev) =>
          prev
            ? {
                ...prev,
                service: {
                  ...prev.service,
                  plan: appliedPlan || nextPlanId,
                },
              }
            : prev
        );
      }

      for (const vid of desired) {
        if (initial.has(vid)) continue;

        await apiRequest({
          method: "PATCH",
          url: `${VOLUME_API_ROOT}${vid}/`,
          data: { service: serviceId },
        });
        changed = true;
        setEditingDraft((prev) =>
          prev
            ? {
                ...prev,
                initialVolumeIds: Array.from(
                  new Set([
                    ...(prev.initialVolumeIds || []).map(String),
                    vid,
                  ])
                ),
              }
            : prev
        );
      }

      for (const vid of initial) {
        if (desired.has(vid)) continue;

        await apiRequest({
          method: "PATCH",
          url: `${VOLUME_API_ROOT}${vid}/`,
          data: { service: null },
        });
        changed = true;
        setEditingDraft((prev) =>
          prev
            ? {
                ...prev,
                initialVolumeIds: (prev.initialVolumeIds || []).filter(
                  (id) => String(id) !== vid
                ),
              }
            : prev
        );
      }

      await Promise.all([
        fetchVolumes({ silent: false }),
        fetchServices(true),
      ]);

      setEditingDraft(null);
      if (changed) showAlert("success", "Changes saved.");
    } catch (e) {
      if (!handleAuthError(e)) {
        showAlert(
          "error",
          friendlyError(
            e,
            "Some changes could not be saved. Review the selections and try again."
          )
        );
      }
    } finally {
      setActionLoading(false);
    }
  };


  // Map share rows → display services + meta for shared tabs
  const displayEntries = useMemo(() => {
    if (shareScope === "mine") {
      return services.map((s) => ({
        service: s,
        shareMeta: null,
      }));
    }
    const rows = shareScope === "shared_with_me" ? sharedWithMe : sharedByMe;
    return rows.map((share) => {
      const svc = (share.service && typeof share.service === "object") ? share.service : {};
      const service = {
        ...svc,
        id: svc.id || svc.pk || share.service_id,
        pk: svc.pk || svc.id || share.service_id,
        name: svc.name || share.service_name || share.service_id,
        status: svc.status || share.service_status || "unknown",
        plan: svc.plan || (share.service_platform || share.service_plan_type
          ? {
              platform: share.service_platform || svc.platform,
              plan_type: share.service_plan_type || svc.plan_type,
            }
          : svc.plan),
        platform: svc.platform || share.service_platform,
        plan_type: svc.plan_type || share.service_plan_type,
      };
      return {
        service,
        shareMeta: {
          shareId: share.id,
          isOwnerShare: shareScope === "shared_by_me",
          isReceived: shareScope === "shared_with_me",
          permissions: share.my_permissions || share.rules || {},
          label: shareScope === "shared_with_me" ? t("Shared with me") : t("I shared"),
          raw: share,
        },
      };
    });
  }, [shareScope, services, sharedWithMe, sharedByMe]);

  const filteredServices = useMemo(() => {
    const list = displayEntries;
    if (kindFilter === "all") return list;
    return list.filter(
      (entry) => resolveServiceKind(entry.service, planCache) === kindFilter
    );
  }, [displayEntries, kindFilter, planCache]);

  const kindCounts = useMemo(() => {
    let app = 0;
    let db = 0;
    const base = displayEntries.map((e) => e.service);
    for (const s of base) {
      const k = resolveServiceKind(s, planCache);
      if (k === "db") db += 1;
      else if (k === "app") app += 1;
    }
    return { app, db, all: base.length };
  }, [displayEntries, planCache]);

  const shareCounts = useMemo(
    () => ({
      mine: services.length,
      shared_with_me: sharedWithMe.length,
      shared_by_me: sharedByMe.length,
    }),
    [services.length, sharedWithMe.length, sharedByMe.length]
  );

  
  const handleRestart = useCallback(async (svc) => {
    const id = svc?.id ?? svc?.pk;
    if (!id) return;
    try {
      await apiRequest({
        method: "POST",
        url: `${SERVICE_ACTION_ROOT}restart_service/`,
        data: { service_id: id },
      });
      fetchServices(true);
      fetchShares?.();
    } catch (e) {
      console.error(e);
      showAlert?.(e?.response?.data?.detail || e?.message || "Restart failed", "error");
    }
  }, [fetchServices, fetchShares, showAlert]);

  const handleLeaveShare = useCallback(async (shareMeta) => {
    if (!shareMeta?.shareId) return;
    if (!shareMeta?.targetUserId) {
      showAlert?.(
        "For group shares, leave the messenger group to revoke access.",
        "info"
      );
      return;
    }
    try {
      await apiRequest({
        method: "POST",
        url: shareLeaveUrl(shareMeta.shareId),
      });
      fetchServices(true);
      fetchShares?.();
    } catch (e) {
      showAlert?.(e?.response?.data?.detail || e?.message || "Leave failed", "error");
    }
  }, [fetchServices, fetchShares, showAlert]);

  const openShareDialog = useCallback((service, existing = null) => {
    setShareTargetService(service);
    setShareExisting(existing);
    setShareDialogOpen(true);
    loadMessengerGroups();
  }, [loadMessengerGroups]);

  const handleUnshare = useCallback(
    async (shareMeta) => {
      const rawShareId = shareMeta?.shareId;
      if (!rawShareId) return;
      const shareId = String(rawShareId);
      if (unshareInFlightRef.current.has(shareId)) return;

      unshareInFlightRef.current.add(shareId);
      // Invalidate any older unified-list request before applying the mutation.
      shareFetchSeqRef.current += 1;
      try {
        await apiRequest({
          method: "DELETE",
          url: shareDetailUrl(shareId),
        });
        setSharedByMe((previous) =>
          previous.filter((share) => String(share.id) !== shareId)
        );
        setSharedWithMe((previous) =>
          previous.filter((share) => String(share.id) !== shareId)
        );
        await fetchShares(queryRef.current);
        showAlert("success", "Share removed.");
      } catch (e) {
        // The API can fail after the server has already committed the
        // deactivation (for example, a proxy/connection failure). Confirm the
        // authoritative active-share list before reporting the DELETE as failed.
        const refreshed = await fetchShares(queryRef.current);
        const stillShared = refreshed?.sharedByMe?.some(
          (share) => String(share.id) === shareId
        );
        if (refreshed && !stillShared) {
          showAlert("success", "Share removed.");
        } else {
          showAlert("error", friendlyError(e, "Could not unshare."));
        }
      } finally {
        unshareInFlightRef.current.delete(shareId);
      }
    },
    [fetchShares, showAlert]
  );

  return (    <TranslatedTextTree>

    <Container maxWidth="lg" sx={{ py: { xs: 1, sm: 1.75 } }}>
      <ServicesToolbar
        query={searchDraft}
        setQuery={setSearchDraft}
        onSearch={() => {
          const nextQuery = searchDraft.trim();
          setQuery(nextQuery);
          setPage(1);
          setServices([]);
          fetchServices(false, { pageOverride: 1, queryOverride: nextQuery });
          fetchShares(nextQuery);
        }}
        onClearSearch={() => {
          setSearchDraft("");
          setQuery("");
          setPage(1);
          setServices([]);
          fetchServices(false, { pageOverride: 1, queryOverride: "" });
          fetchShares("");
        }}
        viewMode={viewMode}
        setViewMode={setViewMode}
        kindFilter={kindFilter}
        setKindFilter={setKindFilter}
        kindCounts={kindCounts}
        autoRefresh={autoRefresh}
        setAutoRefresh={setAutoRefresh}
        refreshInterval={refreshInterval}
        setRefreshInterval={setRefreshInterval}
        onRefresh={() => {
          setPage(1);
          fetchServices(false, { pageOverride: 1 });
          fetchStatusBatch();
        }}
        refreshDisabled={loading || Boolean(editingDraft)}
        menuAnchorEl={menuAnchorEl}
        setMenuAnchorEl={setMenuAnchorEl}
        showSearch={showSearch}
        shareScope={shareScope}
        setShareScope={(scope) => {
          setShareScope(scope);
          setPage(1);
          if (scope !== "mine") fetchShares();
        }}
        shareCounts={shareCounts}
      />

      <Snackbar
        open={Boolean(alertState)}
        autoHideDuration={3500}
        onClose={() => setAlertState(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={alertState?.severity || "info"}
          onClose={() => setAlertState(null)}
          sx={{ width: "100%", borderRadius: "12px" }}
        >
          {alertState?.message}
        </Alert>
      </Snackbar>

      {loading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {servicesFetchError && !loading && (
        <Paper
          elevation={0}
          sx={{
            p: 3,
            mb: 3,
            borderRadius: "14px",
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Alert severity="error" sx={{ mb: 2, borderRadius: "12px" }}>
            {servicesFetchError}
          </Alert>
          <Button
            variant="contained"
            onClick={() => fetchServices(false)}
            sx={{ borderRadius: "9px", textTransform: "none", fontWeight: 700 }}
          >
            Retry
          </Button>
        </Paper>
      )}

      {!loading && !servicesFetchError && (
        <Box>
          {filteredServices.length === 0 ? (
            <Paper
              elevation={0}
              sx={{
                py: 6,
                textAlign: "center",
                borderRadius: "14px",
                border: "1px dashed",
                borderColor: "divider",
              }}
            >
              <Typography color="text.secondary">
                {displayEntries.length === 0
                  ? shareScope === "mine"
                    ? t("No services found.")
                    : t("No shared services.")
                  : t("No services match this filter.")}
              </Typography>
            </Paper>
          ) : viewMode === "rows" ? (
            <Stack>
              {filteredServices.map((entry) => {
                const s = entry.service;
                const shareMeta = entry.shareMeta;
                return (
                <ServiceItem
                  key={shareMeta?.shareId || getKey(s)}
                  s={s}
                  layout="row"
                  isReadOnly={false}
                  planCache={planCache}
                  networkCache={networkCache}
                  statusEntry={statusMap[getKey(s)] || null}
                  onToggleStatus={toggleServiceStatus}
                  onEdit={handleEdit}
                  onDelete={deleteService}
                  onOpen={handleOpen}
                  onPrefetch={handlePrefetchService}
                  shareMeta={shareMeta}
                  onShare={(svc) => openShareDialog(svc)}
                  onRestart={handleRestart}
                  onLeaveShare={handleLeaveShare}
                  onManageShare={(meta) =>
                    openShareDialog(s, meta?.raw || null)
                  }
                  onUnshare={handleUnshare}
                />
              );})}
            </Stack>
          ) : (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(2, minmax(0, 1fr))",
                  lg: "repeat(3, minmax(0, 1fr))",
                },
                gap: { xs: 1.5, sm: 2, md: 2.5 },
                width: "100%",
                maxWidth: { xs: 420, sm: "100%" },
                mx: "auto",
                alignItems: "stretch",
                justifyItems: "stretch",
              }}
            >
              {filteredServices.map((entry) => {
                const s = entry.service;
                const shareMeta = entry.shareMeta;
                return (
                <Box
                  key={shareMeta?.shareId || getKey(s)}
                  sx={{
                    display: "flex",
                    width: "100%",
                    minWidth: 0,
                  }}
                >
                  <ServiceItem
                    s={s}
                    layout="card"
                    isReadOnly={viewMode === "overview"}
                    planCache={planCache}
                    networkCache={networkCache}
                    statusEntry={statusMap[getKey(s)] || null}
                    onToggleStatus={toggleServiceStatus}
                    onEdit={handleEdit}
                    onDelete={deleteService}
                    onOpen={handleOpen}
                    onPrefetch={handlePrefetchService}
                    shareMeta={shareMeta}
                    onShare={(svc) => openShareDialog(svc)}
                    onRestart={handleRestart}
                    onLeaveShare={handleLeaveShare}
                    onManageShare={(meta) =>
                      openShareDialog(s, meta?.raw || null)
                    }
                    onUnshare={handleUnshare}
                  />
                </Box>
              );})}
            </Box>
          )}
        </Box>
      )}

      {hasNext && !loading && (
        <Box sx={{ textAlign: "center", mt: 3.5 }}>
          <Button
            variant="contained"
            onClick={() => setPage((p) => p + 1)}
            disabled={loadingMore}
            sx={{
              borderRadius: "9px",
              textTransform: "none",
              fontWeight: 700,
              px: 3,
            }}
          >
            {t(loadingMore ? "Loading…" : "Load more")}
          </Button>
        </Box>
      )}

      <ShareServiceDialog
        open={shareDialogOpen}
        onClose={() => {
          setShareDialogOpen(false);
          setShareTargetService(null);
          setShareExisting(null);
        }}
        service={shareTargetService}
        groups={messengerGroups}
        existingShare={shareExisting}
        onShared={() => {
          fetchShares();
          showAlert("success", "Share updated.");
        }}
      />
      <ServiceDeleteDialog
        open={Boolean(deleteTarget)}
        service={deleteTarget}
        loading={deleteServiceLoading}
        error={deleteServiceError}
        onClose={() => {
          if (!deleteServiceLoading) {
            setDeleteTarget(null);
            setDeleteServiceError(null);
          }
        }}
        onConfirm={confirmDeleteService}
      />
      <ServiceEditDialog
        open={Boolean(editingDraft)}
        draft={editingDraft}
        setDraft={setEditingDraft}
        onClose={closeEdit}
        onSave={saveEdit}
        saving={actionLoading}
        networks={networks}
        networksLoading={networksLoading}
        networksFetchError={networksFetchError}
        retryNetworks={() => fetchNetworks({ silent: false })}
        createNetworkInline={createNetworkInline}
        fetchPlansForPlatform={fetchPlansForPlatform}
        plansForPlatformErrors={plansForPlatformErrors}
        volumes={volumes}
        volumesLoading={volumesLoading}
        onVolumesChanged={() => fetchVolumes({ silent: false })}
      />
    </Container>
    </TranslatedTextTree>
  );
}
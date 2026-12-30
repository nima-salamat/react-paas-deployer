import React, { useCallback, useEffect, useMemo, useState } from "react";
import TranslatedTextTree from "../../../i18n/TranslatedTextTree.jsx";
import { useLocale } from "../../../i18n/LocaleProvider.jsx";
import {
  Alert, Box, Avatar, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, FormControl, FormControlLabel,
  Grid, IconButton, InputLabel, MenuItem, Pagination, Paper, Select, Stack,
  Switch, TextField, Tooltip, Typography, useMediaQuery, useTheme, Checkbox,
  Collapse,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import EditIcon from "@mui/icons-material/Edit";
import SearchIcon from "@mui/icons-material/Search";
import LockIcon from "@mui/icons-material/Lock";
import ShieldIcon from "@mui/icons-material/Shield";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import apiRequest from "../../customHooks/apiRequest";
import {
  adminUsersApi, adminUserBalanceApi, adminPermissionsUrl, getGroupedPermissions, hasAnyRule,
  canGrantRule, isSessionSuperuser, authMediaSrc,
} from "../adminUtils";
import { useToast } from "../components/ToastContext";
import ProfileImageManager from "../components/ProfileImageManager";
import AdminProfileView from "../components/AdminProfileView";
import MediaLightbox from "../components/MediaLightbox";
import { useNavigate } from "react-router-dom";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import DevicesOutlinedIcon from "@mui/icons-material/DevicesOutlined";
import AdminUserSessionsDialog from "../components/AdminUserSessionsDialog.jsx";
import { DryPanel } from "../components/DryTable";
import ResponsiveTable from "../components/ResponsiveTable.jsx";


const PAGE_SIZE = 20;

function adminApiErrorMessage(error, fallback) {
  const data = error?.response?.data;
  for (const value of [data?.message, data?.detail, data?.error]) {
    if (typeof value === "string" && value.trim()) return value;
  }
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const fields = Object.entries(data)
      .filter(([key]) => !["success", "status", "code"].includes(key))
      .map(([key, value]) => {
        const message = Array.isArray(value)
          ? value.filter((item) => typeof item === "string").join(" ")
          : typeof value === "string"
            ? value
            : Array.isArray(value?.non_field_errors)
              ? value.non_field_errors.join(" ")
              : "";
        return message ? key + ": " + message : "";
      })
      .filter(Boolean);
    if (fields.length) return fields.join(" · ");
  }
  if (error?.response?.status === 403) {
    return "You do not have permission for this action. Check your Users permissions.";
  }
  return fallback;
}

export default function UsersPanel({ setToast: setToastProp }) {
  const { t } = useLocale();
  const pushToast = useToast();
  const setToast = setToastProp || pushToast;
  const [users, setUsers] = useState([]);
  const [userCount, setUserCount] = useState(0);
  const [userPage, setUserPage] = useState(1);
  const [userSearch, setUserSearch] = useState("");
  const [userStaffOnly, setUserStaffOnly] = useState("");
  const [userActive, setUserActive] = useState("");
  const [userLoading, setUserLoading] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [, setPermCatalog] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newUser, setNewUser] = useState({ username: "", email: "", password: "", is_staff: false });
  const [deleting, setDeleting] = useState(null);
  const [sessionUser, setSessionUser] = useState(null);
  const [creditUser, setCreditUser] = useState(null);
  const [creditBalance, setCreditBalance] = useState("0");
  const [creditReason, setCreditReason] = useState("");
  const [creditHistory, setCreditHistory] = useState([]);
  const [creditSaving, setCreditSaving] = useState(false);

  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));

  const canManage = hasAnyRule("users.manage");
  const canCreate = canManage || hasAnyRule("users.create");
  const canManageRules = hasAnyRule("users.manage_rules");
  const canBrowseUsers = hasAnyRule("users.view") || canManage || canManageRules;
  // Rules section visible if user can manage rules OR full manage
  const canEditRules = canManage || canManageRules;
  const canDelete = canManage;
  const canViewSessions = isSessionSuperuser() || hasAnyRule("auth_sessions.view") || hasAnyRule("auth_sessions.manage");
  const canManageSessions = isSessionSuperuser() || hasAnyRule("auth_sessions.manage");
  const isSuperuser = isSessionSuperuser();
  const navigate = useNavigate();

  const loadUsers = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setUserLoading(true);
    try {
      const params = { page: userPage, page_size: PAGE_SIZE };
      if (userSearch) params.search = userSearch;
      if (userStaffOnly !== "") params.is_staff = userStaffOnly;
      if (userActive !== "") params.is_active = userActive;
      const res = await apiRequest({ method: "GET", url: adminUsersApi(), params });
      const data = res.data;
      setUsers(data.results || data.data?.results || []);
      setUserCount(typeof data.count === "number" ? data.count : (data.results || []).length);
    } catch (e) {
      if (!silent) {
        setUsers([]);
        setToast?.(e?.response?.data?.message || e?.response?.data?.detail || "Cannot load users");
      }
    } finally {
      if (!silent) setUserLoading(false);
    }
  }, [userPage, userSearch, userStaffOnly, userActive, setToast]);

  const loadPerms = useCallback(async () => {
    try {
      const res = await apiRequest({ method: "GET", url: adminPermissionsUrl() });
      const d = res.data?.data || res.data || {};
      setPermCatalog(d?.permissions || []);
    } catch {
      setPermCatalog([]); // fallback to defaults baked into adminUtils
    }
  }, []);

  useEffect(() => { if (canBrowseUsers) loadUsers(); }, [loadUsers, canBrowseUsers]);
  useEffect(() => { if (canBrowseUsers) loadPerms(); }, [loadPerms, canBrowseUsers]);
  useEffect(() => {
    if (!canBrowseUsers) return undefined;
    const refreshQuietly = () => {
      if (document.visibilityState === "visible") void loadUsers({ silent: true });
    };
    const timer = window.setInterval(refreshQuietly, 60000);
    window.addEventListener("focus", refreshQuietly);
    window.addEventListener("balance-updated", refreshQuietly);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshQuietly);
      window.removeEventListener("balance-updated", refreshQuietly);
    };
  }, [loadUsers, canBrowseUsers]);

  const pages = Math.max(1, Math.ceil((userCount || 0) / PAGE_SIZE));

  const saveUser = async () => {
    if (!editUser) return;
    const payload = {};

    // users.manage_rules by itself is deliberately a rules-only operation.
    if (canCreate) {
      payload.email = editUser.email || null;
      payload.is_active = editUser.is_active;
      if (editUser.password) payload.password = editUser.password;
    }
    if (canManage) {
      payload.username = editUser.username;
      payload.is_staff = editUser.is_staff;
      if (isSuperuser && editUser.is_superuser !== undefined) {
        payload.is_superuser = editUser.is_superuser;
      }
    }
    if ((canManage || canManageRules) && Array.isArray(editUser.rules)) {
      payload.rules = editUser.rules;
    }

    try {
      await apiRequest({
        method: "PATCH",
        url: adminUsersApi() + "/" + editUser.id + "/",
        data: payload,
      });
      setToast("User updated");
      setEditUser(null);
      loadUsers();
    } catch (e) {
      const forbidden = e?.response?.data?.forbidden;
      setToast?.(
        forbidden?.length
          ? "Cannot grant: " + forbidden.join(", ")
          : adminApiErrorMessage(e, "Update failed"),
      );
    }
  };

  const createUser = async () => {
    if (creatingUser || !newUser.username.trim()) return;
    setCreatingUser(true);
    try {
      const payload = {
        username: newUser.username.trim(),
        email: newUser.email.trim() || undefined,
        password: newUser.password || undefined,
      };
      if (canManage) payload.is_staff = newUser.is_staff;
      await apiRequest({ method: "POST", url: adminUsersApi(), data: payload });
      setToast("User created");
      setCreateOpen(false);
      setNewUser({ username: "", email: "", password: "", is_staff: false });
      if (canBrowseUsers) {
        if (userPage !== 1) setUserPage(1);
        else await loadUsers();
      }
    } catch (e) {
      setToast?.(adminApiErrorMessage(e, "Create failed"));
    } finally {
      setCreatingUser(false);
    }
  };

  const deactivateUser = async (id) => {
    if (!window.confirm("Deactivate this user? They will no longer be able to log in.")) return;
    setDeleting(id);
    try {
      await apiRequest({ method: "DELETE", url: `${adminUsersApi()}/${id}/` });
      setToast("User deactivated");
      loadUsers();
    } catch (e) {
      setToast(e?.response?.data?.message || e?.response?.data?.detail || "Failed");
    } finally {
      setDeleting(null);
    }
  };

  const toggleRule = (code, on) => {
    setEditUser((s) => {
      if (!s) return s;
      const set = new Set(s.rules || []);
      if (on) set.add(code); else set.delete(code);
      return { ...s, rules: Array.from(set) };
    });
  };

  const openCreditDialog = async (user) => {
    setCreditUser(user);
    setCreditBalance(String(user.balance ?? "0"));
    setCreditReason("");
    setCreditHistory([]);
    try {
      const response = await apiRequest({ method: "GET", url: adminUserBalanceApi(user.id) });
      const data = response.data?.data || response.data || {};
      setCreditBalance(String(data.balance ?? user.balance ?? "0"));
      setCreditHistory(Array.isArray(data.history) ? data.history : []);
    } catch (error) {
      setToast(adminApiErrorMessage(error, "Could not load balance history"));
    }
  };

  const saveCredit = async () => {
    if (!creditUser || creditSaving) return;
    const reason = creditReason.trim();
    const numericBalance = Number(creditBalance);
    if (!reason || !creditBalance.trim() || !Number.isFinite(numericBalance)) return;

    setCreditSaving(true);
    try {
      const response = await apiRequest({
        method: "POST",
        url: adminUserBalanceApi(creditUser.id),
        data: { balance: creditBalance, reason },
      });
      const data = response.data?.data || response.data || {};
      setToast(data.delta && Number(data.delta) < 0 ? "User credit decreased" : "User credit updated");
      setCreditUser(null);
      await loadUsers();
      window.dispatchEvent(new Event("balance-updated"));
    } catch (error) {
      setToast(adminApiErrorMessage(error, "Could not update user credit"));
    } finally {
      setCreditSaving(false);
    }
  };

  const goToUserChat = (username) => {
    // Open messenger in a new window/tab
    const url = `/messenger#u/${encodeURIComponent(username)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // ─── helpers for profile avatar in the table ───────────────────────────
  const profileThumb = (u) => {
    const ps = u?.profiles || [];
    if (ps.length === 0) {
      if (u?.avatar) return authMediaSrc(u.avatar);
      if (u?.image) return authMediaSrc(u.image);
      return null;
    }
    // prefer lowest order
    const sorted = [...ps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const img = sorted.find((p) => p.image)?.image || sorted[0]?.image;
    if (!img) return null;
    return authMediaSrc(img);
  };

  const [viewUser, setViewUser] = useState(null);
  const [lightbox, setLightbox] = useState(null); // { items, index }

  const grouped = useMemo(() => getGroupedPermissions(), []);

  return (    <TranslatedTextTree>

    <Stack spacing={2.5}>
      {/* Header */}
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} gap={1.5}>
        <Box>
          <Typography variant="h5" fontWeight={800}>Users &amp; access</Typography>
          <Typography variant="body2" color="text.secondary">
            {canManage
              ? "Manage accounts, staff flags, and permission rules"
              : canManageRules
              ? "Browse users and manage access rules only"
              : canCreate
                ? (canBrowseUsers
                  ? "Create and edit basic user accounts (rules and staff flag are read-only)"
                  : "Create basic accounts without browsing the existing user directory")
                : "Browse user accounts"}
          </Typography>
        </Box>
        {canCreate && (
          <Button variant="contained" startIcon={<PersonAddIcon />} onClick={() => setCreateOpen(true)}>
            New user
          </Button>
        )}
      </Stack>

      {canBrowseUsers ? (
        <>
        {/* Filter card */}
        <DryPanel sx={{ p: 2 }}>
          <Box className="admin-filter-grid">
            <TextField
              className="admin-filter-search"
              size="small"
              placeholder="Search username / email"
              value={userSearch}
              onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
              sx={{ flex: 1 }}
              InputProps={{
                startAdornment: <SearchIcon fontSize="small" sx={{ mr: 1, color: "text.secondary" }} />,
              }}
            />
            <FormControl size="small" fullWidth sx={{ minWidth: 0 }}>
              <Select aria-label="Account type" value={userStaffOnly} onChange={(e) => { setUserStaffOnly(e.target.value); setUserPage(1); }}>
                <MenuItem value="">All types</MenuItem>
                <MenuItem value="1">Staff</MenuItem>
                <MenuItem value="0">Users</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth sx={{ minWidth: 0 }}>
              <Select aria-label="Account status" value={userActive} onChange={(e) => { setUserActive(e.target.value); setUserPage(1); }}>
                <MenuItem value="">Any status</MenuItem>
                <MenuItem value="1">Active</MenuItem>
                <MenuItem value="0">Inactive</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </DryPanel>

        {/* Table */}
        <DryPanel sx={{ overflow: "hidden" }}>
          {userLoading ? (
            <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
          ) : (
            <ResponsiveTable
              rows={users}
              minWidth={920}
              emptyMessage="No users found"
              columns={[
                {
                  id: "username",
                  label: "User",
                  render: (user) => (
                    <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0 }}>
                      <Avatar
                        src={profileThumb(user) || undefined}
                        onClick={() => setViewUser(user)}
                        sx={{
                          width: 36,
                          height: 36,
                          flexShrink: 0,
                          bgcolor: "primary.main",
                          fontSize: 13,
                          fontWeight: 750,
                          cursor: "pointer",
                        }}
                      >
                        {(user.username || "?").charAt(0).toUpperCase()}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography fontWeight={700} fontSize={13.5} sx={{ overflowWrap: "anywhere" }}>
                          {user.username}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Joined {user.date_joined ? new Date(user.date_joined).toLocaleDateString() : "—"}
                        </Typography>
                      </Box>
                    </Stack>
                  ),
                },
                {
                  id: "email",
                  label: "Email",
                  render: (user) => (
                    <Typography variant="body2" sx={{ maxWidth: 220, overflowWrap: "anywhere" }}>
                      {user.email || "—"}
                    </Typography>
                  ),
                },
                {
                  id: "balance",
                  label: "Credit",
                  align: "right",
                  render: (user) => (
                    <Typography variant="body2" fontWeight={750} sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                      {Number(user.balance || 0).toLocaleString(undefined, { maximumFractionDigits: 3 })} Toman
                    </Typography>
                  ),
                },
                {
                  id: "flags",
                  label: "Account status",
                  render: (user) => (
                    <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
                      {user.is_superuser && (
                        <Tooltip title="Superuser — bypasses all permission checks">
                          <Chip size="small" color="error" icon={<ShieldIcon sx={{ fontSize: 13 }} />} label="super" />
                        </Tooltip>
                      )}
                      {user.is_staff && (
                        <Tooltip title="Staff">
                          <Chip size="small" color="primary" icon={<VerifiedUserIcon sx={{ fontSize: 13 }} />} label="staff" />
                        </Tooltip>
                      )}
                      {!user.is_active && <Chip size="small" label="inactive" />}
                      {user.is_active && !user.is_staff && !user.is_superuser && (
                        <Chip size="small" color="success" variant="outlined" label="active" />
                      )}
                    </Stack>
                  ),
                },
                {
                  id: "rules",
                  label: "Access rules",
                  render: (user) => (user.rules || []).length === 0 ? (
                    <Typography variant="caption" color="text.secondary">—</Typography>
                  ) : (
                    <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
                      {(user.rules || []).slice(0, 4).map((rule) => (
                        <Chip key={rule} size="small" variant="outlined" label={rule.split(".").pop()} />
                      ))}
                      {(user.rules || []).length > 4 && (
                        <Chip size="small" label={`+${user.rules.length - 4}`} />
                      )}
                    </Stack>
                  ),
                },
                {
                  id: "actions",
                  label: "Actions",
                  align: "right",
                  stopPropagation: true,
                  render: (user) => (
                    <Stack direction="row" justifyContent="flex-end" gap={0.5} flexWrap="wrap" useFlexGap>
                      <Tooltip title={`Open chat with ${user.username}`}>
                        <IconButton size="small" onClick={() => goToUserChat(user.username)}>
                          <ChatBubbleOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {canViewSessions && (
                        <Tooltip title="View active sessions">
                          <IconButton size="small" onClick={() => setSessionUser(user)}>
                            <DevicesOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {canManage && (
                        <Tooltip title="Adjust account credit">
                          <IconButton size="small" onClick={() => openCreditDialog(user)}>
                            <AccountBalanceWalletOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {(canCreate || canManageRules) && (
                        <Tooltip title="Edit user">
                          <IconButton size="small" onClick={() => setEditUser({ ...user, rules: user.rules || [], password: "" })}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {canDelete && user.id !== (editUser?.id || -1) && (
                        <Tooltip title="Deactivate">
                          <IconButton size="small" color="error" disabled={deleting === user.id} onClick={() => deactivateUser(user.id)}>
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  ),
                },
              ]}
            />
          )}
          {pages > 1 && (
            <Box display="flex" justifyContent="center" p={2}>
              <Pagination
                page={userPage}
                count={pages}
                onChange={(_, v) => setUserPage(v)}
                showFirstButton
                showLastButton
                color="primary"
                siblingCount={1}
                boundaryCount={1}
              />
            </Box>
          )}
        </DryPanel>
        </>
      ) : (
        <Alert severity="info" variant="outlined">
          This role can create basic user accounts, but it cannot browse existing users. Grant <code>users.view</code> separately if this operator should be able to view the user directory.
        </Alert>
      )}

      {/* Edit user dialog */}
      <Dialog open={Boolean(editUser)} onClose={() => setEditUser(null)} maxWidth="md" fullWidth fullScreen={!isDesktop}>
        <DialogTitle sx={{ pb: 1 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Box>
              <Typography component="div" variant="h6" fontWeight={800}>Edit user</Typography>
              <Typography variant="caption" color="text.secondary">@{editUser?.username}</Typography>
            </Box>
            {editUser?.is_superuser && <Chip size="small" color="error" icon={<ShieldIcon />} label="superuser" />}
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          {editUser && (
            <Stack gap={2.5}>
              {canCreate ? (
              <Grid container spacing={2}>
                {canManage && (
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Username"
                      size="small"
                      value={editUser.username || ""}
                      inputProps={{ maxLength: 32 }}
                      onChange={(e) => setEditUser((s) => ({ ...s, username: e.target.value }))}
                      helperText="Changing a username also changes how people address this account in chat."
                      fullWidth
                    />
                  </Grid>
                )}
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Email"
                    size="small"
                    value={editUser.email || ""}
                    onChange={(e) => setEditUser((s) => ({ ...s, email: e.target.value }))}
                    fullWidth
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="New password (leave blank to keep)"
                    size="small"
                    type="password"
                    value={editUser.password || ""}
                    onChange={(e) => setEditUser((s) => ({ ...s, password: e.target.value }))}
                    fullWidth
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <FormControlLabel
                    control={<Switch checked={!!editUser.is_active} onChange={(e) => setEditUser((s) => ({ ...s, is_active: e.target.checked }))} />}
                    label={<Stack><Typography variant="body2">Active</Typography><Typography variant="caption" color="text.secondary">Can log in</Typography></Stack>}
                  />
                </Grid>
                {canManage && (
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <FormControlLabel
                      control={<Switch checked={!!editUser.is_staff} onChange={(e) => setEditUser((s) => ({ ...s, is_staff: e.target.checked }))} />}
                      label={<Stack><Typography variant="body2">Staff</Typography><Typography variant="caption" color="text.secondary">Access admin</Typography></Stack>}
                    />
                  </Grid>
                )}
                {isSuperuser && (
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <FormControlLabel
                      control={<Switch checked={!!editUser.is_superuser} onChange={(e) => setEditUser((s) => ({ ...s, is_superuser: e.target.checked }))} />}
                      label={<Stack><Typography variant="body2">Superuser</Typography><Typography variant="caption" color="text.secondary">Bypass all checks</Typography></Stack>}
                    />
                  </Grid>
                )}
              </Grid>
              ) : (
                <Alert severity="info" variant="outlined">
                  This role can manage access rules only. Account details, password, account status and staff flags are read-only for your permission set.
                </Alert>
              )}

              {canEditRules ? (
                <Box>
                  <Typography variant="subtitle2" gutterBottom>Access rules</Typography>
                  <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
                    Rules you cannot grant (because you don't have them yourself) are disabled.
                    Superuser bypasses this restriction.
                    {!canManage && canManageRules && (
                      <> You have <code>users.manage_rules</code> only — you can edit rules but not other fields.</>
                    )}
                  </Typography>
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5, maxHeight: 320, overflow: "auto" }}>
                    <Stack gap={1.5}>
                      {grouped.map((group) => (
                        <Box key={t(group.group)}>
                          <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 1 }}>
                            {group.group}
                          </Typography>
                          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 0.5, mt: 0.5 }}>
                            {group.codes.map((code) => {
                              const allowed = canGrantRule(code);
                              const checked = (editUser.rules || []).includes(code);
                              return (
                                <FormControlLabel
                                  key={code}
                                  sx={{ m: 0, alignItems: "center", mr: 1 }}
                                  control={
                                    <Checkbox
                                      size="small"
                                      checked={checked}
                                      disabled={!allowed}
                                      onChange={(e) => toggleRule(code, e.target.checked)}
                                    />
                                  }
                                  label={
                                    <Stack direction="row" alignItems="center" gap={0.5}>
                                      <Typography variant="caption" fontFamily="monospace">{code}</Typography>
                                      {!allowed && <LockIcon sx={{ fontSize: 11, color: "text.disabled" }} />}
                                    </Stack>
                                  }
                                />
                              );
                            })}
                          </Box>
                        </Box>
                      ))}
                    </Stack>
                  </Paper>
                </Box>
              ) : (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 1.5, bgcolor: "action.hover" }}>
                  <Stack direction="row" gap={1.5} alignItems="flex-start">
                    <LockIcon color="action" sx={{ mt: 0.5 }} />
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        You have <code>users.create</code> but not <code>users.manage</code>
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        You can edit email, password, and active flag. The staff flag, superuser flag,
                        and permission rules are read-only for your role. Ask a superuser or someone
                        with <code>users.manage</code> to grant elevated permissions.
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>
              )}

              {/* Profile image manager — visible to users.create and above */}
              {(canCreate || canManage) && (
                <Box>
                  <Typography variant="subtitle2" gutterBottom>Profile photos</Typography>
                  <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
                    Add, remove, or drag to reorder the user's profile photos. Max 5 images.
                  </Typography>
                  <ProfileImageManager
                    userId={editUser.id}
                    disabled={!canCreate && !canManage}
                    onToast={setToast}
                    initial={editUser.profiles || []}
                    onChange={() => {
                      loadUsers();
                      // Notify admin shell to refresh "me" if editing self
                      try {
                        window.dispatchEvent(new CustomEvent("admin-profile-changed", {
                          detail: { userId: editUser.id },
                        }));
                      } catch { /* */ }
                    }}
                  />
                </Box>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setEditUser(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveUser}>Save changes</Button>
        </DialogActions>
      </Dialog>

      {/* Audited balance adjustment dialog */}
      <Dialog open={Boolean(creditUser)} onClose={() => { if (!creditSaving) setCreditUser(null); }} maxWidth="sm" fullWidth fullScreen={!isDesktop}>
        <DialogTitle>
          <Typography component="div" variant="h6" fontWeight={800}>Account credit</Typography>
          <Typography variant="caption" color="text.secondary">@{creditUser?.username}</Typography>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Alert severity="info">
              Set the new total balance. Entering a lower value deducts credit; every change is recorded with the administrator and reason.
            </Alert>
            <TextField
              label="New total balance (Toman)"
              type="number"
              size="small"
              value={creditBalance}
              inputProps={{ step: "0.001" }}
              onChange={(event) => setCreditBalance(event.target.value)}
              fullWidth
            />
            <TextField
              label="Reason (required)"
              size="small"
              value={creditReason}
              onChange={(event) => setCreditReason(event.target.value)}
              inputProps={{ maxLength: 500 }}
              multiline
              minRows={2}
              fullWidth
            />
            <Box>
              <Typography variant="subtitle2" fontWeight={800} gutterBottom>Recent admin adjustments</Typography>
              {creditHistory.length ? (
                <Stack divider={<Divider flexItem />} spacing={1}>
                  {creditHistory.slice(0, 8).map((entry) => (
                    <Box key={entry.id} sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1.5 }}>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography variant="body2" fontWeight={700} sx={{ overflowWrap: "anywhere" }}>{entry.reason}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {entry.actor || "Admin"} · {entry.created_at ? new Date(entry.created_at).toLocaleString() : "—"}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: "end", flexShrink: 0 }}>
                        <Typography variant="body2" fontWeight={850} color={Number(entry.delta) < 0 ? "error.main" : "success.main"} sx={{ fontVariantNumeric: "tabular-nums" }}>
                          {Number(entry.delta) > 0 ? "+" : ""}{Number(entry.delta || 0).toLocaleString(undefined, { maximumFractionDigits: 3 })}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Balance: {Number(entry.balance_after || 0).toLocaleString(undefined, { maximumFractionDigits: 3 })}
                        </Typography>
                      </Box>
                    </Box>
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">No manual balance adjustments yet.</Typography>
              )}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setCreditUser(null)} disabled={creditSaving}>Cancel</Button>
          <Button
            variant="contained"
            onClick={saveCredit}
            disabled={creditSaving || !creditReason.trim() || !creditBalance.trim() || !Number.isFinite(Number(creditBalance))}
          >
            {creditSaving ? "Saving…" : "Save balance"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Create user dialog */}
      <Dialog open={createOpen} onClose={() => { if (!creatingUser) setCreateOpen(false); }} maxWidth="xs" fullWidth fullScreen={!isDesktop}>
        <DialogTitle>Create user</DialogTitle>
        <DialogContent dividers>
          <Stack gap={2} mt={1}>
            <TextField
              size="small"
              label="Username"
              value={newUser.username}
              inputProps={{ maxLength: 32 }}
              onChange={(e) => setNewUser((s) => ({ ...s, username: e.target.value }))}
              required
              fullWidth
            />
            <TextField
              size="small"
              label="Email"
              type="email"
              value={newUser.email}
              helperText="Optional; must be unique when provided."
              onChange={(e) => setNewUser((s) => ({ ...s, email: e.target.value }))}
              fullWidth
            />
            <TextField
              size="small"
              type="password"
              label="Password"
              value={newUser.password}
              onChange={(e) => setNewUser((s) => ({ ...s, password: e.target.value }))}
              helperText="Optional; the configured login flow may establish credentials later."
              fullWidth
            />
            {canManage && (
              <FormControlLabel
                control={<Switch checked={!!newUser.is_staff} onChange={(e) => setNewUser((s) => ({ ...s, is_staff: e.target.checked }))} />}
                label="Staff"
              />
            )}
            {!canManage && (
              <Typography variant="caption" color="text.secondary">
                The new account will be a regular user (no staff flag).
                To create a staff account you need <code>users.manage</code>.
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setCreateOpen(false)} disabled={creatingUser}>Cancel</Button>
          <Button variant="contained" onClick={createUser} disabled={!newUser.username.trim() || creatingUser}>
            {creatingUser ? "Creating…" : "Create user"}
          </Button>
        </DialogActions>
      </Dialog>

      <AdminUserSessionsDialog
        open={Boolean(sessionUser)}
        user={sessionUser}
        canManage={canManageSessions}
        onClose={() => setSessionUser(null)}
        onToast={setToast}
      />

      <AdminProfileView
        open={Boolean(viewUser)}
        onClose={() => setViewUser(null)}
        user={viewUser}
      />

      <MediaLightbox
        open={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        items={lightbox?.items || []}
        index={lightbox?.index || 0}
        onIndexChange={(i) => setLightbox((prev) => (prev ? { ...prev, index: i } : null))}
      />
    </Stack>
    </TranslatedTextTree>
  );
}

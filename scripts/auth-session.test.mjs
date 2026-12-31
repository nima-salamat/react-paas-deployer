import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  clearStoredAuth,
  clearRememberedLoginIdentifier,
  decodeJwtPayload,
  expireStoredAuth,
  getAuthCacheScope,
  getSessionBoundAccessToken,
  readCachedNavbarState,
  writeCachedNavbarState,
  isAuthRoute,
  isSessionBoundToken,
  readLastLoginIdentifier,
  rememberLoginIdentifier,
} from "../src/components/customHooks/authSession.js";
import {
  readProfileCache,
  writeProfileCache,
} from "../src/components/profile/profileCache.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function encodeSegment(value) {
  return Buffer.from(JSON.stringify(value), "utf8")
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function fakeJwt(payload) {
  return `eyJhbGciOiJIUzI1NiJ9.${encodeSegment(payload)}.signature`;
}

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("session-bound token helper requires sid", () => {
  assert.equal(
    isSessionBoundToken(fakeJwt({ user_id: 1, sid: "session-123" })),
    true,
  );
  assert.equal(
    isSessionBoundToken(fakeJwt({ user_id: 1 })),
    false,
  );
  assert.equal(isSessionBoundToken("not-a-jwt"), false);
  assert.equal(decodeJwtPayload("not-a-jwt"), null);
});

test("session-bound helper preserves JWT payload semantics", () => {
  const token = fakeJwt({ user_id: 17, sid: "abc", exp: 123 });
  assert.deepEqual(decodeJwtPayload(token), {
    user_id: 17,
    sid: "abc",
    exp: 123,
  });
});


test("stored access helper clears and rejects a sessionless token", () => {
  const values = new Map([
    ["access", fakeJwt({ user_id: 1 })],
    ["refresh", "legacy-refresh"],
  ]);
  const storage = {
    getItem(key) {
      return values.get(key) || null;
    },
    removeItem(key) {
      values.delete(key);
    },
  };

  assert.equal(getSessionBoundAccessToken(storage), null);
  assert.equal(values.has("access"), false);
  assert.equal(values.has("refresh"), false);
});

test("logout storage helper clears both credentials", () => {
  const values = new Map([
    ["access", "old-access"],
    ["refresh", "old-refresh"],
    ["pd.matrix.secure-session.v2:1", JSON.stringify({ accessToken: "matrix-token" })],
    ["pd.matrix.device-id.v1:1", "PDDEVICE1234"],
    ["other", "preserve"],
  ]);
  const storage = {
    removeItem(key) {
      values.delete(key);
    },
  };

  clearStoredAuth(storage);

  assert.equal(values.has("access"), false);
  assert.equal(values.has("refresh"), false);
  assert.equal(values.get("other"), "preserve");
  clearStoredAuth(storage);
  assert.equal(values.has("access"), false);
  assert.equal(values.has("refresh"), false);
  assert.equal(values.has("pd.matrix.secure-session.v2:1"), true);
  assert.equal(values.has("pd.matrix.device-id.v1:1"), true);
});

test("expired Django credentials are cleared without deleting Matrix device state", () => {
  const values = new Map([
    ["access", fakeJwt({ user_id: 1, sid: "expired-session" })],
    ["refresh", "expired-refresh"],
    ["pd.matrix.secure-session.v2:1", JSON.stringify({ accessToken: "matrix-token" })],
    ["pd.matrix.device-id.v1:1", "PDDEVICE1234"],
    ["unrelated", "keep"],
  ]);
  const storage = {
    getItem(key) { return values.get(key) || null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };

  expireStoredAuth(storage, "refresh_token_rejected");

  assert.equal(values.has("access"), false);
  assert.equal(values.has("refresh"), false);
  assert.equal(values.has("pd.matrix.secure-session.v2:1"), true);
  assert.equal(values.has("pd.matrix.device-id.v1:1"), true);
  assert.equal(values.get("unrelated"), "keep");
});

test("remembered login identifier contains only allowed non-secret fields and can be cleared", () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.get(key) || null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
  rememberLoginIdentifier({
    username: "developer",
    email: "person@example.invalid",
    phone: "+49123456789",
    method: "email",
    password: "must-never-be-stored",
    code: "12345678",
  }, storage);

  assert.deepEqual(readLastLoginIdentifier(storage), {
    username: "developer",
    email: "person@example.invalid",
    phone: "+49123456789",
    method: "email",
  });
  rememberLoginIdentifier({ username: "developer", method: "username" }, storage);
  assert.equal(readLastLoginIdentifier(storage).method, "username");
  const remembered = JSON.parse(values.values().next().value);
  assert.equal(Object.hasOwn(remembered, "password"), false);
  assert.equal(Object.hasOwn(remembered, "code"), false);
  clearRememberedLoginIdentifier(storage);
  assert.equal(values.size, 0);
});

test("authentication route detection avoids redirect loops", () => {
  assert.equal(isAuthRoute("/signin_or_signup"), true);
  assert.equal(isAuthRoute("/signup"), true);
  assert.equal(isAuthRoute("/login/reset"), true);
  assert.equal(isAuthRoute("/dashboard/services"), false);
});

test("api request layer rejects sessionless credentials before network I/O", () => {
  const source = read("src/components/customHooks/apiRequest.jsx");
  assert.match(source, /getSessionBoundAccessToken\(localStorage\)/);
  assert.match(source, /function clearAuthAndRedirect\(reason = "refresh_rejected"\)/);
  assert.match(source, /expireStoredAuth\(localStorage/);
});

test("sign-in bootstrap clears sessionless stored credentials", () => {
  const source = read("src/components/signin_or_signup/signin_or_signup.jsx");
  assert.match(source, /isSessionBoundToken\(token\)/);
  assert.match(source, /clearAuthAndRedirect\(\);/);
});

test("messenger direct media auth rejects sessionless credentials", () => {
  const source = read("src/components/messenger/api.js");
  assert.match(source, /isSessionBoundToken\(token\)/);
  assert.match(source, /clearAuthAndRedirect\(\);/);
});

test("authenticated navbar renders only imported logout icon symbols", () => {
  const source = read("src/components/layout/Navbar.jsx");
  assert.match(source, /import LogoutOutlinedIcon from "@mui\/icons-material\/LogoutOutlined";/);
  assert.match(source, /<LogoutOutlinedIcon \/>/);
});

test("all browser websocket entry points enforce session-bound credentials", () => {
  const files = [
    "src/components/messenger/hooks/useMessengerWebSocket.js",
    "src/components/service_detail/hooks/useServiceLogs.js",
    "src/components/service_detail/hooks/useDeployLogs.js",
    "src/components/service_detail/components/ShellPanel.jsx",
    "src/components/tickets/TicketNotifyContext.jsx",
    "src/components/admin/hooks/useTicketWebSocket.js",
  ];

  for (const file of files) {
    const source = read(file);
    assert.match(source, /isSessionBoundToken/);
  }
});

test("browser websocket clients can recover a 4401 through refresh", () => {
  const files = [
    "src/components/messenger/hooks/useMessengerWebSocket.js",
    "src/components/service_detail/hooks/useServiceLogs.js",
    "src/components/service_detail/hooks/useDeployLogs.js",
    "src/components/service_detail/components/ShellPanel.jsx",
    "src/components/tickets/TicketNotifyContext.jsx",
    "src/components/admin/hooks/useTicketWebSocket.js",
  ];

  for (const file of files) {
    const source = read(file);
    assert.match(source, /refreshAccessToken/);
    if (file !== "src/components/tickets/TicketNotifyContext.jsx") {
      assert.match(source, /4401/);
    }
  }
});

test("browser websocket clients emit heartbeat pings where server revalidation is required", () => {
  const files = [
    "src/components/messenger/hooks/useMessengerWebSocket.js",
    "src/components/service_detail/hooks/useServiceLogs.js",
    "src/components/service_detail/hooks/useDeployLogs.js",
    "src/components/service_detail/components/ShellPanel.jsx",
    "src/components/tickets/TicketNotifyContext.jsx",
    "src/components/admin/hooks/useTicketWebSocket.js",
  ];

  for (const file of files) {
    const source = read(file);
    assert.match(source, /type:\s*["']ping["']/);
  }
});

test("shared session manager keeps the 2-hour policy contract visible to UI", () => {
  const source = read("src/components/security/SessionManager.jsx");
  assert.match(source, /minimum_age_seconds/);
  assert.match(source, /can_revoke_others/);
  assert.match(source, /session_too_new_for_management/);
});

test("shared session API exposes self and admin session operations", () => {
  const source = read("src/components/security/sessionApi.js");
  for (const symbol of [
    "fetchMySessions",
    "revokeMySession",
    "logoutAllMySessions",
    "fetchAdminUserSessions",
    "revokeAdminUserSession",
    "logoutAllAdminUserSessions",
  ]) {
    assert.match(source, new RegExp(`export (?:async )?function ${symbol}`));
  }
});

test("source uses session-bound helper: app login state", () => {
  const source = read("src/App.jsx");
  for (const pattern of ["getSessionBoundAccessToken"]) assert.match(source, new RegExp(pattern));
});

test("source uses session-bound helper: floating navigation auth state", () => {
  const source = read("src/components/layout/FloatingNav.jsx");
  for (const pattern of ["getSessionBoundAccessToken"]) assert.match(source, new RegExp(pattern));
});

test("source uses session-bound helper: profile provider auth state", () => {
  const source = read("src/components/profile/profileContext.jsx");
  for (const pattern of ["getSessionBoundAccessToken"]) assert.match(source, new RegExp(pattern));
});

test("source uses session-bound helper: messenger local identity", () => {
  const source = read("src/components/messenger/messengerUtils.js");
  for (const pattern of ["getSessionBoundAccessToken"]) assert.match(source, new RegExp(pattern));
});

test("source uses session-bound helper: ticket notification identity", () => {
  const source = read("src/components/tickets/TicketNotifyContext.jsx");
  for (const pattern of ["getSessionBoundAccessToken"]) assert.match(source, new RegExp(pattern));
});

test("home and dashboard account triggers share the same account menu", () => {
  const navbar = read("src/components/layout/Navbar.jsx");
  const dashboardNavbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const accountMenu = read("src/components/layout/AccountMenu.jsx");

  assert.match(navbar, /import AccountMenu from "\.\/AccountMenu\.jsx"/);
  assert.match(dashboardNavbar, /import AccountMenu from "\.\.\/layout\/AccountMenu\.jsx"/);
  assert.match(navbar, /<AccountMenu[\s\S]*profilePath="\/profile"/);
  assert.match(dashboardNavbar, /<AccountMenu[\s\S]*profilePath=\{dashboardBase \+ "\/profile"\}/);
  assert.ok(dashboardNavbar.includes('homePath="/"'));
  assert.match(accountMenu, /Profile/);
  assert.match(accountMenu, /Sign out/);
  assert.match(accountMenu, /Confirm logout/);
});


test("browser login payload includes persistent device metadata", () => {
  const identity = read("src/components/security/deviceIdentity.js");
  const signin = read("src/components/signin_or_signup/signin_or_signup.jsx");
  assert.match(identity, /paas_device_id/);
  assert.match(identity, /getDeviceAuthPayload/);
  assert.match(identity, /client_signature/);
  assert.match(identity, /client_metadata/);
  assert.ok(signin.includes("await getPayload()"));
  assert.match(signin, /getDeviceAuthPayload/);
});


test("session UIs render rich device details instead of unavailable placeholders", () => {
  const sessionUi = read("src/components/security/SessionManager.jsx");
  const adminUi = read("src/components/admin/components/AdminUserSessionsDialog.jsx");

  for (const source of [sessionUi, adminUi]) {
    assert.match(source, /browser/);
    assert.match(source, /browser_version/);
    assert.match(source, /device_model/);
    assert.match(source, /device_type/);
    assert.match(source, /last_ip/);
    assert.doesNotMatch(source, /Device details unavailable/);
  }
});


test("session activity heartbeat is visible-aware and server-timestamp driven", () => {
  const source = read("src/components/security/SessionActivityHeartbeat.jsx");
  const sessionUi = read("src/components/security/SessionManager.jsx");

  for (const marker of [
    "visibilityState",
    "/auth/api/sessions/activity/",
    "HEARTBEAT_MS = 30_000",
    "session-activity",
    "auth-changed",
  ]) {
    assert.ok(source.includes(marker), `Missing heartbeat contract marker: ${marker}`);
  }

  for (const marker of [
    "serverClockOffset",
    "server_now",
    "session-activity",
  ]) {
    assert.ok(sessionUi.includes(marker), `Missing session UI contract marker: ${marker}`);
  }
});

test("messenger read tracking flushes before chat switches and serializes list refreshes", () => {
  const messenger = read("src/components/messenger/MessengerApp.jsx");

  assert.match(messenger, /flushSeenReceiptsRef/);
  assert.ok(messenger.includes("Flush viewport reads before switching chats"));
  assert.ok(messenger.includes("flushSeenReceiptsRef.current(leavingId)"));
  assert.ok(messenger.includes("conversationRefreshSeqRef"));
  assert.ok(messenger.includes("serverReadAtRef"));
  assert.ok(messenger.includes("last_read_at"));
  assert.ok(messenger.includes("Only the newest silent response is allowed to mutate the list state"));
});

test("messenger confirmed uploads cannot disappear with the transient upload row", () => {
  const messenger = read("src/components/messenger/MessengerApp.jsx");

  assert.match(messenger, /upsertConfirmedMessage/);
  assert.match(messenger, /confirmedMessageId: created.id/);
  assert.match(
    messenger,
    /Remove the transient upload row only after that confirmed message is actually present/,
  );
});

test("recorded video messages do not perform a redundant second encoding pass", () => {
  const composer = read("src/components/messenger/components/MessageComposer.jsx");
  const start = composer.indexOf(`const filename = mode === "video"`);
  const end = composer.indexOf("    mediaRecorderRef.current = mr;", start);

  assert.ok(start >= 0 && end > start);
  const recordingFinalizeBlock = composer.slice(start, end);
  assert.doesNotMatch(recordingFinalizeBlock, /_messengerProcessing/);
  assert.doesNotMatch(recordingFinalizeBlock, /cropVideoMessageToSquare/);
  assert.ok(recordingFinalizeBlock.includes("flushSync(() => setFiles"));
});


test("automatic Django auth expiry preserves Matrix credentials while suspending runtime", () => {
  const authSource = read("src/components/customHooks/authSession.js");
  const requestSource = read("src/components/customHooks/apiRequest.jsx");
  const matrixSource = read("src/components/messenger/secure/MatrixSecureClient.js");
  const expiryHandler = matrixSource.slice(
    matrixSource.indexOf("function suspendMatrixRuntimeWhenDjangoAuthIsMissing"),
    matrixSource.indexOf("if (typeof window !== \"undefined\")", matrixSource.indexOf("function suspendMatrixRuntimeWhenDjangoAuthIsMissing")),
  );

  assert.match(requestSource, /function clearAuthAndRedirect\(reason = "refresh_rejected"\)\s*\{\s*expireStoredAuth\(localStorage, reason\);/);
  const clearAuthSource = authSource.slice(
    authSource.indexOf("export function clearStoredAuth"),
    authSource.indexOf("export function isAuthRoute"),
  );
  assert.ok(clearAuthSource.includes('storage?.removeItem?.("access")'));
  assert.ok(clearAuthSource.includes('storage?.removeItem?.("refresh")'));
  assert.match(expiryHandler, /shutdownSecureMatrixClient\(\);/);
  assert.doesNotMatch(expiryHandler, /clearStoredSession:\s*true/);
  assert.doesNotMatch(expiryHandler, /clearSession\(/);
});

test("manual logout invalidates Matrix and Django sessions before clearing local auth", () => {
  const logoutSource = read("src/components/customHooks/logout.js");
  const matrixSource = read("src/components/messenger/secure/MatrixSecureClient.js");
  const matrixLogout = matrixSource.slice(
    matrixSource.indexOf("export async function logoutSecureMatrixSession"),
    matrixSource.indexOf("/**", matrixSource.indexOf("export async function logoutSecureMatrixSession") + 1),
  );

  assert.ok(logoutSource.indexOf("matrixLogout = await logoutSecureMatrixSession()") < logoutSource.indexOf("await revokeMySession(sessionId)"));
  assert.ok(logoutSource.indexOf("await revokeMySession(sessionId)") < logoutSource.indexOf("clearStoredAuth(storage)"));
  assert.match(matrixLogout, /secure\/device-session\/logout/);
  assert.match(matrixLogout, /clearStoredSession:\s*true/);
  assert.doesNotMatch(matrixLogout, /forgetPersistentMatrixDeviceId/);
  assert.match(matrixSource, /stable device ID and IndexedDB crypto store are intentionally retained/i);
  assert.match(matrixLogout, /X-Matrix-Access-Token/);
  assert.match(matrixLogout, /X-Matrix-Device-ID/);
});

test("all manual logout entry points use the shared secure logout handler", () => {
  for (const file of [
    "src/components/layout/AccountMenu.jsx",
    "src/components/layout/FloatingNav.jsx",
    "src/components/admin/AdminDashboard.jsx",
    "src/components/security/SessionManager.jsx",
  ]) {
    const source = read(file);
    assert.match(source, /logoutCurrentBrowser/);
  }
});


test("auth expiry emits an in-place reauthentication event instead of redirecting", () => {
  const authSource = read("src/components/customHooks/authSession.js");
  const requestSource = read("src/components/customHooks/apiRequest.jsx");
  const dialogSource = read("src/components/security/SessionReauthenticationDialog.jsx");
  const appSource = read("src/App.jsx");

  assert.match(authSource, /window\.dispatchEvent\(new CustomEvent\("session-expired"/);
  assert.match(authSource, /SESSION_REAUTH_REQUIRED_KEY/);
  assert.doesNotMatch(authSource, /window\.location\.href\s*=/);
  assert.match(requestSource, /expireStoredAuth\(localStorage/);
  assert.match(dialogSource, /<SigninOrSignup[\s\S]*?reauthMode/);
  assert.match(dialogSource, /onAuthenticated=\{handleAuthenticated\}/);
  assert.match(dialogSource, /you will return to the page you were using/i);
  assert.match(appSource, /<SessionReauthenticationDialog \/>/);
});

test("reauthentication follows current backend methods and cannot create an account", () => {
  const signin = read("src/components/signin_or_signup/signin_or_signup.jsx");
  assert.ok(signin.includes("axios.get(`${BASE_URL}/settings/"));
  assert.match(signin, /base\.existing_account_only = true/);
  assert.match(signin, /reauthMode && step === "credentials" \? t\("Sign in again"\)/);
  assert.match(signin, /onAuthenticated\?\.\(\)/);
  assert.match(signin, /rememberLoginIdentifier/);
  assert.match(signin, /settings.allow_username && !settings.require_otp \? "username" : null/);
  assert.match(signin, /base.existing_account_only = true/);
  assert.match(signin, /if \(reauthMode && \(!settingsLoaded \|\| settingsError\)\)/);
  assert.match(signin, /setSettingsRetry/);
});

test("manual logout clears remembered identity while expiry preserves it", () => {
  const logout = read("src/components/customHooks/logout.js");
  const expiry = read("src/components/customHooks/authSession.js");
  assert.match(logout, /clearRememberedLoginIdentifier\(\)/);
  assert.match(logout, /recordAuthLifecycleEvent\("logout"/);
  const expireBlock = expiry.slice(
    expiry.indexOf("export function expireStoredAuth"),
    expiry.indexOf("export function isAuthRoute"),
  );
  assert.doesNotMatch(expireBlock, /clearRememberedLoginIdentifier/);
  assert.match(expireBlock, /clearStoredAuth\(storage\)/);
});


test("profile and navbar caches are scoped to the authenticated account", () => {
  const values = new Map([
    ["access", fakeJwt({ user_id: 17, sid: "session-a" })],
  ]);
  const storage = {
    getItem(key) { return values.get(key) || null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };

  const scope = getAuthCacheScope(storage);
  assert.equal(scope, "user:17");

  const previousProfiles = [{
    id: 3,
    username: "cached-user",
    image_url: "/media/avatar.png",
  }];
  assert.equal(writeProfileCache(scope, previousProfiles, storage), true);
  assert.deepEqual(readProfileCache(scope, storage), previousProfiles);
  assert.equal(values.get("paas.profile-cache.v1:user%3A17").includes("token="), false);

  assert.equal(writeCachedNavbarState(true, storage), true);
  assert.deepEqual(readCachedNavbarState(storage), { isStaff: true, scope: "user:17" });

  values.set("access", fakeJwt({ user_id: 29, sid: "session-b" }));
  assert.equal(getAuthCacheScope(storage), "user:29");
  assert.equal(readProfileCache(getAuthCacheScope(storage), storage), null);
  assert.equal(readCachedNavbarState(storage), null);
});

test("profile cache ignores malformed, stale-version and non-array payloads", () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.get(key) || null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
  const key = "paas.profile-cache.v1:user%3A17";

  values.set(key, "{broken");
  assert.equal(readProfileCache("user:17", storage), null);
  values.set(key, JSON.stringify({ version: 999, savedAt: Date.now(), profiles: [] }));
  assert.equal(readProfileCache("user:17", storage), null);
  values.set(key, JSON.stringify({ version: 1, savedAt: Date.now(), profiles: {} }));
  assert.equal(readProfileCache("user:17", storage), null);
});


test("home and dashboard navbars hydrate from the previous profile before refreshing", () => {
  const homeNavbar = read("src/components/layout/Navbar.jsx");
  const dashboardNavbar = read("src/components/dashboard/DashboardNavbar.jsx");
  const profileContext = read("src/components/profile/profileContext.jsx");
  const accountMenu = read("src/components/layout/AccountMenu.jsx");

  assert.match(homeNavbar, /useState\(readInitialNavbarState\)/);
  assert.match(homeNavbar, /useState\(initialAuthState\.loggedIn\)/);
  assert.match(homeNavbar, /useState\(initialAuthState\.isStaff\)/);
  assert.match(homeNavbar, /loggedIn \? \(/);
  assert.match(profileContext, /normalizeProfiles\(readProfileCache\(initialScope\) \|\| \[\]\)/);
  assert.match(profileContext, /writeProfileCache\(scope, list\)/);
  assert.match(profileContext, /activeScopeRef\.current === scope && getAuthCacheScope\(\) === scope/);
  assert.match(dashboardNavbar, /<AccountMenu/);
  assert.doesNotMatch(dashboardNavbar, /useProfiles\(\)/);
  assert.match(accountMenu, /useProfiles\(\)/);
  assert.match(accountMenu, /resolveProfileImageUrl\(currentProfile\)/);
});

test("explicit logout clears cached navbar role hints but keeps profile snapshots account-scoped", () => {
  const logout = read("src/components/customHooks/logout.js");
  const auth = read("src/components/customHooks/authSession.js");
  assert.match(logout, /clearCachedNavbarState\(storage\)/);
  assert.match(auth, /cached\?\.scope !== scope/);
  assert.match(auth, /export function getAuthCacheScope/);
});

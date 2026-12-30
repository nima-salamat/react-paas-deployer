/**
 * Service-sharing HTTP helpers.
 * apiHost is the backend origin (for example https://api.example.com).
 * The services app is mounted at /services/ and owns the nested services routes.
 */

function serviceShareUrl(apiHost, route) {
  const host = String(apiHost || "").replace(/\/+$/, "");
  return `${host}/services/services/${route}`;
}

export async function fetchUnifiedServices(apiHost, headers = {}) {
  const res = await fetch(serviceShareUrl(apiHost, "unified/"), {
    headers: { Accept: "application/json", ...headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.result === "error") {
    throw new Error(data.detail || "Failed to load services");
  }
  return data; // { mine, shared_with_me, shared_by_me }
}

export async function fetchSharedServices(apiHost, headers = {}, scope = "all") {
  const res = await fetch(
    `${serviceShareUrl(apiHost, "shared/")}?scope=${encodeURIComponent(scope)}`,
    { headers: { Accept: "application/json", ...headers } }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.result === "error") {
    throw new Error(data.detail || "Failed to load shared services");
  }
  return data.shares || [];
}

export async function createShare(apiHost, headers, payload) {
  const res = await fetch(serviceShareUrl(apiHost, "share/"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...headers,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.result === "error") {
    throw new Error(data.detail || "Share failed");
  }
  return data.share;
}

export async function updateShare(apiHost, headers, shareId, payload) {
  const res = await fetch(
    serviceShareUrl(apiHost, `shares/${encodeURIComponent(String(shareId))}/`),
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...headers,
      },
      body: JSON.stringify(payload),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.result === "error") {
    throw new Error(data.detail || "Update failed");
  }
  return data.share;
}

export async function unshare(apiHost, headers, shareId) {
  const res = await fetch(
    serviceShareUrl(apiHost, `shares/${encodeURIComponent(String(shareId))}/`),
    {
      method: "DELETE",
      headers: { Accept: "application/json", ...headers },
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.result === "error") {
    throw new Error(data.detail || "Unshare failed");
  }
  return data;
}

export async function fetchSharePermissions(apiHost, headers, shareId) {
  const res = await fetch(
    serviceShareUrl(apiHost, `shares/${encodeURIComponent(String(shareId))}/permissions/`),
    { headers: { Accept: "application/json", ...headers } }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.result === "error") {
    throw new Error(data.detail || "Failed to load permissions");
  }
  return data; // { permissions, is_owner, known_actions }
}

export async function fetchShareEvents(apiHost, headers, shareId) {
  const res = await fetch(
    serviceShareUrl(apiHost, `shares/${encodeURIComponent(String(shareId))}/events/`),
    { headers: { Accept: "application/json", ...headers } }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.result === "error") {
    throw new Error(data.detail || "Failed to load events");
  }
  return data.events || [];
}

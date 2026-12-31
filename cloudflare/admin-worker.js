const ALLOWED_ORIGIN = "https://mrrmano.github.io";
const CONTENTS_URL = "https://api.github.com/repos/mrrmano/mrrmano.github.io/contents/data/site-content.json";
const ADMIN_USER = "mrrmano";
const encoder = new TextEncoder();
const loginAttempts = new Map();

function corsHeaders(origin) {
  const headers = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400"
  };
  if (origin === ALLOWED_ORIGIN) headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN;
  return headers;
}
function json(data, status, origin) {
  const headers = corsHeaders(origin);
  headers["Content-Type"] = "application/json; charset=utf-8";
  headers["Cache-Control"] = "no-store";
  return new Response(JSON.stringify(data), { status: status || 200, headers });
}
function base64url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromBase64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "===".slice((normalized.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
async function hmac(value, secret) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}
function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}
async function issueToken(secret) {
  const payload = { sub: ADMIN_USER, exp: Math.floor(Date.now() / 1000) + 7200, nonce: crypto.randomUUID() };
  const encoded = base64url(encoder.encode(JSON.stringify(payload)));
  return encoded + "." + base64url(await hmac(encoded, secret));
}
async function verifyToken(request, secret) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const parts = auth.slice(7).trim().split(".");
  if (parts.length !== 2) return null;
  const expected = base64url(await hmac(parts[0], secret));
  if (!constantTimeEqual(parts[1], expected)) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromBase64url(parts[0])));
    if (payload.sub !== ADMIN_USER || !Number.isFinite(payload.exp) ||
        payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}
function httpsUrl(value) {
  if (value === "") return true;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}
function textField(value, max) { return typeof value === "string" && value.length <= max; }
function validItems(items, fields) {
  return Array.isArray(items) && items.length <= 100 && items.every((item) =>
    item && typeof item === "object" &&
    fields.every((field) => textField(item[field] || "", field === "description" ? 5000 : 300)) &&
    (!("url" in item) || (textField(item.url, 2048) && httpsUrl(item.url)))
  );
}
function validContent(data) {
  return data && typeof data === "object" &&
    textField(data.tagline, 240) &&
    Array.isArray(data.homeParagraphs) && data.homeParagraphs.length === 3 &&
    data.homeParagraphs.every((item) => textField(item, 2500)) &&
    textField(data.projectsIntro, 500) &&
    validItems(data.projects, ["title", "url", "description"]) &&
    validItems(data.profiles, ["platform", "url", "handle"]) &&
    validItems(data.experience, ["role", "organization", "type", "period", "location", "description"]) &&
    validItems(data.certifications, ["name", "issuer", "url"]);
}
function githubHeaders(env) {
  return {
    "Authorization": "Bearer " + env.GITHUB_TOKEN,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "MRrMano-Admin-CMS"
  };
}
function decodeGitHubContent(value) {
  const binary = atob((value || "").replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
function encodeGitHubContent(value) {
  const bytes = encoder.encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
async function readContent(env) {
  const response = await fetch(CONTENTS_URL + "?ref=main", { headers: githubHeaders(env) });
  const body = await response.json();
  if (!response.ok || !body.content || !body.sha) throw new Error("GitHub read failed");
  return { sha: body.sha, content: JSON.parse(decodeGitHubContent(body.content)) };
}
async function writeContent(env, data) {
  const current = await readContent(env);
  const response = await fetch(CONTENTS_URL, {
    method: "PUT",
    headers: { ...githubHeaders(env), "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "cms: update website content",
      content: encodeGitHubContent(JSON.stringify(data, null, 2) + "\n"),
      sha: current.sha,
      branch: "main"
    })
  });
  const result = await response.json();
  if (!response.ok || !result.content) throw new Error("GitHub update failed");
  return { commit: result.commit && result.commit.html_url ? result.commit.html_url : "" };
}
function configured(env) { return Boolean(env.ADMIN_PASSWORD && env.GITHUB_TOKEN && env.SESSION_SECRET); }

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (origin && origin !== ALLOWED_ORIGIN) return new Response("Forbidden", { status: 403 });
    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "mrrmano-admin-api", configured: configured(env) }, 200, origin);
    }
    if (origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed" }, 403, origin);

    if (url.pathname === "/api/login" && request.method === "POST") {
      if (!configured(env)) return json({ error: "Backend secrets are not configured yet." }, 503, origin);
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const now = Date.now();
      const attempts = loginAttempts.get(ip) || { count: 0, resetAt: now + 600000 };
      if (now > attempts.resetAt) { attempts.count = 0; attempts.resetAt = now + 600000; }
      if (attempts.count >= 8) return json({ error: "Too many attempts. Try again later." }, 429, origin);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400, origin); }
      const user = typeof body.username === "string" ? body.username : "";
      const password = typeof body.password === "string" ? body.password : "";
      const userOk = constantTimeEqual(user, ADMIN_USER);
      const passwordOk = constantTimeEqual(password, env.ADMIN_PASSWORD);
      if (!userOk || !passwordOk) {
        attempts.count += 1; loginAttempts.set(ip, attempts);
        return json({ error: "Invalid username or password." }, 401, origin);
      }
      loginAttempts.delete(ip);
      return json({ ok: true, token: await issueToken(env.SESSION_SECRET), expiresIn: 7200 }, 200, origin);
    }

    if (!env.SESSION_SECRET || !env.GITHUB_TOKEN) {
      return json({ error: "Backend secrets are not configured yet." }, 503, origin);
    }
    const session = await verifyToken(request, env.SESSION_SECRET);
    if (!session) return json({ error: "Unauthorized" }, 401, origin);
    if (url.pathname === "/api/session" && request.method === "GET") {
      return json({ authenticated: true, username: ADMIN_USER, expiresAt: session.exp }, 200, origin);
    }
    if (url.pathname === "/api/content" && request.method === "GET") {
      try { return json({ content: (await readContent(env)).content }, 200, origin); }
      catch { return json({ error: "Could not read site content from GitHub." }, 502, origin); }
    }
    if (url.pathname === "/api/content" && request.method === "PUT") {
      const raw = await request.text();
      if (raw.length > 100000) return json({ error: "Content is too large." }, 413, origin);
      let body;
      try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON." }, 400, origin); }
      if (!validContent(body)) return json({ error: "Content validation failed. Check fields and HTTPS links." }, 400, origin);
      try { return json({ ok: true, commit: (await writeContent(env, body)).commit }, 200, origin); }
      catch { return json({ error: "GitHub could not save the update. Check the token and repository permissions." }, 502, origin); }
    }
    return json({ error: "Not found" }, 404, origin);
  }
};
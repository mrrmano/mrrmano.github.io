const ALLOWED_ORIGIN = "https://mrrmano.github.io";
const ADMIN_USER = "mrrmano";
const CONTENT_KEY = "site-content";
const FAVICON_KEY = "site-favicon";
const DEFAULT_CONTENT = {"tagline":"Aspiring SOC Analyst | Log Analysis, SIEM & Wireshark | Python | Top 9% TryHackMe","faviconUrl":"","homeParagraphs":["I'm a 16-year-old cybersecurity student aspiring to work as a SOC analyst, with a focus on defensive security and an interest in how systems are defended. I enjoy hands-on learning and sharing what I learn.","I teach Python while continuing to develop my own skills in the language.","I'm keen to connect with cybersecurity professionals and fellow learners. I'd especially welcome mentorship on developing practical defensive security skills, and finding opportunities to gain experience."],"projectsIntro":"Selected projects and practical work.","projects":[],"profiles":[{"platform":"LinkedIn","url":"https://www.linkedin.com/in/mrrmano/","handle":"mrrmano"},{"platform":"GitHub","url":"https://github.com/mrrmano","handle":"mrrmano"},{"platform":"Hack The Box","url":"https://profile.hackthebox.com/profile/019db67c-f42b-7082-9880-731b488b90fd?utm_medium=copy_url","handle":"mrrmano"},{"platform":"TryHackMe","url":"https://tryhackme.com/p/mrrmano","handle":"mrrmano"},{"platform":"Codeforces","url":"https://codeforces.com/profile/MRrMano","handle":"mrrmano"},{"platform":"Discord","url":"https://discord.com/users/1475557270614970571","handle":"mrrmano"},{"platform":"Credly","url":"https://www.credly.com/users/mrrmano","handle":"mrrmano"},{"platform":"Medium","url":"https://medium.com/@Mrrmano","handle":"mrrmano"}],"experience":[{"role":"Course Instructor","organization":"Top Training Center","type":"Full-time","period":"Jun 2026 - Aug 2026 · 3 mos","location":"Dakahlia, Egypt · Hybrid","description":"Over the months, I have had the privilege of teaching more than 20 students the ins and outs of Python programming. Through my guidance, many of them have successfully launched their careers in competitive programming on platforms like Codeforces. I have focused on enhancing their coding skills while also fostering a deeper awareness of programming as a valuable discipline. In addition to my teaching efforts, I have also worked to build a strong community."},{"role":"Student","organization":"Digital Egypt Cubs Initiative \"DECI\"","type":"Internship","period":"Jul 2025 - Dec 2026 · 1 yr 6 mos","location":"Dakahlia, Egypt · Hybrid","description":"Throughout our time working together, I, as a team leader, have taken the initiative to present ideas and strategies about 98% of the time. They've used mini projects effectively as a hands-on approach to strengthen our team's performance and collaboration. Each mini project has been thoughtfully designed to address specific challenges we face, providing us with valuable opportunities to learn and grow as a cohesive unit."},{"role":"Help Desk Technician","organization":"Genius Academy","type":"Volunteered","period":"Jun 2026 - Aug 2026 · 3 mos","location":"","description":"During my time volunteering over 30 hours at the local center, I gained valuable experience by assisting with various tasks. I helped repair broken devices, ensuring that they were functional and available for use. I also interviewed new students, offering a welcoming introduction and assessing their needs. I also supported teachers in their daily activities, which enhanced my understanding of the educational environment. Throughout this experience, I further developed my foundational skills in Python, deepening my knowledge in programming while making a positive impact in my community."}],"certifications":[{"name":"Google Cybersecurity Professional Certificate","issuer":"Google","url":"https://coursera.org/verify/professional-cert/LNFQWOHO1A7A"},{"name":"Learning How To Learn for Youth","issuer":"Arizona State University","url":"https://www.coursera.org/account/accomplishments/records/QC8VHKF2N8A7"},{"name":"IBM Cybersecurity Fundamentals","issuer":"IBM","url":"https://www.credly.com/badges/5de22545-3ce8-4648-9ed7-26df6d265847"},{"name":"Governance, Risk, Compliance & Data Privacy","issuer":"IBM","url":"https://www.credly.com/badges/96066b07-1f28-4f15-9263-8bb4ccf04249"},{"name":"Vulnerability Management","issuer":"IBM","url":"https://www.credly.com/badges/34e33ed1-9f64-46a8-967c-b00a5ea4e9d7"},{"name":"Cloud Security","issuer":"IBM","url":"https://www.credly.com/badges/53347865-bd1d-4b60-95c1-501c957c3640"},{"name":"Security Operations & Management","issuer":"IBM","url":"https://www.credly.com/badges/9aa8e9b5-7a56-4a40-bc93-4134150973f6"},{"name":"Introduction to Cybersecurity","issuer":"Cisco","url":"https://www.netacad.com/courses/introduction-to-cybersecurity"},{"name":"Introduction to Critical Infrastructure Protection (ICIP)","issuer":"OPSWAT","url":"https://learn.opswatacademy.com/certificate/5SY-vb8kkA"},{"name":"Cybersecurity Basics","issuer":"Cybrary","url":"https://www.cybrary.it/skill-paths/cybersecurity-fundamentals"},{"name":"1 Million Prompters Initiative","issuer":"Dubai Future Foundation","url":"https://dub.ai/en/omp/"},{"name":"Claude 101","issuer":"Anthropic","url":"https://academy.claude.com/courses/claude-101"}]};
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
function validFaviconData(value) {
  if (value === "") return true;
  if (typeof value !== "string" || value.length > 700000) return false;
  const match = value.match(/^data:(image\/(?:png|jpeg|webp|gif|x-icon|vnd\.microsoft\.icon));base64,([A-Za-z0-9+/]+={0,2})$/);
  return Boolean(match && match[2].length % 4 === 0);
}
function textField(value, max) { return typeof value === "string" && value.length <= max; }
function validItems(items, fields) {
  return Array.isArray(items) && items.length <= 100 && items.every((item) =>
    item && typeof item === "object" &&
    fields.every((field) => textField(item[field] || "", field === "description" ? 5000 : 300)) &&
    (!(("url") in item) || (textField(item.url, 2048) && httpsUrl(item.url)))
  );
}
function validContent(data) {
  return data && typeof data === "object" &&
    textField(data.tagline, 240) &&
    textField(data.faviconUrl || "", 2048) && httpsUrl(data.faviconUrl || "") &&
    validFaviconData(data.faviconData === undefined ? "" : data.faviconData) &&
    (data.faviconUploaded === undefined || typeof data.faviconUploaded === "boolean") &&
    (data.faviconUpdatedAt === undefined || (typeof data.faviconUpdatedAt === "number" && Number.isFinite(data.faviconUpdatedAt))) &&
    Array.isArray(data.homeParagraphs) && data.homeParagraphs.length === 3 &&
    data.homeParagraphs.every((item) => textField(item, 2500)) &&
    textField(data.projectsIntro, 500) &&
    validItems(data.projects, ["title", "url", "description"]) &&
    validItems(data.profiles, ["platform", "url", "handle"]) &&
    validItems(data.experience, ["role", "organization", "type", "period", "location", "description"]) &&
    validItems(data.certifications, ["name", "issuer", "url"]);
}
async function readContent(env) {
  const stored = await env.SITE_CONTENT.get(CONTENT_KEY, "json");
  if (!stored) return { ...DEFAULT_CONTENT, faviconUploaded: Boolean(await env.SITE_CONTENT.get(FAVICON_KEY)) };
  // Keep the previous one-time migration for installations that have not run it yet.
  const migrationKey = "site-content-migration-v1-top10";
  const migrationDone = await env.SITE_CONTENT.get(migrationKey);
  if (!migrationDone) {
    if (stored.tagline === "Aspiring SOC Analyst | Log Analysis, SIEM & Wireshark | Python | Top 15% TryHackMe") {
      stored.tagline = DEFAULT_CONTENT.tagline;
    }
    if (typeof stored.faviconUrl !== "string") stored.faviconUrl = "";
    await env.SITE_CONTENT.put(CONTENT_KEY, JSON.stringify(stored));
    await env.SITE_CONTENT.put(migrationKey, "done");
  }
  // Migrate only known old defaults; never overwrite a user-edited tagline.
  const migrationV2Key = "site-content-migration-v2-top9-file-icon";
  if (!await env.SITE_CONTENT.get(migrationV2Key)) {
    const oldDefaults = [
      "Aspiring SOC Analyst | Log Analysis, SIEM & Wireshark | Python | Top 15% TryHackMe",
      "Aspiring SOC Analyst | Log Analysis, SIEM & Wireshark | Python | Top 10% TryHackMe"
    ];
    if (oldDefaults.includes(stored.tagline)) stored.tagline = DEFAULT_CONTENT.tagline;
    if (typeof stored.faviconUrl !== "string") stored.faviconUrl = "";
    await env.SITE_CONTENT.put(CONTENT_KEY, JSON.stringify(stored));
    await env.SITE_CONTENT.put(migrationV2Key, "done");
  }
  stored.faviconUploaded = Boolean(await env.SITE_CONTENT.get(FAVICON_KEY));
  return stored;
}
async function writeContent(env, data) {
  const next = { ...data };
  if (Object.prototype.hasOwnProperty.call(next, "faviconData")) {
    if (next.faviconData) {
      await env.SITE_CONTENT.put(FAVICON_KEY, next.faviconData);
      next.faviconUpdatedAt = Date.now();
    } else {
      await env.SITE_CONTENT.delete(FAVICON_KEY);
      next.faviconUpdatedAt = Date.now();
    }
    delete next.faviconData;
  }
  delete next.faviconUploaded;
  await env.SITE_CONTENT.put(CONTENT_KEY, JSON.stringify(next));
}
function configured(env) { return Boolean(env.ADMIN_PASSWORD && env.SESSION_SECRET); }

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (origin && origin !== ALLOWED_ORIGIN) return new Response("Forbidden", { status: 403 });
    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (url.pathname === "/favicon" && request.method === "GET") {
      const storedIcon = await env.SITE_CONTENT.get(FAVICON_KEY);
      const match = storedIcon && storedIcon.match(/^data:(image\/(?:png|jpeg|webp|gif|x-icon|vnd\.microsoft\.icon));base64,([A-Za-z0-9+/]+={0,2})$/);
      if (!match) return new Response("Not found", { status: 404 });
      const binary = atob(match[2]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new Response(bytes, { status: 200, headers: { "Content-Type": match[1], "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "mrrmano-admin-api", configured: configured(env) }, 200, origin);
    }
    if (origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed" }, 403, origin);

    if (url.pathname === "/api/public" && request.method === "GET") {
      try { return json(await readContent(env), 200, origin); }
      catch { return json({ error: "Public site content is temporarily unavailable." }, 503, origin); }
    }

    if (url.pathname === "/api/login" && request.method === "POST") {
      if (!configured(env)) return json({ error: "Admin password is not configured yet." }, 503, origin);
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

    if (!env.SESSION_SECRET || !env.SITE_CONTENT) {
      return json({ error: "Admin backend is not fully configured." }, 503, origin);
    }
    const session = await verifyToken(request, env.SESSION_SECRET);
    if (!session) return json({ error: "Unauthorized" }, 401, origin);
    if (url.pathname === "/api/session" && request.method === "GET") {
      return json({ authenticated: true, username: ADMIN_USER, expiresAt: session.exp }, 200, origin);
    }
    if (url.pathname === "/api/content" && request.method === "GET") {
      try { return json({ content: await readContent(env) }, 200, origin); }
      catch { return json({ error: "Could not read site content." }, 503, origin); }
    }
    if (url.pathname === "/api/content" && request.method === "PUT") {
      const raw = await request.text();
      if (raw.length > 800000) return json({ error: "Content is too large." }, 413, origin);
      let body;
      try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON." }, 400, origin); }
      if (!validContent(body)) return json({ error: "Content validation failed. Check fields and image format." }, 400, origin);
      try { await writeContent(env, body); return json({ ok: true }, 200, origin); }
      catch { return json({ error: "Could not save site content." }, 503, origin); }
    }
    return json({ error: "Not found" }, 404, origin);
  }
};
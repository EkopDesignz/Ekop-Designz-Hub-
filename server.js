require("dotenv").config();
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const rateLimit = require("express-rate-limit");
const { Pool } = require("pg");
const { S3Client, PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { registerAuthRoutes } = require("./auth");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
if (process.env.DATABASE_URL && process.env.PGSSL !== "true") {
  throw new Error("PGSSL=true is required for Neon PostgreSQL connections.");
}
const rawOrigins = (process.env.CORS_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
const allowedOrigins = rawOrigins.length ? rawOrigins : (process.env.NODE_ENV === "production" ? [] : ["http://localhost:3000"]);
if (process.env.NODE_ENV === "production" && allowedOrigins.length === 0) {
  throw new Error("CORS_ORIGIN must explicitly list the allowed production origin(s).");
}
for (const origin of allowedOrigins) {
  let parsed;
  try { parsed = new URL(origin); } catch (_) { throw new Error("CORS_ORIGIN must contain comma-separated origin URLs only."); }
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.origin !== origin || origin === "*") {
    throw new Error("CORS_ORIGIN entries must be exact http(s) origins without paths or wildcards.");
  }
}
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000
}) : null;
const sessionSecret = process.env.SESSION_SECRET || "";
const sessionReady = Boolean(pool && sessionSecret.length >= 32);
const storageReady = Boolean(process.env.AWS_ENDPOINT_URL_S3 && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_S3_BUCKET);
const storage = storageReady ? new S3Client({ region: process.env.AWS_REGION || "eu-central-1", endpoint: process.env.AWS_ENDPOINT_URL_S3, forcePathStyle: true, credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY } }) : null;
const types = ["page","product","event","course","project","insight"];
const statuses = ["draft","review","scheduled","published","archived"];
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: "draft-8", legacyHeaders: false, handler: (_req, res) => res.status(429).json({ error: "Too many sign-in attempts. Please wait 15 minutes before trying again." }) });

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  }
}));
app.use(express.json({ limit: "1mb" }));
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

if (sessionReady) {
  app.use(session({
    store: new PgSession({ pool, tableName: "user_sessions", createTableIfMissing: true, pruneSessionInterval: 15 }),
    name: "edh_admin_session",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 8 * 60 * 60 * 1000 }
  }));
}
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const dbRequired = (_req, res, next) => pool ? next() : res.status(503).json({ error: "Content services are not configured yet." });
const sessionRequired = (_req, res, next) => sessionReady ? next() : res.status(503).json({ error: "Admin access is not configured. Add DATABASE_URL and a strong SESSION_SECRET." });
const adminRequired = (req, res, next) => {
  if (!req.session || !req.session.admin) return res.status(401).json({ error: "Admin sign-in required." });
  // Re-check the account on every protected request so disabled or demoted users
  // lose access immediately, even if an older session cookie is still valid.
  pool.query("SELECT id,email,role,display_name,is_active FROM admin_users WHERE id=$1 LIMIT 1", [req.session.admin.id])
    .then(result => {
      const user = result.rows[0];
      if (!user || !user.is_active) {
        return req.session.destroy(() => res.status(401).json({ error: "This administrator account is inactive. Sign in is no longer available." }));
      }
      req.session.admin = {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: user.display_name,
        isFounder: isFounderAdmin(user)
      };
      next();
    })
    .catch(next);
};
const superRequired = (req, res, next) => req.session && req.session.admin && req.session.admin.role === "super_admin" ? next() : res.status(403).json({ error: "Super Admin permission required." });
function isFounderAdmin(admin) {
  const founderEmail = String(process.env.FOUNDER_EMAIL || "").trim().toLowerCase();
  return Boolean(founderEmail && admin && admin.role === "super_admin" && String(admin.email || "").toLowerCase() === founderEmail);
}
function sameOriginRequired(req, res, next) {
  const origin = req.get("origin");
  const expected = req.protocol + "://" + req.get("host");
  const fetchSite = req.get("sec-fetch-site");
  if (!origin || origin !== expected || (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none")) {
    return res.status(403).json({ error: "Sign-in request origin could not be verified. Open the Control Centre directly and try again." });
  }
  next();
}
function csrfRequired(req, res, next) {
  const origin = req.get("origin");
  const expected = req.protocol + "://" + req.get("host");
  if (origin && origin !== expected && !allowedOrigins.includes(origin)) return res.status(403).json({ error: "Request origin could not be verified." });
  const token = req.get("x-csrf-token") || "";
  const saved = req.session && req.session.csrfToken || "";
  if (!token || !saved || token.length !== saved.length || !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(saved))) {
    return res.status(403).json({ error: "Security token expired. Refresh and try again." });
  }
  next();
}
function safeMediaUrl(value) {
  const raw = String(value || "").trim();
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw.slice(0,1000);
  try { const parsed = new URL(raw); return parsed.protocol === "https:" ? parsed.toString().slice(0,1000) : ""; } catch (_) { return ""; }
}
function slugify(value) {
  return String(value || "").toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 160);
}
registerAuthRoutes(app, { pool, sessionReady, csrfRequired });

async function writeAudit(req, action, id, details) {
  await pool.query(
    "INSERT INTO audit_logs (admin_id,admin_email,action,content_id,details,ip_address) VALUES ($1,$2,$3,$4,$5,$6)",
    [req.session.admin.id, req.session.admin.email, action, id || null, JSON.stringify(details || {}), req.ip]
  );
}

app.get("/api/health", asyncRoute(async (_req, res) => {
  let database = "not-configured";
  if (pool) { await pool.query("SELECT 1"); database = "connected"; }
  res.json({ status: "ok", service: "ekop-designz-hub", database, adminConfigured: sessionReady, timestamp: new Date().toISOString() });
}));

// Public visitors can read only published content. Drafts and admin metadata stay private.
app.get("/api/content", dbRequired, asyncRoute(async (req, res) => {
  const type = req.query.type;
  if (type && !types.includes(type)) return res.status(400).json({ error: "Unknown content type." });
  const search = String(req.query.q || "").trim().slice(0, 100);
  const slug = String(req.query.slug || "").trim().slice(0, 160);
  const values = [];
  let where = "((status='published' AND (published_at IS NULL OR published_at <= NOW())) OR (status='scheduled' AND published_at IS NOT NULL AND published_at <= NOW()))";
  if (type) { values.push(type); where += " AND type=$" + values.length; }
  if (slug) { values.push(slug); where += " AND slug=$" + values.length; }
  if (search) {
    values.push("%" + search + "%");
    where += " AND (title ILIKE $" + values.length + " OR excerpt ILIKE $" + values.length + " OR body ILIKE $" + values.length + ")";
  }
  values.push(Math.min(Math.max(Number(req.query.limit) || 30, 1), 60));
  const result = await pool.query(
    "SELECT id,type,title,slug,excerpt,body,cover_image_url,cover_image_key,video_url,published_at,metadata,created_at,updated_at FROM content_items WHERE " + where + " ORDER BY COALESCE(published_at,created_at) DESC LIMIT $" + values.length,
    values
  );
  const items = await Promise.all(result.rows.map(async item => {
    if (item.cover_image_key && storage) item.cover_image_url = await getSignedUrl(storage, new GetObjectCommand({ Bucket: process.env.AWS_S3_BUCKET, Key: item.cover_image_key }), { expiresIn: 900 });
    return item;
  }));
  res.json({ items });
}));

app.get("/api/admin/csrf", dbRequired, sessionRequired, asyncRoute(async (req, res) => {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
  res.json({ csrfToken: req.session.csrfToken });
}));

// One-time founder bootstrap. Normally the admin table must be empty.
 // A staging-only exception permits exactly one pre-existing designated site-admin record,
 // so the founder can be provisioned before that account is demoted.
app.post("/api/admin/setup", dbRequired, sessionRequired, csrfRequired, asyncRoute(async (req, res) => {
  const expectedToken = String(process.env.FOUNDER_SETUP_TOKEN || "");
  const suppliedToken = String((req.body || {}).setup_token || "");
  if (expectedToken.length < 32) return res.status(503).json({ error: "Founder setup is not enabled. Configure a one-time setup token first." });
  const expected = Buffer.from(expectedToken);
  const supplied = Buffer.from(suppliedToken);
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    return res.status(403).json({ error: "The setup token is invalid." });
  }
  const founderEmail = String(process.env.FOUNDER_EMAIL || "").trim().toLowerCase();
  const email = String((req.body || {}).email || "").trim().toLowerCase();
  const displayName = String((req.body || {}).display_name || "").trim();
  const password = String((req.body || {}).password || "");
  if (!founderEmail || email !== founderEmail) return res.status(403).json({ error: "Use the configured founder email address." });
  if (!displayName || password.length < 14 || password.length > 200) return res.status(400).json({ error: "Enter your display name and a password between 14 and 200 characters." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(71930420261208)");
    const existing = await client.query("SELECT email,role,is_active FROM admin_users ORDER BY id");
    const allowedExistingEmail = String(process.env.FOUNDER_SETUP_ALLOWED_EXISTING_ADMIN_EMAIL || "").trim().toLowerCase();
    const existingAdmins = existing.rows;
    const founderAlreadyExists = existingAdmins.some(row => String(row.email || "").trim().toLowerCase() === founderEmail);
    const safeStagingHandoff = process.env.FOUNDER_SETUP_ALLOW_EXISTING_ADMIN_HANDOFF === "true"
      && allowedExistingEmail
      && existingAdmins.length === 1
      && String(existingAdmins[0].email || "").trim().toLowerCase() === allowedExistingEmail
      && existingAdmins[0].role === "super_admin"
      && existingAdmins[0].is_active === true
      && !founderAlreadyExists;
    if (founderAlreadyExists || (existingAdmins.length !== 0 && !safeStagingHandoff)) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Founder setup is unavailable because administrator records already exist. Contact the system owner." });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const inserted = await client.query(
      "INSERT INTO admin_users (email,display_name,password_hash,role) VALUES ($1,$2,$3,'super_admin') RETURNING id,email,display_name,role,is_active",
      [email, displayName, passwordHash]
    );
    const user = inserted.rows[0];
    await client.query(
      "INSERT INTO audit_logs (admin_id,admin_email,action,details,ip_address) VALUES ($1,$2,'founder.bootstrap',$3,$4)",
      [user.id, user.email, JSON.stringify({ role: "super_admin", method: "one_time_setup" }), req.ip]
    );
    await client.query("COMMIT");
    // The empty-admin-table guard makes setup one-time; clear the in-process token immediately after success.
    process.env.FOUNDER_SETUP_TOKEN = "";
    await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
    req.session.admin = { id:user.id, email:user.email, role:user.role, displayName:user.display_name, isFounder:true };
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
    await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.status(201).json({ admin:req.session.admin, csrfToken:req.session.csrfToken });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw error;
  } finally {
    client.release();
  }
}));
app.post("/api/admin/login", dbRequired, sessionRequired, limiter, sameOriginRequired, asyncRoute(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email || !password || password.length > 200) return res.status(400).json({ error: "Enter your admin email and password." });
  const found = await pool.query("SELECT id,email,password_hash,role,display_name,is_active FROM admin_users WHERE email=$1 LIMIT 1", [email]);
  const user = found.rows[0];
  const valid = user && user.is_active && await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: "Email or password is incorrect." });
  await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
  req.session.admin = { id: user.id, email: user.email, role: user.role, displayName: user.display_name, isFounder: isFounderAdmin(user) };
  req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  await pool.query("UPDATE admin_users SET last_login_at=NOW() WHERE id=$1", [user.id]);
  await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.json({ admin: req.session.admin, csrfToken: req.session.csrfToken });
}));
app.get("/api/admin/me", dbRequired, sessionRequired, adminRequired, (req, res) => res.json({ admin: { ...req.session.admin, isFounder: isFounderAdmin(req.session.admin) }, csrfToken: req.session.csrfToken }));
app.post("/api/admin/logout", dbRequired, sessionRequired, adminRequired, csrfRequired, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("edh_admin_session", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    res.json({ ok: true });
  });
});

app.post("/api/admin/uploads", dbRequired, sessionRequired, adminRequired, csrfRequired, express.raw({ type: ["image/jpeg","image/png","image/webp","image/avif"], limit: "10mb" }), asyncRoute(async (req, res) => {
  if (!storage) return res.status(503).json({ error: "Media storage is not configured." });
  const contentType = String(req.get("content-type") || "").toLowerCase();
  const extensions = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/avif":"avif" };
  if (!extensions[contentType] || !Buffer.isBuffer(req.body) || req.body.length < 1 || req.body.length > 10 * 1024 * 1024) return res.status(400).json({ error: "Choose a JPG, PNG, WebP or AVIF image under 10 MB." });
  const key = "cms/" + crypto.randomUUID() + "." + extensions[contentType];
  await storage.send(new PutObjectCommand({ Bucket: process.env.AWS_S3_BUCKET, Key: key, Body: req.body, ContentType: contentType }));
  res.status(201).json({ key });
}));

app.get("/api/admin/cms/summary", dbRequired, sessionRequired, adminRequired, asyncRoute(async (_req, res) => {
  const result = await pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='published')::int AS published, COUNT(*) FILTER (WHERE status='draft')::int AS drafts, COUNT(*) FILTER (WHERE status='review')::int AS review, COUNT(*) FILTER (WHERE status='scheduled')::int AS scheduled, COUNT(*) FILTER (WHERE status='archived')::int AS archived FROM content_items");
  const byType = await pool.query("SELECT type,COUNT(*)::int AS count FROM content_items GROUP BY type ORDER BY type");
  res.json({ summary: result.rows[0], byType: byType.rows });
}));
app.get("/api/admin/content/:id/preview", dbRequired, sessionRequired, adminRequired, asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid content id." });
  const found = await pool.query("SELECT id,type,title,slug,excerpt,body,cover_image_url,cover_image_key,video_url,status,published_at,metadata,updated_at FROM content_items WHERE id=$1", [id]);
  if (!found.rowCount) return res.status(404).json({ error: "Content not found." });
  const item = found.rows[0];
  if (item.cover_image_key && storage) item.cover_image_url = await getSignedUrl(storage, new GetObjectCommand({ Bucket: process.env.AWS_S3_BUCKET, Key: item.cover_image_key }), { expiresIn: 900 });
  res.setHeader("Cache-Control", "no-store");
  res.json({ item });
}));

app.get("/api/admin/content", dbRequired, sessionRequired, adminRequired, asyncRoute(async (req, res) => {
  const values = [];
  let where = "TRUE";
  if (types.includes(req.query.type)) { values.push(req.query.type); where += " AND type=$" + values.length; }
  if (statuses.includes(req.query.status)) { values.push(req.query.status); where += " AND status=$" + values.length; }
  const result = await pool.query("SELECT * FROM content_items WHERE " + where + " ORDER BY updated_at DESC LIMIT 200", values);
  res.json({ items: result.rows });
}));
app.post("/api/admin/content", dbRequired, sessionRequired, adminRequired, csrfRequired, asyncRoute(async (req, res) => {
  const b = req.body || {};
  if (!types.includes(b.type) || !String(b.title || "").trim()) return res.status(400).json({ error: "Choose a content type and enter a title." });
  const status = statuses.includes(b.status) ? b.status : "draft";
  const slug = slugify(b.slug || b.title);
  if (!slug) return res.status(400).json({ error: "A valid slug is required." });
  const result = await pool.query(
    "INSERT INTO content_items (type,title,slug,excerpt,body,cover_image_url,cover_image_key,video_url,status,published_at,metadata,created_by,updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CASE WHEN $9='published' THEN COALESCE($10::timestamptz,NOW()) ELSE $10::timestamptz END,$11,$12,$12) RETURNING *",
    [b.type,String(b.title).trim().slice(0,180),slug,String(b.excerpt || "").slice(0,500),String(b.body || ""),safeMediaUrl(b.cover_image_url),String(b.cover_image_key || "").slice(0, 300),safeMediaUrl(b.video_url),status,b.published_at || null,JSON.stringify(b.metadata && typeof b.metadata === "object" ? b.metadata : {}),req.session.admin.id]
  );
  await writeAudit(req, "content.created", result.rows[0].id, { type:b.type, title:b.title });
  res.status(201).json({ item: result.rows[0] });
}));
app.patch("/api/admin/content/:id", dbRequired, sessionRequired, adminRequired, csrfRequired, asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid content id." });
  const found = await pool.query("SELECT * FROM content_items WHERE id=$1", [id]);
  if (!found.rowCount) return res.status(404).json({ error: "Content not found." });
  const old = found.rows[0], b = Object.assign({}, old, req.body || {});
  if (!types.includes(b.type) || !statuses.includes(b.status) || !String(b.title || "").trim()) return res.status(400).json({ error: "Check the content type, title and publishing status." });
  const result = await pool.query(
    "UPDATE content_items SET type=$1,title=$2,slug=$3,excerpt=$4,body=$5,cover_image_url=$6,cover_image_key=$7,video_url=$8,status=$9,published_at=CASE WHEN $9='published' THEN COALESCE($10::timestamptz,NOW()) ELSE $10::timestamptz END,metadata=$11,updated_by=$12,updated_at=NOW() WHERE id=$13 RETURNING *",
    [b.type,String(b.title).trim().slice(0,180),slugify(b.slug || b.title),String(b.excerpt || "").slice(0,500),String(b.body || ""),safeMediaUrl(b.cover_image_url),String(b.cover_image_key || "").slice(0, 300),safeMediaUrl(b.video_url),b.status,b.published_at || null,JSON.stringify(b.metadata && typeof b.metadata === "object" ? b.metadata : {}),req.session.admin.id,id]
  );
  await writeAudit(req, "content.updated", id, { status:b.status, type:b.type });
  res.json({ item: result.rows[0] });
}));
app.delete("/api/admin/content/:id", dbRequired, sessionRequired, adminRequired, csrfRequired, asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const result = await pool.query("UPDATE content_items SET status='archived',updated_by=$1,updated_at=NOW() WHERE id=$2 RETURNING id", [req.session.admin.id,id]);
  if (!result.rowCount) return res.status(404).json({ error: "Content not found." });
  await writeAudit(req, "content.archived", id, {});
  res.json({ ok:true });
}));
app.get("/api/admin/audit", dbRequired, sessionRequired, adminRequired, superRequired, asyncRoute(async (_req, res) => {
  const result = await pool.query("SELECT id,admin_email,action,content_id,details,ip_address,created_at FROM audit_logs ORDER BY created_at DESC LIMIT 150");
  res.json({ logs: result.rows });
}));
app.get("/api/admin/users", dbRequired, sessionRequired, adminRequired, superRequired, asyncRoute(async (_req, res) => {
  const result = await pool.query("SELECT id,email,display_name,role,is_active,last_login_at,created_at,(LOWER(email)=LOWER($1)) AS is_founder FROM admin_users ORDER BY created_at DESC", [process.env.FOUNDER_EMAIL || ""]);
  res.json({ users:result.rows });
}));
app.patch("/api/admin/users/:id", dbRequired, sessionRequired, adminRequired, superRequired, csrfRequired, asyncRoute(async (req, res) => {
  const id = Number(req.params.id), body = req.body || {}, actorIsFounder = isFounderAdmin(req.session.admin);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid administrator id." });
  if (id === Number(req.session.admin.id)) return res.status(400).json({ error: "You cannot change your own access from this screen." });
  const current = await pool.query("SELECT id,email,role,is_active FROM admin_users WHERE id=$1", [id]);
  if (!current.rowCount) return res.status(404).json({ error: "Administrator not found." });
  const old = current.rows[0];
  if (String(old.email).toLowerCase() === String(process.env.FOUNDER_EMAIL || "").trim().toLowerCase()) {
    return res.status(403).json({ error: "The founder account is protected from team-level access changes." });
  }
  const requestedRole = body.role === "super_admin" || body.role === "admin" ? body.role : old.role;
  const active = typeof body.is_active === "boolean" ? body.is_active : old.is_active;
  if (old.role === "super_admin" && !actorIsFounder) return res.status(403).json({ error: "Only the founder can change another Super Admin's authorization." });
  if (requestedRole !== old.role && !actorIsFounder) return res.status(403).json({ error: "Only the founder can authorize or revoke Super Admin access." });
  if (requestedRole !== old.role) {
    const expectedConfirmation = requestedRole === "super_admin" ? "AUTHORIZE SUPER ADMIN" : "REVOKE SUPER ADMIN";
    const reason = String(body.authorization_reason || "").trim();
    if (body.founder_confirmation !== expectedConfirmation || reason.length < 8) {
      return res.status(400).json({ error: "Founder confirmation and an authorization reason of at least 8 characters are required." });
    }
  }
  if (old.role === "super_admin" && requestedRole === "super_admin" && !active) {
    return res.status(400).json({ error: "Revoke Super Admin authorization before disabling this account." });
  }
  if (old.role === "super_admin" && (requestedRole !== "super_admin" || !active)) {
    const count = await pool.query("SELECT COUNT(*)::int AS count FROM admin_users WHERE role='super_admin' AND is_active=TRUE");
    if (count.rows[0].count <= 1) return res.status(400).json({ error: "At least one active Super Admin must remain." });
  }
  const result = await pool.query("UPDATE admin_users SET role=$1,is_active=$2,updated_at=NOW() WHERE id=$3 RETURNING id,email,display_name,role,is_active,last_login_at,created_at", [requestedRole,active,id]);
  const action = old.role !== requestedRole
    ? (requestedRole === "super_admin" ? "super_admin.authorized" : "super_admin.revoked")
    : "admin.access_updated";
  await writeAudit(req, action, null, { target_email: old.email, previous_role: old.role, role: requestedRole, is_active: active, authorization_reason: body.authorization_reason || null });
  res.json({ user: result.rows[0] });
}));
app.post("/api/admin/users", dbRequired, sessionRequired, adminRequired, superRequired, csrfRequired, asyncRoute(async (req, res) => {
  const b = req.body || {}, email = String(b.email || "").trim().toLowerCase(), name = String(b.display_name || "").trim(), password = String(b.password || "");
  if (b.role === "super_admin") return res.status(403).json({ error: "New Super Admin access must be explicitly authorized by the founder after the account is created." });
  const role = "admin";
  if (!email || !name || password.length < 14) return res.status(400).json({ error: "Provide an email, display name and password of at least 14 characters." });
  if (email === String(process.env.FOUNDER_EMAIL || "").trim().toLowerCase()) return res.status(400).json({ error: "The founder email is reserved for the founder account." });
  const hash = await bcrypt.hash(password, 12);
  const result = await pool.query("INSERT INTO admin_users (email,display_name,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id,email,display_name,role,is_active,created_at", [email,name,hash,role]);
  await writeAudit(req, "admin.created", null, { email, role });
  res.status(201).json({ user:result.rows[0] });
}));

app.get("/admin/setup", (_req, res) => { res.setHeader("Cache-Control", "no-store"); res.sendFile(path.join(PUBLIC_DIR, "setup.html")); });
app.get("/admin", (_req, res) => { res.setHeader("Cache-Control", "no-store"); res.sendFile(path.join(PUBLIC_DIR, "admin.html")); });
app.get("/content/:slug", (_req, res) => res.sendFile(path.join(PUBLIC_DIR, "content.html")));
app.use(express.static(PUBLIC_DIR, { extensions:["html"], maxAge:process.env.NODE_ENV === "production" ? "1h" : 0, setHeaders(res, filePath) { if (["/admin.js","/auth.js","/admin.css","/auth.css"].some(suffix => filePath.endsWith(suffix))) res.setHeader("Cache-Control", "no-store"); }}));
app.get("*", (_req, res) => res.sendFile(path.join(PUBLIC_DIR, "index.html")));
app.use((error, _req, res, _next) => {
  console.error("Request error:", error.message);
  if (res.headersSent) return;
  const status = error.code === "23505" ? 409 : error.message === "Origin is not allowed by CORS" ? 403 : 500;
  res.status(status).json({ error: status === 409 ? "That slug or email is already in use." : status === 403 ? "Request origin is not allowed." : "Internal server error." });
});
const server = app.listen(PORT, () => console.log("Ekop Designz Hub listening on port " + PORT));
async function shutdown(signal) {
  console.log(signal + " received. Shutting down gracefully.");
  server.close(async () => { if (pool) await pool.end(); process.exit(0); });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

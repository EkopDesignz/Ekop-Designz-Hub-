require("dotenv").config();
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");
const required = ["DATABASE_URL","ADMIN_EMAIL","ADMIN_NAME","ADMIN_PASSWORD","FOUNDER_EMAIL"];
for (const key of required) {
  if (!process.env[key]) {
    console.error("Missing required environment variable: " + key);
    process.exit(1);
  }
}
if (process.env.ADMIN_EMAIL.trim().toLowerCase() !== process.env.FOUNDER_EMAIL.trim().toLowerCase()) {
  console.error("The initial Super Admin email must match FOUNDER_EMAIL.");
  process.exit(1);
}
if (process.env.ADMIN_PASSWORD.length < 14) {
  console.error("ADMIN_PASSWORD must be at least 14 characters.");
  process.exit(1);
}
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined
});
(async () => {
  try {
    const existing = await pool.query("SELECT COUNT(*)::int AS count FROM admin_users WHERE role='super_admin'");
    const role = existing.rows[0].count === 0 ? "super_admin" : "admin";
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    await pool.query(
      "INSERT INTO admin_users (email,display_name,password_hash,role) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING",
      [process.env.ADMIN_EMAIL.trim().toLowerCase(), process.env.ADMIN_NAME.trim(), hash, role]
    );
    console.log("Admin provisioning complete. Assigned role: " + role + ". Existing accounts were not overwritten.");
  } catch (error) {
    console.error("Admin provisioning failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();

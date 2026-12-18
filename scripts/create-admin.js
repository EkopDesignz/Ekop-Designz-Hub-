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
const adminEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
const founderEmail = process.env.FOUNDER_EMAIL.trim().toLowerCase();
if (adminEmail !== founderEmail) {
  console.error("This bootstrap script creates the founder Super Admin only. ADMIN_EMAIL must exactly match FOUNDER_EMAIL.");
  process.exit(1);
}
if (process.env.ADMIN_PASSWORD.length < 14 || process.env.ADMIN_PASSWORD.length > 200) {
  console.error("ADMIN_PASSWORD must be between 14 and 200 characters.");
  process.exit(1);
}
if (process.env.PGSSL !== "true") {
  console.error("PGSSL=true is required for Neon PostgreSQL connections.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 2,
  connectionTimeoutMillis: 5000
});

(async () => {
  try {
    const existing = await pool.query(
      "SELECT id,email,role FROM admin_users WHERE LOWER(email)=LOWER($1) LIMIT 1",
      [founderEmail]
    );
    if (existing.rowCount) {
      if (existing.rows[0].role !== "super_admin") {
        console.error("Founder account exists but is not Super Admin. Refusing automatic role escalation.");
        process.exitCode = 1;
      } else {
        console.log("Founder Super Admin already exists. No account or password was changed.");
      }
      return;
    }
    const anyAdmins = await pool.query("SELECT COUNT(*)::int AS count FROM admin_users");
    if (anyAdmins.rows[0].count !== 0) {
      console.error("Other administrator accounts already exist. Use the founder-authorized team workflow; refusing bootstrap.");
      process.exitCode = 1;
      return;
    }
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    await pool.query(
      "INSERT INTO admin_users (email,display_name,password_hash,role) VALUES ($1,$2,$3,'super_admin')",
      [founderEmail, process.env.ADMIN_NAME.trim(), hash]
    );
    console.log("Founder Super Admin created successfully. Password value was not logged.");
  } catch (error) {
    console.error("Founder bootstrap failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();

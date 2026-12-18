require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required. No database changes were made.");
  process.exit(1);
}
if (process.env.PGSSL !== "true") {
  console.error("PGSSL=true is required for Neon PostgreSQL migrations. No database changes were made.");
  process.exit(1);
}
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
(async () => {
  try {
    const sql = fs.readFileSync(path.join(__dirname, "../database/schema.sql"), "utf8");
    await pool.query(sql);
    console.log("Ekop Designz Hub database schema is ready.");
  } catch (error) {
    console.error("Database migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();

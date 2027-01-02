import { pool } from "../db.js";

export async function pingPostgres(): Promise<number> {
  const { rows } = await pool.query<{ one: number }>("SELECT 1 AS one");
  return rows[0]?.one ?? 0;
}

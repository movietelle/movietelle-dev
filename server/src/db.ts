import { Pool } from "pg";
import { env } from "./env.js";

export const pool = new Pool({ connectionString: env.postgres.databaseUrl });

pool.on("error", (error) => {
  console.error("Unexpected Postgres pool error on idle client:", error);
});

pool.on("connect", (client) => {
  client.on("error", (error) => {
    console.error("Unexpected Postgres client error on idle client:", error);
  });
});

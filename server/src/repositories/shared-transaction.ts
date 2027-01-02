import type { PoolClient } from "pg";
import { withTransaction } from "../db/with-transaction.js";

export async function runInTransaction<T>(
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return withTransaction(work);
}

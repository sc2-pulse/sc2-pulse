import { chunks } from "../domain/collections";

/**
 * Batches of a server limit, requested in parallel like legacy
 * `SC2PulseAPI.batchExecute`; results are concatenated in order.
 */
export async function batched<P, T>(
  params: readonly P[],
  batchSize: number,
  fetchBatch: (batch: P[]) => Promise<readonly T[] | null>,
): Promise<readonly T[]> {
  const results = await Promise.all(chunks(params, batchSize).map(fetchBatch));
  return results.flatMap((result) => result ?? []);
}

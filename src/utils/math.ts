export interface RankedMatch<T> {
  item: T;
  score: number;
  percentage: number;
}

/**
 * Computes cosine similarity between two numeric embedding vectors.
 * Returns 0 if vectors are empty, mismatched in length, or zero-magnitude.
 */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0 || !Number.isFinite(denom)) {
    return 0;
  }

  const raw = dot / denom;
  return Math.max(-1, Math.min(1, raw));
}

/**
 * Converts a cosine similarity score [-1, 1] into a clamped 0..100 display percentage.
 */
export function similarityToPercent(score: number): number {
  if (!Number.isFinite(score)) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(1, score));
  return Math.round(clamped * 1000) / 10;
}

/**
 * Ranks candidate items descending by cosine similarity against a query vector.
 */
export function rankBySimilarity<T>(
  queryVector: readonly number[],
  entries: ReadonlyArray<{ item: T; vector: readonly number[] }>,
  limit?: number
): RankedMatch<T>[] {
  const ranked = entries
    .map(({ item, vector }) => {
      const score = cosineSimilarity(queryVector, vector);
      return {
        item,
        score,
        percentage: similarityToPercent(score),
      };
    })
    .sort((x, y) => y.score - x.score);

  if (typeof limit === 'number' && limit >= 0) {
    return ranked.slice(0, limit);
  }
  return ranked;
}

/**
 * Formats byte sizes cleanly in Arabic-friendly units.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 بايت';
  if (bytes < 1024) return `${Math.round(bytes)} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`;
}

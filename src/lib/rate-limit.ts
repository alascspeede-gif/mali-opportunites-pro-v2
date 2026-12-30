// Limitation de débit élémentaire en mémoire (fenêtre glissante par clé).
// Défense de première ligne contre les rafales naïves ; à consolider en
// phase 3 côté base de données ou via un magasin partagé (serverless).
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, max: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  buckets.set(key, hits);
  if (hits.length >= max) return true;
  hits.push(now);
  buckets.set(key, hits);
  return false;
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

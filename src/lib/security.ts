import crypto from "crypto";

/**
 * Hash a secret token or OTP with SHA-256 before storing in PostgreSQL.
 */
export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/**
 * Generate a cryptographically secure random URL-safe token.
 */
export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/**
 * Generate a 6-digit numeric OTP using CSPRNG.
 */
export function generateOtp(): string {
  const num = crypto.randomInt(100000, 1000000);
  return String(num);
}

/**
 * Generate a signed opaque QR pass token containing NO personal information.
 */
export function generatePassToken(teamId: string): string {
  const secret = process.env.QR_SIGNING_SECRET || "dev-only-insecure-secret-change-in-production";
  const nonce = crypto.randomBytes(16).toString("base64url");
  const payload = `${teamId.slice(0, 8)}.${nonce}`;
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url")
    .slice(0, 22);
  return `${payload}.${signature}`;
}

/**
 * Simple in-memory sliding-window rate limiter for API routes.
 * For multi-instance production deployments, replace or back with Redis / Upstash.
 */
const rateLimitStore = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (rateLimitStore.get(key) || []).filter((t) => t > windowStart);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  rateLimitStore.set(key, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

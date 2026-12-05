import 'server-only'

/**
 * Domain used in copied links and QR Codes once deployed, so codes generated from any
 * deployment always point to the live site. Returns null in development, where the
 * browser's own origin is used instead.
 */
export function getProductionUrl(): string | null {
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (process.env.NODE_ENV !== 'production' || !domain) return null
  return `https://${domain}`
}

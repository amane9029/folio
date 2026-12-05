import { isIP } from "node:net";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

function normalizeIp(value: string | null): string | null {
  const ip = value?.trim() ?? "";
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6 || ip.includes("%")) return null;

  return new URL(`http://[${ip}]/`).hostname.slice(1, -1);
}

function readExitCountries(): Map<string, string> | null {
  const raw = process.env.REGION_TESTER_EXIT_COUNTRIES;
  if (!raw) return null;

  let config: unknown;
  try {
    config = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!config || typeof config !== "object" || Array.isArray(config)) return null;

  const countries = new Map<string, string>();
  for (const [address, country] of Object.entries(config)) {
    const ip = normalizeIp(address);
    if (!ip || typeof country !== "string" || !/^[A-Z]{2}$/.test(country)) return null;
    if (countries.has(ip) && countries.get(ip) !== country) return null;
    countries.set(ip, country);
  }

  return countries.size > 0 ? countries : null;
}

export function GET(request: Request): Response {
  const countries = readExitCountries();
  if (!countries) {
    return Response.json({ error: "Verifier unavailable" }, { status: 503, headers });
  }

  // Use the address observed by Vercel's ingress.
  const ip = normalizeIp(request.headers.get("x-vercel-forwarded-for"));
  const country = ip && countries.get(ip);
  if (!country) {
    return Response.json({ error: "Unrecognized VPN exit" }, { status: 403, headers });
  }

  return Response.json({ ip, country_code: country }, { headers });
}

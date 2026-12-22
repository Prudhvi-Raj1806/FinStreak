// CORS for the sync API. Only the FinStreak sites may call it from a browser.
// The phone app is not a browser and sends no Origin header, so it is not
// affected. Calls carry a Firebase ID token in the Authorization header, never
// cookies, so an allowlist adds a second barrier rather than being the only one.
const PRODUCTION_ORIGINS = [
  "https://www.finstreak.app",
  "https://finstreak.app",
  "https://dashboard.finstreak.app",
];

// Local development servers (Expo web and next dev). Never allowed in production.
const DEVELOPMENT_ORIGINS = ["http://localhost:8081", "http://localhost:3000", "http://localhost:3010"];

function allowedOrigins(): string[] {
  return process.env.NODE_ENV === "production"
    ? PRODUCTION_ORIGINS
    : [...PRODUCTION_ORIGINS, ...DEVELOPMENT_ORIGINS];
}

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
  if (origin && allowedOrigins().includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

/** Adds CORS headers to a response, for the caller's origin only. */
export function withCors(request: Request, response: Response): Response {
  for (const [key, value] of Object.entries(corsHeaders(request))) {
    response.headers.set(key, value);
  }
  return response;
}

/** Answers a browser's preflight request. */
export function preflight(request: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

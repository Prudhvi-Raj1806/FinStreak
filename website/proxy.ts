import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// dashboard.finstreak.app serves the Flutter web app (public/app) at its root.
// Rewrite the root path to the app's index.html; the browser URL is unchanged.
export function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  const isDashboardHost = host.startsWith("dashboard.");

  if (isDashboardHost && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/app/index.html";
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/((?!_next|favicon.ico|.*\\..*).*)"],
};

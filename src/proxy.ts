import { NextRequest, NextResponse } from "next/server";

const ROOT_DOMAIN = "biotechnologygateway.com";

/** Stamps the request path on a header so layouts can enforce per-path rules (e.g. admin MFA). */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname);

  // Partner subdomains: <slug>.biotechnologygateway.com serves that org's profile as its homepage.
  // The [id] route resolves slug-or-id and 404s unknown slugs; other paths pass through untouched.
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const suffix = `.${ROOT_DOMAIN}`;
  const sub = host.endsWith(suffix) ? host.slice(0, -suffix.length) : "";
  if (sub && sub !== "www" && !sub.includes(".") && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = `/partners/${sub}`;
    return NextResponse.rewrite(url, { request: { headers } });
  }

  return NextResponse.next({ request: { headers } });
}

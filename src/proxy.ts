import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(process.env.AUTH_SECRET ?? "dev-secret-change-me-in-env-local-32chars");

export async function proxy(req: NextRequest) {
  const t = req.cookies.get("session")?.value;
  let ok = false;
  if (t) { try { await jwtVerify(t, SECRET); ok = true; } catch {} }
  const { pathname } = req.nextUrl;
  const isAuthPage = pathname === "/login" || pathname === "/register";
  if (!ok && !isAuthPage) return NextResponse.redirect(new URL("/login", req.url));
  if (ok && isAuthPage) return NextResponse.redirect(new URL("/dashboard", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/login", "/register"] };

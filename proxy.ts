import { NextResponse, type NextRequest } from "next/server";

// Optional team password for the whole board (pages and API). Set BOARD_PASSWORD to turn it on.
// The browser shows its own sign-in box once; any username works.
export function proxy(request: NextRequest) {
  const password = process.env.BOARD_PASSWORD;
  if (!password) return NextResponse.next();
  const auth = request.headers.get("authorization") || "";
  if (auth.startsWith("Basic ")) {
    try {
      const decoded = atob(auth.slice(6));
      if (decoded.slice(decoded.indexOf(":") + 1) === password) return NextResponse.next();
    } catch {}
  }
  return new NextResponse("Sign in to the brief board.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Brief board", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

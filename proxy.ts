import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/* Runs before every page: keeps the Supabase session cookie fresh, and sends
   anyone who isn't signed in to /sign-in. This is only the quick check;
   pages and actions check the account, its role and its device themselves
   (lib/auth.ts), and Row Level Security guards the data. */

// /api/mux/webhook checks Mux's signature instead.
const PUBLIC = [/^\/sign-in(\/|$)/, /^\/invite\//, /^\/api\/calendar\//, /^\/api\/mux\/webhook$/];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  // Refreshes an expired access token. Don't run code between creating the
  // client and this call (Supabase SSR guidance).
  const { data } = await supabase.auth.getClaims();

  const path = request.nextUrl.pathname;
  if (!data?.claims && !PUBLIC.some((p) => p.test(path))) {
    const signIn = request.nextUrl.clone();
    signIn.pathname = "/sign-in";
    signIn.search = "";
    const redirect = NextResponse.redirect(signIn);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}

export const config = {
  // Everything except Next's own files and the public folder's images and icons.
  matcher: ["/((?!_next/static|_next/image|brand/|favicon.ico|icon.png|apple-icon.png|.*\.(?:png|jpg|jpeg|svg|webp|mp4)$).*)"],
};

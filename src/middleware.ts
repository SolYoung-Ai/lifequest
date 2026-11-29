import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * 路由守卫：
 * - 未登录访问 /app/* → 重定向 /login
 * - 已登录但未完成引导 → 重定向 /onboarding
 * - 已完成引导访问登录/注册/引导页 → 重定向 /app
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // 未配置 Supabase 时不阻断本地骨架渲染（生产环境必须配置）。
  if (!url || !anonKey) {
    return response;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        cookies.forEach((cookie) => {
          request.cookies.set(cookie.name, cookie.value);
          const next = NextResponse.next({ request });
          next.cookies.set(cookie.name, cookie.value, cookie.options);
          response = next;
        });
      },
    },
  });

  let user;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    return response;
  }

  const path = request.nextUrl.pathname;
  const isProtected = path.startsWith("/app");
  const isAuthPage = path === "/login" || path === "/register";
  const isOnboarding = path === "/onboarding";

  if (!user && isProtected) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (user) {
    let completed = false;
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("onboarding_completed")
        .eq("id", user.id)
        .single();
      completed = profile?.onboarding_completed ?? false;
    } catch {
      completed = false;
    }

    if (isProtected && !completed) {
      return NextResponse.redirect(new URL("/onboarding", request.url));
    }
    if (completed && (isAuthPage || isOnboarding)) {
      return NextResponse.redirect(new URL("/app", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/app/:path*", "/login", "/register", "/onboarding"],
};

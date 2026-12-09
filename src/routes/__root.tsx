import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  useNavigate,
  redirect,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "@/lib/auth-context";
import { SignInModal } from "@/components/SignInModal";
import { Toaster } from "@/components/ui/sonner";
import { CoinsProvider } from "@/lib/rewards-context";
import { getIsSignedIn, getCurrentUser, getIsAdmin, getIsStaff } from "@/lib/auth-helpers";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: ({ location }) => {
    // Auth state is persisted in client localStorage / cookies.
    // SSR must not attempt redirecting based on localStorage because window is undefined.
    if (typeof window === "undefined") {
      return;
    }

    const isAuthed = getIsSignedIn();
    const user = getCurrentUser();
    const pathname = location.pathname;

    const publicPaths = ["/", "/auth", "/login", "/signup"];
    const isPublic = publicPaths.includes(pathname);

    // 1. Unauthenticated users visiting any protected route -> redirect to /auth with return URL
    if (!isAuthed && !isPublic) {
      throw redirect({
        to: "/auth",
        search: { redirect: pathname },
      });
    }

    // 1b. Logged-in users visiting landing page "/" -> redirect to their dashboard
    if (isAuthed && pathname === "/") {
      if (user?.role === "admin") {
        throw redirect({ to: "/admin/dashboard" });
      } else {
        throw redirect({ to: "/staff/dashboard" });
      }
    }

    // 2. Logged-in users visiting /auth, /login, or /signup -> redirect to return URL or role dashboard
    if (isAuthed && (pathname === "/auth" || pathname === "/login" || pathname === "/signup")) {
      const searchParams = new URLSearchParams(window.location.search);
      const target = searchParams.get("redirect");
      if (
        target &&
        target !== "/" &&
        target !== "/auth" &&
        target !== "/login" &&
        target !== "/signup"
      ) {
        if (user?.role === "admin" && !target.startsWith("/staff")) {
          throw redirect({ to: target as any });
        }
        if (user?.role === "staff" && !target.startsWith("/admin")) {
          throw redirect({ to: target as any });
        }
      }

      if (user?.role === "admin") {
        throw redirect({ to: "/admin/dashboard" });
      } else {
        throw redirect({ to: "/staff/dashboard" });
      }
    }

    // 3. Staff cannot access /admin or /admin/* routes
    if (
      isAuthed &&
      user?.role === "staff" &&
      (pathname === "/admin" || pathname.startsWith("/admin/"))
    ) {
      throw redirect({ to: "/staff/dashboard" });
    }

    // 4. Admin cannot access /staff or /staff/* routes
    if (
      isAuthed &&
      user?.role === "admin" &&
      (pathname === "/staff" || pathname.startsWith("/staff/"))
    ) {
      throw redirect({ to: "/admin/dashboard" });
    }
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "SYRA SOLUTIONS — Enterprise Merit Portal" },
      {
        name: "description",
        content: "SYRA SOLUTIONS: tasks, recognition, merit coins, and enterprise leaderboard.",
      },
      { name: "author", content: "SYRA SOLUTIONS" },
      { property: "og:title", content: "SYRA SOLUTIONS — Enterprise Merit Portal" },
      {
        property: "og:description",
        content: "SYRA SOLUTIONS: tasks, recognition, merit coins, and enterprise leaderboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@SyraSolutions" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/syra-logo.jpg", type: "image/jpeg" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const routerState = useRouterState();
  const navigate = useNavigate();

  // Central client-side route guard synchronization
  useEffect(() => {
    const pathname = routerState.location.pathname;
    const isAuthed = getIsSignedIn();
    const user = getCurrentUser();
    const publicPaths = ["/", "/auth", "/login", "/signup"];

    if (!isAuthed && !publicPaths.includes(pathname)) {
      navigate({
        to: "/auth",
        search: { redirect: pathname },
        replace: true,
      });
    } else if (isAuthed) {
      if (pathname === "/" || pathname === "/auth" || pathname === "/login" || pathname === "/signup") {
        if (user?.role === "admin") {
          navigate({ to: "/admin/dashboard", replace: true });
        } else {
          navigate({ to: "/staff/dashboard", replace: true });
        }
      } else if (
        user?.role === "staff" &&
        (pathname === "/admin" || pathname.startsWith("/admin/"))
      ) {
        navigate({ to: "/staff/dashboard", replace: true });
      } else if (
        user?.role === "admin" &&
        (pathname === "/staff" || pathname.startsWith("/staff/"))
      ) {
        navigate({ to: "/admin/dashboard", replace: true });
      }
    }
  }, [routerState.location.pathname, navigate]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CoinsProvider>
          <div className="min-h-screen w-full">
            {/* Required: nested routes render here */}
            <Outlet />
            <SignInModal />
            <Toaster />
          </div>
        </CoinsProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

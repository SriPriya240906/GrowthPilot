
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  redirect,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { ClerkProvider } from "@clerk/tanstack-react-start";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { getAuthState } from "../lib/auth";
import { useAppInit } from "../services/use-app-init";
import { useWorkflowIntegration } from "../hooks/use-workflow-integration";
import { useWorkflowExecutions } from "../hooks/use-workflow";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { GrowthPlanDialogProvider } from "@/components/growth-plan/growth-plan-context";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { AppStoreProvider, useAppStore, useWorkspace } from "@/store/app-store";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This page doesn't exist. Your AI team is still working on the Overview.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Back to Overview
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
    reportLovableError(error, {
      boundary: "tanstack_root_error_component",
    });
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

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  beforeLoad: async ({ location }) => {
    // Public authentication routes - includes Clerk intermediate routes
    const isPublicRoute =
      location.pathname === "/sign-in" ||
      location.pathname.startsWith("/sign-in/") ||
      location.pathname === "/sign-up" ||
      location.pathname.startsWith("/sign-up/");

    console.log("[beforeLoad]", {
      pathname: location.pathname,
      isPublicRoute,
      timestamp: new Date().toISOString(),
    });

    if (isPublicRoute) {
      console.log("[beforeLoad] Public route, skipping auth check");
      return;
    }

    const authState = await getAuthState();

    console.log("[beforeLoad] authState:", authState);

    if (!authState.isAuthenticated) {
      console.log("[beforeLoad] NOT authenticated, redirecting to /sign-in");
      console.trace("[beforeLoad] redirect stack trace");
      throw redirect({ to: "/sign-in" });
    }

    return { authState };
  },

  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        title: "GrowthPilot AI — Autonomous AI growth team for local businesses",
      },
      {
        name: "description",
        content:
          "GrowthPilot AI coordinates specialized AI agents to research, audit, plan and run growth for restaurants, cafes and local businesses.",
      },
      { name: "author", content: "GrowthPilot AI" },
      { property: "og:title", content: "GrowthPilot AI" },
      {
        property: "og:description",
        content:
          "An autonomous multi-agent digital growth firm for small businesses.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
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
  const pathname = useLocation({
    select: (location) => location.pathname,
  });

  const isAuthPage =
    pathname === "/sign-in" ||
    pathname.startsWith("/sign-in/") ||
    pathname === "/sign-up" ||
    pathname.startsWith("/sign-up/");

  return (
    <ClerkProvider>
      <QueryClientProvider client={queryClient}>
        <AppStoreProvider>
          <RootContent isAuthPage={isAuthPage} />
          <Toaster position="bottom-right" />
        </AppStoreProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function RootContent({ isAuthPage }: { isAuthPage: boolean }) {
  // Initialize app by loading businesses from API
  useAppInit();

  // Get workspace and business ID for workflow integration
  const workspace = useWorkspace();
  const businessId = workspace?.id ?? null;

  // Fetch most recent execution for this business
  const { mostRecent: execution } = useWorkflowExecutions(businessId);
  const executionId = execution?.id ?? null;

  // Integrate real workflow data into the store
  useWorkflowIntegration(businessId, executionId);

  return isAuthPage ? (
    <Outlet />
  ) : (
    <SidebarProvider>
      <GrowthPlanDialogProvider>
        <div className="flex min-h-screen w-full">
          <AppSidebar />
          <SidebarInset className="min-w-0 bg-background">
            <TopBar />
            <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-6 md:py-8">
              <Outlet />
            </main>
          </SidebarInset>
        </div>
      </GrowthPlanDialogProvider>
    </SidebarProvider>
  );
}


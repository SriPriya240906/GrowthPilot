import { SignIn } from "@clerk/tanstack-react-start";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@clerk/tanstack-react-start";
import { useRouter } from "@tanstack/react-router";

function SignInCatchAllPage() {
  const { isSignedIn, isLoaded, userId } = useAuth();
  const router = useRouter();

  useEffect(() => {
    console.log("[SignInCatchAllPage] Component mounted");
  }, []);

  useEffect(() => {
    console.log("[SignInCatchAllPage] Auth state changed:", {
      isLoaded,
      isSignedIn,
      userId,
    });

    // Once fully loaded and signed in, navigate to dashboard
    if (isLoaded && isSignedIn && userId) {
      console.log("[SignInCatchAllPage] User is signed in, navigating to dashboard");
      router.navigate({ to: "/" });
    }
  }, [isLoaded, isSignedIn, userId, router]);

  useEffect(() => {
    // Monitor any redirects or navigation that might happen
    const originalPushState = window.history.pushState;
    const originalReplaceState = window.history.replaceState;
    
    window.history.pushState = function(...args) {
      console.log("[SignInCatchAllPage] pushState called with:", args[2]);
      return originalPushState.apply(window.history, args);
    };
    
    window.history.replaceState = function(...args) {
      console.log("[SignInCatchAllPage] replaceState called with:", args[2]);
      return originalReplaceState.apply(window.history, args);
    };
    
    return () => {
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <SignIn
        signUpUrl="/sign-up"
      />
    </main>
  );
}

export const Route = createFileRoute("/sign-in/$")({
  component: SignInCatchAllPage,
});

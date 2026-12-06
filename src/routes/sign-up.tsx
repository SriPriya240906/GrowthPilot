
import { SignUp } from "@clerk/tanstack-react-start";
import { createFileRoute } from "@tanstack/react-router";

function SignUpPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <SignUp
        forceRedirectUrl="/"
        signInUrl="/sign-in"
      />
    </main>
  );
}

export const Route = createFileRoute("/sign-up")({
  component: SignUpPage,
});


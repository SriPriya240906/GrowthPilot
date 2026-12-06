
import { createServerFn } from "@tanstack/react-start";
import { auth } from "@clerk/tanstack-react-start/server";
import { clerkClient } from "@clerk/tanstack-react-start/server";

/**
 * Reads the authenticated Clerk session on the server.
 *
 * This function never trusts a user ID supplied by the browser.
 * FastAPI will independently verify Clerk tokens for backend requests.
 */
export const getAuthState = createServerFn({ method: "GET" }).handler(
  async () => {
    const { userId, orgId, orgRole, sessionId } = await auth();

    // Diagnostic logging (remove in production)
    console.log("[getAuthState]", {
      userId,
      isAuthenticated: Boolean(userId),
      orgId: orgId ?? null,
      orgRole: orgRole ?? null,
      sessionId: sessionId ?? null,
    });

    return {
      isAuthenticated: Boolean(userId),
      userId,
      orgId: orgId ?? null,
      orgRole: orgRole ?? null,
      sessionId: sessionId ?? null,
    };
  },
);

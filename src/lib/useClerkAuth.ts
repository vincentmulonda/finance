import { useAuth } from "@clerk/clerk-react";
import { useConvexAuth } from "convex/react";
import { useEffect } from "react";

/**
 * Hook to sync Clerk authentication with Convex
 * This ensures that Convex can validate Clerk tokens for secure backend access
 */
export function useClerkAuth() {
  const { getToken } = useAuth();
  const { isLoading, isAuthenticated } = useConvexAuth();

  useEffect(() => {
    if (isAuthenticated && getToken) {
      // Get the Clerk token and it will be automatically passed to Convex
      getToken({ template: "convex" }).catch(console.error);
    }
  }, [isAuthenticated, getToken]);

  return { isLoading, isAuthenticated };
}

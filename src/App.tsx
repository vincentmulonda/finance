import React, { ReactNode } from "react";
import { ClerkProvider, SignedIn, UserButton, useUser } from "@clerk/clerk-react";
import { ConvexProvider, ConvexReactClient, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { ClerkLoginForm } from "./components/ClerkLoginForm";
import { Toaster } from "sonner";
import { MemberDashboard } from "./components/MemberDashboard";
import { AdminDashboard } from "./components/AdminDashboard";
import { ProfileSetup } from "./components/ProfileSetup";
import { ThemeToggle } from "./components/ThemeToggle";

// Get environment variables with fallbacks
const convexUrl = import.meta.env.VITE_CONVEX_URL;
const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

// Debug log environment variables
console.log("Environment check:", {
  convexUrl: convexUrl ? "✓ Set" : "✗ Missing",
  clerkKey: clerkKey ? "✓ Set" : "✗ Missing",
});

if (!convexUrl) {
  console.error("VITE_CONVEX_URL is not set in .env.local");
}
if (!clerkKey) {
  console.error("VITE_CLERK_PUBLISHABLE_KEY is not set in .env.local");
}

const convex = new ConvexReactClient(convexUrl || "");

// Simple error boundary using React.Component
class SimpleErrorBoundary extends React.Component<
  { children: ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    console.error("Error caught by boundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
          <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-red-200 dark:border-red-800">
            <h1 className="text-2xl font-bold text-red-600 dark:text-red-400 mb-4">Something went wrong</h1>
            <p className="text-gray-700 dark:text-gray-300 mb-2 text-sm">{this.state.error?.message || "An unexpected error occurred"}</p>
            <details className="text-xs text-gray-500 dark:text-gray-400 mb-4 mt-4">
              <summary className="cursor-pointer font-medium">Error details</summary>
              <pre className="mt-2 bg-gray-100 dark:bg-gray-900 p-2 rounded overflow-auto max-h-40 text-xs">
                {this.state.error?.stack}
              </pre>
            </details>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.href = "/";
              }}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  if (!clerkKey) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-50">
        <div className="text-center p-6 bg-white rounded-lg shadow-lg">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Configuration Error</h1>
          <p className="text-gray-700 mb-4">VITE_CLERK_PUBLISHABLE_KEY is not configured</p>
          <p className="text-sm text-gray-500">Please check your .env.local file</p>
        </div>
      </div>
    );
  }

  return (
    <SimpleErrorBoundary>
      <ClerkProvider publishableKey={clerkKey}>
        <ConvexProvider client={convex}>
          <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 transition-colors duration-300 w-full">
            <header className="sticky top-0 z-10 bg-white/90 dark:bg-gray-800/90 backdrop-blur-lg h-16 flex justify-between items-center border-b border-gray-200 dark:border-gray-700 shadow-sm transition-all duration-300 w-full">
              <div className="flex items-center space-x-3 px-4 flex-1">
                <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30 flex-shrink-0">
                  <span className="text-white font-bold text-sm">PM</span>
                </div>
              </div>
              <div className="flex items-center space-x-4 px-4">
                <div className="hidden sm:block">
                  <ThemeToggle />
                </div>
                <SignedIn>
                  <UserButton 
                    appearance={{
                      elements: {
                        userButtonAvatarBox: "w-10 h-10 rounded-lg",
                      },
                    }}
                  />
                </SignedIn>
              </div>
            </header>
            <main className="flex-1 p-4 sm:p-6 transition-all duration-300 w-full overflow-auto">
              <Content />
            </main>
            <Toaster
              position="top-right"
              toastOptions={{
                className: "dark:bg-gray-700 dark:text-white",
              }}
            />
          </div>
        </ConvexProvider>
      </ClerkProvider>
    </SimpleErrorBoundary>
  );
}

function Content() {
  const { user, isLoaded } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  // Debug logging for troubleshooting
  if (import.meta.env.DEV) {
    console.log("Content render:", {
      isLoaded,
      hasUser: !!user,
      userEmail: userEmail || "(not set)",
    });
  }

  // Always call useQuery at the top level - pass undefined when userEmail is empty
  const currentMember = useQuery(
    api.members.getMemberByEmailIncludeInactive, 
    user && userEmail ? { email: userEmail } : undefined
  );

  // Debug logging
  if (import.meta.env.DEV && currentMember !== undefined) {
    console.log("Member query result:", {
      hasMember: !!currentMember,
      role: currentMember?.role,
      fullName: currentMember?.fullName,
      isActive: currentMember?.isActive,
    });
  }

  // Show loading while Clerk is initializing
  if (!isLoaded) {
    return (
      <div className="flex justify-center items-center min-h-screen w-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="flex flex-col items-center space-y-4">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-blue-200 dark:border-blue-800 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-transparent border-t-blue-600 rounded-full animate-spin"></div>
          </div>
          <p className="text-gray-600 dark:text-gray-400 text-sm font-medium animate-pulse">Initializing application...</p>
        </div>
      </div>
    );
  }

  // Show loading state while Clerk is loading user info
  if (isLoaded && user && !userEmail) {
    return (
      <div className="flex justify-center items-center min-h-screen w-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="flex flex-col items-center space-y-4">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-blue-200 dark:border-blue-800 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-transparent border-t-blue-600 rounded-full animate-spin"></div>
          </div>
          <p className="text-gray-600 dark:text-gray-400 text-sm font-medium animate-pulse">Loading your account...</p>
        </div>
      </div>
    );
  }

  // Show loading state while querying member data (only when user is signed in and has email)
  if (user && userEmail && currentMember === undefined) {
    return (
      <div className="flex justify-center items-center min-h-screen w-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="flex flex-col items-center space-y-4">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-blue-200 dark:border-blue-800 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-transparent border-t-blue-600 rounded-full animate-spin"></div>
          </div>
          <p className="text-gray-600 dark:text-gray-400 text-sm font-medium animate-pulse">Loading profile...</p>
        </div>
      </div>
    );
  }

  // Show signed out content
  if (!user) {
    return (
      <div className="max-w-md mx-auto mt-8 sm:mt-20 animate-fadeIn">
        <div className="text-center mb-8 animate-slideDown">
          <div className="w-20 h-20 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-blue-500/30 transform hover:scale-105 transition-transform duration-300">
            <span className="text-white font-bold text-2xl">PM</span>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl shadow-gray-200/50 dark:shadow-gray-900/50 p-6 sm:p-8 animate-scaleIn">
          <ClerkLoginForm />

          <div className="mt-6 p-5 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/30">
            <h3 className="font-semibold text-blue-800 dark:text-blue-300 mb-3 flex items-center">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Features:
            </h3>
            <ul className="text-sm text-blue-700 dark:text-blue-400 space-y-2">
              <li className="flex items-center"><span className="mr-2">•</span> Submit monthly contributions</li>
              <li className="flex items-center"><span className="mr-2">•</span> Request loans when needed</li>
              <li className="flex items-center"><span className="mr-2">•</span> Chat with other members</li>
              <li className="flex items-center"><span className="mr-2">•</span> View your contribution history</li>
              <li className="flex items-center"><span className="mr-2">•</span> Monitor partnership activities</li>
            </ul>
          </div>
        </div>

        {/* Mobile Theme Toggle */}
        <div className="sm:hidden mt-6 flex justify-center">
          <ThemeToggle />
        </div>
      </div>
    );
  }

  // User is signed in - determine what to show
  // Note: currentMember can be:
  // - null: user has no profile (new user needs to create one)
  // - object with isActive=true: active member with full access
  // - object with isActive=false: inactive member (can view profile but not access features)

  try {
    return (
      <div className="max-w-7xl mx-auto animate-fadeIn">
        {/* User is signed in but has no profile - show ProfileSetup */}
        {!currentMember ? (
          <ProfileSetup />
        ) : !currentMember.isActive ? (
          /* Inactive member - show deactivation notice only */
          <div className="max-w-4xl mx-auto">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-orange-500 to-red-500 px-8 py-6">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Account Deactivated</h2>
                    <p className="text-orange-100 text-sm">Your account has been deactivated. Please contact an administrator.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : currentMember.role === "sudoAccountant" ? (
          /* Admin user - show AdminDashboard */
          <AdminDashboard />
        ) : (
          /* Regular member - show MemberDashboard */
          <MemberDashboard />
        )}
      </div>
    );
  } catch (error) {
    console.error("Error in Content component:", error);
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="text-center p-6 bg-white dark:bg-gray-800 rounded-lg shadow-lg max-w-md">
          <h2 className="text-xl font-bold text-red-600 dark:text-red-400 mb-4">Failed to load dashboard</h2>
          <p className="text-gray-700 dark:text-gray-300 mb-4 text-sm">{error instanceof Error ? error.message : "An unknown error occurred"}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }
}


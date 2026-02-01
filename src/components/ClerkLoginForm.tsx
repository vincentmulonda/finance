import { SignInButton, SignUpButton } from "@clerk/clerk-react";
import { useState } from "react";

export function ClerkLoginForm() {
  const [showSignUp, setShowSignUp] = useState(false);

  return (
    <div className="w-full space-y-4">
      {!showSignUp ? (
        <>
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Sign in to your account
            </p>
            <SignInButton
              forceRedirectUrl="/"
              mode="modal"
            >
              <button className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 px-4 rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2">
                Sign In
              </button>
            </SignInButton>
          </div>

          <div className="text-center text-sm text-gray-600 dark:text-gray-400">
            <span>Don't have an account? </span>
            <button
              onClick={() => setShowSignUp(true)}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline font-medium cursor-pointer transition-colors"
            >
              Sign up
            </button>
          </div>
        </>
      ) : (
        <>
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Create a new account
            </p>
            <SignUpButton
              forceRedirectUrl="/"
              mode="modal"
            >
              <button className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 px-4 rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2">
                Sign Up
              </button>
            </SignUpButton>
          </div>

          <div className="text-center text-sm text-gray-600 dark:text-gray-400">
            <span>Already have an account? </span>
            <button
              onClick={() => setShowSignUp(false)}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline font-medium cursor-pointer transition-colors"
            >
              Sign in
            </button>
          </div>
        </>
      )}
    </div>
  );
}

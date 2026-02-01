import { useState, useEffect } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

export function LoginForm() {
  const { signIn } = useAuthActions();
  const [flow, setFlow] = useState<"signIn" | "signUp">("signIn");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [shakeError, setShakeError] = useState(false);

  // Email validation
  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Password strength indicator
  const getPasswordStrength = (password: string) => {
    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    return strength;
  };

  const passwordStrength = getPasswordStrength(password);
  const passwordStrengthColor = passwordStrength === 0 ? "bg-gray-200" : 
    passwordStrength <= 2 ? "bg-red-500" : 
    passwordStrength === 3 ? "bg-yellow-500" : "bg-green-500";

  useEffect(() => {
    if (email && !validateEmail(email)) {
      setEmailError("Please enter a valid email address");
    } else {
      setEmailError("");
    }
  }, [email]);

  useEffect(() => {
    if (password.length > 0 && password.length < 6) {
      setPasswordError("Password must be at least 6 characters");
    } else {
      setPasswordError("");
    }
  }, [password]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate before submitting
    if (!validateEmail(email)) {
      setEmailError("Please enter a valid email address");
      setShakeError(true);
      setTimeout(() => setShakeError(false), 500);
      return;
    }

    if (password.length < 6) {
      setPasswordError("Password must be at least 6 characters");
      setShakeError(true);
      setTimeout(() => setShakeError(false), 500);
      return;
    }

    setSubmitting(true);
    const formData = new FormData(e.target as HTMLFormElement);
    formData.set("flow", flow);
    
    signIn("password", formData).then(() => {
      // Sign in successful - the redirect will happen automatically
    }).catch((error: any) => {
      let toastTitle = "";

      const msg = String(error?.message || "").toLowerCase();
      const isEmailTaken = /already (in use|used|taken)|email already|user already|account exists/.test(msg);

      if (msg.includes("invalid password")) {
        toastTitle = "Invalid password. Please try again.";
      } else if (msg.includes("no account found") || msg.includes("no account")) {
        toastTitle = "No account found with this email. Please sign up.";
      } else if (msg.includes("account not activated")) {
        toastTitle = "Your account is not active. Please contact an administrator.";
      } else if (flow === "signUp" && isEmailTaken) {
        toastTitle = "That email is already taken. Try signing in instead.";
      } else {
        toastTitle =
          flow === "signIn"
            ? "Could not sign in, did you mean to sign up?"
            : "Could not sign up, did you mean to sign in?";
      }

      toast.error(toastTitle);
      setSubmitting(false);
      setShakeError(true);
      setTimeout(() => setShakeError(false), 500);
    });
  };

  const requestReset = useMutation(api.notifications.requestPasswordReset);
  const resetWithPassphrase = useMutation(api.notifications.resetPasswordWithPassphrase);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [resetPassphrase, setResetPassphrase] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");

  const handleReset = async () => {
    if (!validateEmail(email)) {
      toast.error("Please enter your account email to request a reset");
      return;
    }

    // Open dialog for passphrase entry or admin notification
    setResetPassphrase("");
    setResetError("");
    setShowResetDialog(true);
  };

  const handleResetWithPassphrase = async () => {
    if (!resetPassphrase.trim()) {
      setResetError("Please enter your recovery phrase or choose 'Notify admins'.");
      return;
    }

    setResetLoading(true);
    setResetError("");
    try {
      const res = await resetWithPassphrase({ email, passphrase: resetPassphrase.trim() });
      const temp = res?.temp;
      if (!temp) {
        throw new Error("No temporary password returned");
      }

      // Attempt to auto sign-in with the temporary password
      // Try common field names in case the auth provider expects username instead of email
      let signedIn = false;
      const attempts = [
        { key: "email", value: email },
        { key: "username", value: email },
      ];

      for (const attempt of attempts) {
        const formData = new FormData();
        formData.set(attempt.key, attempt.value);
        formData.set("password", temp);
        formData.set("flow", "signIn");
        try {
          await signIn("password", formData);
          signedIn = true;
          break;
        } catch (_) {
          // try next
        }
      }

      if (signedIn) {
        toast.success("Signed in with temporary password. Please update your password in profile.");
        setShowResetDialog(false);
      } else {
        // Show the temp password prominently so user can copy it and sign in manually
        setResetError("");
        setResetPassphrase("");
        setShowResetDialog(false);
        toast.success(`Temporary password: ${temp}`);
      }
    } catch (e: any) {
      setResetError(e?.message || "Passphrase verification failed");
    } finally {
      setResetLoading(false);
    }
  };

  const handleNotifyAdmins = async () => {
    setResetLoading(true);
    setResetError("");
    try {
      await requestReset({ email });
      toast.success("Password reset request sent to administrators");
      setShowResetDialog(false);
    } catch (e: any) {
      setResetError(e?.message || "Failed to request password reset");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className={`w-full ${shakeError ? "animate-shake" : ""}`}>
      <form
        className="flex flex-col gap-5"
        onSubmit={handleSubmit}
      >
        {/* Email Input */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
            </svg>
          </div>
          <input
            className={`w-full pl-10 pr-4 py-3 bg-white dark:bg-gray-700 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 ${
              emailError 
                ? "border-red-500 focus:ring-red-500" 
                : "border-gray-300 dark:border-gray-600"
            }`}
            type="email"
            name="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        {emailError && <p className="text-sm text-red-500 animate-fadeIn">{emailError}</p>}
        
        {/* Password Input */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <input
            className={`w-full pl-10 pr-12 py-3 bg-white dark:bg-gray-700 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 ${
              passwordError 
                ? "border-red-500 focus:ring-red-500" 
                : "border-gray-300 dark:border-gray-600"
            }`}
            type={showPassword ? "text" : "password"}
            name="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {showPassword ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L8.464 8.464m1.414 1.414L8.464 8.464m5.656 5.656l1.415 1.415m-1.415-1.415l1.415 1.415M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            )}
          </button>
        </div>
        
        {/* Password Strength Indicator */}
        {password.length > 0 && (
          <div className="space-y-1 animate-fadeIn">
            <div className="flex gap-1 h-1">
              {[1, 2, 3, 4].map((level) => (
                <div
                  key={level}
                  className={`flex-1 rounded-full transition-colors duration-300 ${
                    level <= passwordStrength ? passwordStrengthColor : "bg-gray-200 dark:bg-gray-700"
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-gray-500">
              {passwordStrength === 0 && "Enter password"}
              {passwordStrength === 1 && "Weak"}
              {passwordStrength === 2 && "Fair"}
              {passwordStrength === 3 && "Good"}
              {passwordStrength === 4 && "Strong"}
            </p>
          </div>
        )}
        {passwordError && <p className="text-sm text-red-500 animate-fadeIn">{passwordError}</p>}

        {/* Submit Button */}
        <button 
          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 px-4 rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2" 
          type="submit" 
          disabled={submitting}
        >
          {submitting ? (
            <>
              <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Please wait...</span>
            </>
          ) : (
            flow === "signIn" ? "Sign in" : "Sign up"
          )}
        </button>
        
        {/* Toggle Sign In/Sign Up */}
        <div className="text-center text-sm text-gray-600 dark:text-gray-400">
          <span>
            {flow === "signIn"
              ? "Don't have an account? "
              : "Already have an account? "}
          </span>
          <button
            type="button"
            className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline font-medium cursor-pointer transition-colors"
            onClick={() => {
              setFlow(flow === "signIn" ? "signUp" : "signIn");
              setEmail("");
              setPassword("");
              setEmailError("");
              setPasswordError("");
            }}
          >
            {flow === "signIn" ? "Sign up instead" : "Sign in instead"}
          </button>
        </div>
        {flow === "signIn" && (
          <div className="text-center mt-3">
            <button
              type="button"
              onClick={() => { void handleReset(); }}
              className="text-sm text-red-600 dark:text-red-400 hover:underline"
            >
              Forgot password? Request reset
            </button>
          </div>
        )}
        {/* Reset Dialog */}
        {showResetDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/40" onClick={() => setShowResetDialog(false)} />
            <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-lg max-w-md w-full p-6 z-10">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">Account Recovery</h3>
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">Enter your recovery phrase to receive a temporary password, or notify administrators to handle the reset.</p>

              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Recovery Phrase</label>
              <input
                type="text"
                value={resetPassphrase}
                onChange={(e) => setResetPassphrase(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 mb-3"
                placeholder="Enter your recovery phrase (if you remember)"
              />
              {resetError && <p className="text-sm text-red-500 mb-3">{resetError}</p>}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => void handleResetWithPassphrase()}
                  disabled={resetLoading}
                  className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {resetLoading ? "Checking..." : "Use Recovery Phrase"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleNotifyAdmins()}
                  disabled={resetLoading}
                  className="flex-1 bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 py-2 px-4 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-50"
                >
                  {resetLoading ? "Sending..." : "Notify Admins"}
                </button>
              </div>
              <div className="text-right mt-3">
                <button
                  type="button"
                  onClick={() => setShowResetDialog(false)}
                  className="text-sm text-gray-600 dark:text-gray-300 hover:underline"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}


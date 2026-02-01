import { useState, useEffect } from "react";
import { useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { validateMalawianPhone, formatPhoneDisplay } from "../lib/phoneUtils";

export function ProfileSetup() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  
  const [username, setUsername] = useState(userEmail);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const [fullNameError, setFullNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [shakeError, setShakeError] = useState(false);

  const createProfile = useMutation(api.members.createMemberProfile);

  // Update username when user email loads
  useEffect(() => {
    if (userEmail && username !== userEmail) {
      setUsername(userEmail);
    }
  }, [userEmail]);

  // Username validation
  useEffect(() => {
    if (username.length > 0) {
      if (username.length < 3) {
        setUsernameError("Username must be at least 3 characters");
      } else if (!/^[a-zA-Z0-9_@.]+$/.test(username)) {
        setUsernameError("Username can only contain letters, numbers, underscores, @, and dots");
      } else {
        setUsernameError("");
      }
    } else {
      setUsernameError("");
    }
  }, [username]);

  // Full name validation
  useEffect(() => {
    if (fullName.length > 0) {
      if (fullName.length < 2) {
        setFullNameError("Full name must be at least 2 characters");
      } else if (!/^[a-zA-Z\s]+$/.test(fullName)) {
        setFullNameError("Full name can only contain letters and spaces");
      } else {
        setFullNameError("");
      }
    } else {
      setFullNameError("");
    }
  }, [fullName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate
    let hasError = false;
    if (username.length < 3 || !/^[a-zA-Z0-9_@.]+$/.test(username)) {
      setUsernameError("Username must be at least 3 characters (letters, numbers, @, underscore)");
      hasError = true;
    }
    if (fullName.length < 2 || !/^[a-zA-Z\s]+$/.test(fullName)) {
      setFullNameError("Full name must be at least 2 characters (letters and spaces only)");
      hasError = true;
    }

    // Validate phone number if provided
    const phoneTrimmed = phone.trim();
    if (phoneTrimmed) {
      const phoneValidation = validateMalawianPhone(phoneTrimmed);
      if (!phoneValidation.isValid) {
        setPhoneError(phoneValidation.error || "Invalid phone number");
        hasError = true;
      } else {
        setPhoneError("");
      }
    } else {
      setPhoneError("");
    }

    if (hasError) {
      setShakeError(true);
      setTimeout(() => setShakeError(false), 500);
      return;
    }

    setIsLoading(true);
    try {
      // Normalize phone number if provided
      const normalizedPhone = phoneTrimmed ? validateMalawianPhone(phoneTrimmed).formatted : undefined;
      
      await createProfile({
        email: userEmail, // Pass Clerk email
        username: username.trim(),
        fullName: fullName.trim(),
        phone: normalizedPhone,
        passphrase: passphrase.trim() || undefined,
      });
      toast.success("Profile created successfully! Welcome to the partnership!");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to create profile";
      
      // Special handling for group full error
      if (errorMessage.includes("Maximum number of members reached")) {
        toast.error("Group Full", {
          description: "You can't signup because the group has reached its maximum number of members. Please contact an administrator.",
          duration: 10000, // Show for 10 seconds
        });
      } else {
        toast.error(errorMessage);
      }
      setShakeError(true);
      setTimeout(() => setShakeError(false), 500);
      setIsLoading(false);
    }
  };

  return (
    <div className={`max-w-md mx-auto mt-8 sm:mt-20 ${shakeError ? "animate-shake" : ""}`}>
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl shadow-gray-200/50 dark:shadow-gray-900/50 p-6 sm:p-8 animate-scaleIn">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-blue-500/30 transform hover:scale-105 transition-transform duration-300">
            <span className="text-white font-bold text-3xl">👤</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-2">
            Complete Your Profile
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Set up your partnership member profile to get started
          </p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Username Field */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Username *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-gray-400">@</span>
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={`w-full pl-10 pr-4 py-3 bg-white dark:bg-gray-700 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 ${
                  usernameError 
                    ? "border-red-500 focus:ring-red-500" 
                    : "border-gray-300 dark:border-gray-600"
                }`}
                placeholder="yourusername"
                required
              />
            </div>
            {usernameError && <p className="text-sm text-red-500 mt-1 animate-fadeIn">{usernameError}</p>}
          </div>

          {/* Full Name Field */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Full Name *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={`w-full pl-10 pr-4 py-3 bg-white dark:bg-gray-700 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 ${
                  fullNameError 
                    ? "border-red-500 focus:ring-red-500" 
                    : "border-gray-300 dark:border-gray-600"
                }`}
                placeholder="John Doe"
                required
              />
            </div>
            {fullNameError && <p className="text-sm text-red-500 mt-1 animate-fadeIn">{fullNameError}</p>}
          </div>

          {/* Phone Field */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Phone Number
            </label>
            <div className="relative">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={`w-full pl-4 pr-4 py-3 bg-white dark:bg-gray-700 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 ${
                  phoneError 
                    ? "border-red-500 focus:ring-red-500" 
                    : "border-gray-300 dark:border-gray-600"
                }`}
                placeholder="0991234567"
              />
            </div>
            {phoneError && <p className="text-sm text-red-500 mt-1 animate-fadeIn">{phoneError}</p>}
            {!phoneError && <p className="text-xs text-gray-500 mt-1">Enter 10 digits starting with 0 (e.g., 0991234567)</p>}
          </div>

          {/* Info Card */}
          <div className="bg-blue-50 dark:bg-blue-900/20 p-5 rounded-xl border border-blue-100 dark:border-blue-800/30">
            <h4 className="font-semibold text-blue-800 dark:text-blue-300 mb-3 flex items-center">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Welcome to the Partnership!
            </h4>
            <ul className="text-sm text-blue-700 dark:text-blue-400 space-y-2">
              <li className="flex items-center"><span className="mr-2">✓</span> Submit monthly contributions</li>
              <li className="flex items-center"><span className="mr-2">✓</span> Request loans when needed</li>
              <li className="flex items-center"><span className="mr-2">✓</span> Chat with other members</li>
              <li className="flex items-center"><span className="mr-2">✓</span> Track your financial progress</li>
            </ul>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 px-4 rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Creating Profile...</span>
              </>
            ) : (
              "Create Profile"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}


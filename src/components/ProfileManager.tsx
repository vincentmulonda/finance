import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { formatRole } from "../lib/utils";
import { validateMalawianPhone } from "../lib/phoneUtils";

function formatPhoneForEdit(phone: string): string {
  if (!phone) return "";
  if (phone.startsWith("+265")) {
    return "0" + phone.substring(4);
  }
  return phone;
}

export function ProfileManager() {
  const { user } = useUser();
  const userEmail = user?.emailAddresses?.[0]?.emailAddress || "";

  const memberQuery = useQuery(
    userEmail ? api.members.getMemberByEmailIncludeInactive : undefined,
    userEmail ? { email: userEmail } : undefined
  );
  const currentMember = userEmail ? memberQuery : null;
  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const updateProfile = useMutation(api.members.updateProfile);
  const toggleMemberVerification = useMutation(api.members.toggleMemberVerification);
  const isLoadingProfile = currentMember === undefined;
  const isAdmin = !!currentMember && (currentMember.role === "admin" || currentMember.role === "sudoAccountant");

  useEffect(() => {
    if (currentMember && isEditing) {
      setUsername(currentMember.username || "");
      setFullName(currentMember.fullName || "");
      setPhone(formatPhoneForEdit(currentMember.phone || ""));
    }
  }, [currentMember, isEditing]);

  if (isLoadingProfile) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex items-center space-x-3">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-gray-600 dark:text-gray-400">Loading profile...</span>
        </div>
      </div>
    );
  }

  if (!currentMember) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center p-6 bg-white dark:bg-gray-800 rounded-lg shadow-lg">
          <h2 className="text-xl font-bold text-red-600 dark:text-red-400 mb-4">Profile Not Found</h2>
          <p className="text-gray-700 dark:text-gray-300 mb-4 text-sm">Your profile could not be found.</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!username.trim() || !fullName.trim()) {
      toast.error("Username and full name are required");
      return;
    }
    const phoneTrimmed = phone.trim();
    if (phoneTrimmed) {
      const phoneValidation = validateMalawianPhone(phoneTrimmed);
      if (!phoneValidation.isValid) {
        toast.error(phoneValidation.error || "Invalid phone number format");
        return;
      }
    }
    setIsLoading(true);
    try {
      await updateProfile({
        email: userEmail,
        username: username.trim(),
        fullName: fullName.trim(),
        phone: phoneTrimmed || undefined,
      });
      toast.success("Profile updated successfully!");
      setIsEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update profile");
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleVerification = async () => {
    if (!currentMember) return;
    setIsLoading(true);
    try {
      await toggleMemberVerification({
        memberId: currentMember._id,
        email: userEmail,
      });
      toast.success(currentMember.isVerified ? "Verification removed" : "Profile verified!");
      // No reload needed - Convex reactive queries will auto-update the UI
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to toggle verification");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Profile Header Card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Cover Banner with Name and Username */}
        <div className="h-28 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 relative px-6 py-4">
          <div className="absolute bottom-[-40px] left-6">
            <div className="w-20 h-20 rounded-xl border-4 border-white dark:border-gray-800 bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg">
              <span className="text-2xl font-bold text-white">{(currentMember.fullName || "").charAt(0).toUpperCase()}</span>
            </div>
            {currentMember.isVerified && (
              <div className="absolute -bottom-1 -right-1 bg-emerald-500 rounded-full p-1 border-2 border-white dark:border-gray-800">
                <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
            )}
          </div>
          <div className="absolute bottom-4 left-32 text-white">
            <h1 className="text-2xl font-bold">{currentMember.fullName}</h1>
            <p className="text-indigo-100">@{currentMember.username}</p>
          </div>
        </div>
        
        {/* Profile Info Section */}
        <div className="px-6 pb-6 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            {/* Action Buttons */}
            <div className="flex gap-2 ml-auto">
              {!isEditing ? (
                <>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium text-sm transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit
                  </button>
                  {isAdmin && (
                    <button
                      onClick={handleToggleVerification}
                      disabled={isLoading}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                        currentMember.isVerified
                          ? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/30"
                          : "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/30"
                      } disabled:opacity-50`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      {currentMember.isVerified ? "Unverify" : "Verify"}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    onClick={handleSubmit}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium text-sm transition-colors disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {isLoading ? "Saving..." : "Save"}
                  </button>
                  <button
                    onClick={() => setIsEditing(false)}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium text-sm transition-colors"
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </div>
          
          {/* Info Badges */}
          <div className="flex flex-wrap gap-2 mt-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full text-sm">
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              {formatRole(currentMember.role)}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-full text-sm">
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Joined {new Date(currentMember.joinedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
            </span>
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm ${
              currentMember.isActive 
                ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400" 
                : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
            }`}>
              <span className={`w-2 h-2 rounded-full ${currentMember.isActive ? "bg-green-500" : "bg-red-500"}`}></span>
              {currentMember.isActive ? "Active" : "Inactive"}
            </span>
          </div>
        </div>
      </div>

      {/* Profile Information Card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Profile Information</h2>
        </div>

        {isEditing ? (
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Username</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">@</span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-8 pr-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white font-mono focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="0991234567"
              />
            </div>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            <div className="px-6 py-4 flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Full Name</span>
              <span className="font-medium text-gray-900 dark:text-white">{currentMember.fullName}</span>
            </div>
            <div className="px-6 py-4 flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Username</span>
              <span className="font-medium text-gray-900 dark:text-white">@{currentMember.username}</span>
            </div>
            <div className="px-6 py-4 flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Phone Number</span>
              <span className="font-medium text-gray-900 dark:text-white font-mono">
                {currentMember.phone || <span className="text-gray-400">Not provided</span>}
              </span>
            </div>
            <div className="px-6 py-4 flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Account Role</span>
              <span className="font-medium text-gray-900 dark:text-white">{formatRole(currentMember.role)}</span>
            </div>
            <div className="px-6 py-4 flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Member Since</span>
              <span className="font-medium text-gray-900 dark:text-white">
                {new Date(currentMember.joinedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}



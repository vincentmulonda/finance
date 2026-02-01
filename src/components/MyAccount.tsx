import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { useAuthActions } from "@convex-dev/auth/react";

// Device icon components
const DesktopIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
);

const MobileIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
  </svg>
);

const DeviceIcon = ({ deviceInfo }: { deviceInfo?: string | null }) => {
  const info = (deviceInfo || "").toLowerCase();
  if (info.includes("mobile") || info.includes("phone") || info.includes("android") || info.includes("ios")) {
    return <MobileIcon className="w-5 h-5 text-blue-500" />;
  }
  return <DesktopIcon className="w-5 h-5 text-emerald-500" />;
};

export default function MyAccount() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  
  const sessions = useQuery(api.sessions.getMySessions, userEmail ? { email: userEmail } : undefined) || [];
  const logoutSession = useMutation(api.sessions.logoutSession);
  const { signOut } = useAuthActions();

  const handleLogout = async (sessionId: string, isCurrent = false) => {
    try {
      if (isCurrent) {
        await signOut();
        return;
      }
      await logoutSession({ sessionId: sessionId as any, email: userEmail });
      toast.success("Session logged out");
    } catch (e: any) {
      toast.error(e?.message || "Failed to logout session");
    }
  };

  const formatLoginTime = (loginAt: number | null | undefined) => {
    if (!loginAt) return "Unknown";
    const date = new Date(loginAt);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center">
          <svg className="w-6 h-6 mr-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          Devices & Sessions
        </h3>
        <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-sm font-medium rounded-full">
          {sessions.length} session{sessions.length !== 1 ? 's' : ''}
        </span>
      </div>

      {sessions.length === 0 ? (
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-2xl p-8 text-center border border-gray-200 dark:border-gray-700">
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <p className="text-gray-600 dark:text-gray-400 font-medium">No active sessions found</p>
          <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">Your sessions will appear here</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((s: any) => {
            const isCurrent = !!s.isActive && s.current === true;
            return (
              <div 
                key={s._id} 
                className={`relative p-5 rounded-2xl border transition-all duration-200 hover:shadow-md ${
                  isCurrent 
                    ? "bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-700" 
                    : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                }`}
              >
                {isCurrent && (
                  <div className="absolute top-4 right-4">
                    <span className="flex items-center px-2 py-1 bg-blue-600 text-white text-xs font-semibold rounded-full">
                      <span className="w-2 h-2 bg-white rounded-full mr-1.5 animate-pulse"></span>
                      Current
                    </span>
                  </div>
                )}
                
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start space-x-4">
                    <div className={`p-3 rounded-xl ${
                      isCurrent 
                        ? "bg-blue-100 dark:bg-blue-800/50" 
                        : "bg-gray-100 dark:bg-gray-700"
                    }`}>
                      <DeviceIcon deviceInfo={s.deviceInfo} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {s.deviceInfo || "Unknown Device"}
                        </span>
                        {isCurrent && (
                          <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" title="Active now"></span>
                        )}
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400 space-y-1">
                        <p className="flex items-center">
                          <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {formatLoginTime(s.loginAt)}
                        </p>
                        <p className={`flex items-center font-medium ${
                          s.isActive ? "text-emerald-600 dark:text-emerald-400" : "text-gray-500"
                        }`}>
                          <span className={`w-2 h-2 rounded-full mr-1.5 ${
                            s.isActive ? "bg-emerald-500" : "bg-gray-400"
                          }`}></span>
                          {s.isActive ? "Active" : "Inactive"}
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => void handleLogout(s._id, isCurrent)}
                    className={`px-4 py-2 rounded-xl font-medium text-sm transition-all duration-200 flex items-center ${
                      isCurrent
                        ? "bg-red-600 hover:bg-red-700 text-white shadow-sm hover:shadow-md"
                        : "bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300"
                    }`}
                  >
                    {isCurrent ? (
                      <>
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        Sign Out
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        Remove
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Security Info Card */}
      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 border border-amber-200 dark:border-amber-800/30">
        <div className="flex items-start">
          <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <div>
            <h4 className="font-semibold text-amber-800 dark:text-amber-300 mb-1">Security Tip</h4>
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Always sign out from devices you don't use regularly. If you see any unfamiliar sessions, remove them immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { ConfirmationDialog } from "./ConfirmationDialog";

export default function Notifications() {
  const { user, isLoaded } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  
  // Only query when email is available and Clerk has loaded
  let notificationsData: any = null;
  let notificationsError: any = null;
  
  try {
    notificationsData = useQuery(api.notifications.getMyNotifications, isLoaded && userEmail ? { email: userEmail } : undefined);
  } catch (e) {
    notificationsError = e;
    console.error("Error loading notifications:", e);
  }
  
  const notifications = (notificationsData && Array.isArray(notificationsData)) ? notificationsData : [];
  const markRead = useMutation(api.notifications.markNotificationRead);
  const clearAll = useMutation(api.notifications.clearAllNotifications);
  const generateTemp = useMutation((api.notifications as any).generateTempPassword);

  const unreadCount = notifications.filter((n: any) => !n.readAt).length;
  const [open, setOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const [expandedNotification, setExpandedNotification] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    const checkMinimized = () => {
      setIsMinimized(window.innerWidth < 640 && window.innerHeight < 600);
    };

    checkMinimized();
    window.addEventListener('resize', checkMinimized);
    return () => window.removeEventListener('resize', checkMinimized);
  }, []);

  const handleGenerate = async (memberId: string, notifId: any) => {
    try {
      const res = await generateTemp({ memberId, email: userEmail });
      toast.success(`Temporary password generated: ${res.temp}`);
      if (notifId) {
        await markRead({ notificationId: notifId, email: userEmail });
      }
    } catch (e: any) {
      console.error("Error in handleGenerate:", e);
      toast.error(e?.message || "Failed to generate temp password");
    }
  };

  const handleMarkRead = async (id: any) => {
    try {
      if (id) {
        await markRead({ notificationId: id, email: userEmail });
      }
    } catch (e: any) {
      console.error("Error in handleMarkRead:", e);
      toast.error(e?.message || "Failed to mark notification");
    }
  };

  const handleClearAll = async () => {
    if (notifications.length === 0) return;

    setIsClearing(true);
    try {
      const result = await clearAll({ email: userEmail });
      toast.success(`Cleared ${result.deletedCount} notifications`);
      setOpen(false);
      setShowClearDialog(false);
    } catch (e: any) {
      toast.error(e?.message || "Failed to clear notifications");
      setShowClearDialog(false);
    } finally {
      setIsClearing(false);
    }
  };

  const getNotificationActions = (notification: any) => {
    switch (notification.type) {
      case "passwordResetRequest":
        try {
          const data = JSON.parse(notification.data || "{}");
          return (
            <button
              onClick={() => handleGenerate(data.memberId, notification._id)}
              className="px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              Generate temp password
            </button>
          );
        } catch {
          return null;
        }
      case "loanPaymentPending":
        return (
          <button
            onClick={() => {
              // Dispatch custom event to switch to admin dashboard loans tab
              window.dispatchEvent(new CustomEvent('navigate', { detail: { tab: 'loans' } }));
              setOpen(false);
            }}
            className="px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
          >
            View Pending Payments
          </button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-lg hover:bg-white/10 transition-colors"
        title="Notifications"
        aria-label="Toggle notifications"
      >
        <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V4a2 2 0 10-4 0v1.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h11z" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 text-xs font-bold leading-none text-red-100 bg-red-600 rounded-full">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Mobile overlay - click outside to close */}
          <div 
            className="fixed inset-0 bg-black/20 z-40 sm:hidden" 
            onClick={() => setOpen(false)}
          />
          
          {/* Notification dropdown - mobile: full screen when minimized, bottom sheet when not, desktop: dropdown */}
          <div className={`fixed ${window.innerWidth < 640 && window.innerHeight < 600 ? 'top-0 bottom-0 left-0 right-0 rounded-none' : 'bottom-0 left-0 right-0 sm:absolute sm:bottom-auto sm:right-0 sm:left-auto sm:mt-2 sm:w-80 md:w-96 rounded-t-2xl sm:rounded-xl'} bg-white dark:bg-gray-800 shadow-xl border-t sm:border border-gray-100 dark:border-gray-700 overflow-hidden z-50 sm:animate-fadeIn`}>
            {/* Drag handle for mobile */}
            <div className="sm:hidden flex justify-center pt-3 pb-1">
              <div className="w-12 h-1.5 bg-gray-300 dark:bg-gray-600 rounded-full" />
            </div>
            
            {/* Header */}
            <div className="p-3 sm:p-4 border-b border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
              <div className="flex items-center justify-between">
                <strong className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white">Notifications</strong>
                {unreadCount > 0 && (
                  <span className="sm:hidden ml-2 px-2 py-0.5 text-xs bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-full">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {notifications.length > 0 && (
                  <button 
                    onClick={() => setShowClearDialog(true)}
                    disabled={isClearing}
                    className="flex items-center gap-1 px-2 py-1 text-xs sm:text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    <span className="hidden sm:inline">Clear All</span>
                    <span className="sm:hidden">Clear</span>
                  </button>
                )}
                <button 
                  onClick={() => setOpen(false)} 
                  className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            {/* Notifications list */}
            <div className="max-h-[70vh] sm:max-h-80 overflow-auto">
              {notifications.length === 0 ? (
                <div className="p-6 sm:p-8 text-center">
                  <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">No notifications</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">You're all caught up!</p>
                </div>
              ) : (
                notifications.map((n: any) => (
                  <div
                    key={n._id}
                    className={`p-3 sm:p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 border-b border-gray-50 dark:border-gray-700/50 last:border-0 cursor-pointer ${n.readAt ? "opacity-70" : ""}`}
                    onClick={() => setExpandedNotification(expandedNotification === n._id ? null : n._id)}
                  >
                    <div className="flex-1 min-w-0 w-full">
                      <div className="flex items-start gap-2 sm:gap-3">
                        {/* Notification icon based on type */}
                        <div className={`flex-shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center ${
                          n.readAt 
                            ? "bg-gray-100 dark:bg-gray-700" 
                            : "bg-blue-100 dark:bg-blue-900/30"
                        }`}>
                          {n.type === "passwordResetRequest" ? (
                            <svg className="w-4 h-4 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                            </svg>
                          ) : n.type === "loanPaymentPending" ? (
                            <svg className="w-4 h-4 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          ) : n.type === "tempPassword" ? (
                            <svg className="w-4 h-4 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                          ) : (
                            <svg className="w-4 h-4 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          )}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`text-xs sm:text-sm font-medium truncate ${n.readAt ? "text-gray-700 dark:text-gray-300" : "text-gray-900 dark:text-white"}`}>
                              {n.title}
                            </span>
                            {!n.readAt && (
                              <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
                            )}
                          </div>
                          {n.message && (
                            <div
                              className={`text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5 break-words cursor-pointer ${
                                expandedNotification === n._id ? '' : 'line-clamp-2'
                              }`}
                              onClick={() => setExpandedNotification(expandedNotification === n._id ? null : n._id)}
                            >
                              {n.message}
                            </div>
                          )}
                          <div className="mt-2">
                            {getNotificationActions(n)}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0 pl-10 sm:pl-0">
                      <div className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">
                        {new Date(n.createdAt).toLocaleDateString(undefined, { 
                          month: 'short', 
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                      {!n.readAt && (
                        <button 
                          onClick={() => handleMarkRead(n._id)} 
                          className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 whitespace-nowrap"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            
            {/* Footer with count */}
            {notifications.length > 0 && (
              <div className="p-2 sm:p-3 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 text-center">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {notifications.length} notification{notifications.length !== 1 ? 's' : ''}
                </span>
              </div>
            )}
          </div>
        </>
      )}

      {/* Clear All Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={showClearDialog}
        title="Clear All Notifications"
        message={`Are you sure you want to clear all ${notifications.length} notification${notifications.length !== 1 ? 's' : ''}? This action cannot be undone.`}
        confirmText="Clear All"
        cancelText="Cancel"
        confirmVariant="danger"
        onConfirm={handleClearAll}
        onCancel={() => setShowClearDialog(false)}
      />
    </div>
  );
}

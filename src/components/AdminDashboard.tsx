import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { ContributionsList } from "./ContributionsList";
import { formatRole, queryArgs } from "../lib/utils";
import { LoansList } from "./LoansList";
import { Chat } from "./Chat";
import { MemberManagement } from "./MemberManagement";
import { PendingApprovals } from "./PendingApprovals";
import { Reports } from "./Reports";
import { ThemeToggle } from "./ThemeToggle";
import Notifications from "./Notifications";
import { AdminAdvancedTools } from "./AdminAdvancedTools";
import { SystemLogs } from "./SystemLogs";
import { ProfileManager } from "./ProfileManager";

export function AdminDashboard() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  
  const [activeTab, setActiveTab] = useState("overview");
// Always call useQuery at the top level - use helper to properly skip queries
  const currentMember = useQuery(
    api.members.getMemberByEmail,
    queryArgs(userEmail ? { email: userEmail } : undefined)
  ) as { role: string; isVerified: boolean; fullName: string } | null | undefined;
  const allMembers = useQuery(api.members.getAllMembers);
  const reportsVisibility = useQuery((api.settings as any).getReportsVisibility);
  const setReportsVisibility = useMutation((api.settings as any).setReportsVisibility);
  const [localReportsEnabled, setLocalReportsEnabled] = useState<boolean | null>(null);

  // Settings mutations
  const clearAllReportsMutation = useMutation(api.admin.clearAllReports);
  const clearAllMessagesMutation = useMutation(api.admin.clearAllMessages);
  const clearAllMembersMutation = useMutation(api.admin.clearAllMembers);
  const clearEverythingMutation = useMutation(api.admin.clearEverything);

  // Confirmation dialog states
  const [showClearReportsDialog, setShowClearReportsDialog] = useState(false);
  const [showClearMessagesDialog, setShowClearMessagesDialog] = useState(false);
  const [showClearMembersDialog, setShowClearMembersDialog] = useState(false);
  const [showClearEverythingDialog, setShowClearEverythingDialog] = useState(false);
  const [confirmationText, setConfirmationText] = useState("");
  const [isClearing, setIsClearing] = useState(false);
  const [settingsSubTab, setSettingsSubTab] = useState<"general" | "logs">("general");

// Query for pending payment confirmations - always call useQuery at top level
  const isSudoAccountant = currentMember?.role === "sudoAccountant";
  const pendingConfirmations = useQuery(
    api.loans.getPendingPaymentConfirmations,
    (isSudoAccountant && userEmail) ? { email: userEmail } : "skip"
  );
  const pendingPaymentsCount = pendingConfirmations?.length || 0;

  // Calculate derived values using useMemo (must be at top level after all hooks)
  const totalContributed = useMemo(() => allMembers?.reduce((sum, member) => sum + member.totalContributed, 0) || 0, [allMembers]);
  const activeMembers = useMemo(() => allMembers?.filter(m => m.isActive && m.role !== "sudoAccountant").length || 0, [allMembers]);
  const totalMembers = useMemo(() => allMembers?.filter(m => m.role !== "sudoAccountant").length || 0, [allMembers]);

  // Listen for navigation events from notifications
  useEffect(() => {
    const handleNavigate = (e: CustomEvent) => {
      if (e.detail?.tab === "loans") {
        setActiveTab("loans");
      }
    };
    window.addEventListener("navigate", handleNavigate as EventListener);
    return () => window.removeEventListener("navigate", handleNavigate as EventListener);
  }, []);

  useEffect(() => {
    if (typeof reportsVisibility?.enabled === "boolean") {
      setLocalReportsEnabled(reportsVisibility.enabled);
    }
  }, [reportsVisibility]);

  const tabs = [
    { 
      id: "overview", 
      label: "Overview", 
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      )
    },
    { 
      id: "approvals", 
      label: "Pending Approvals", 
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    { 
      id: "members", 
      label: "Members", 
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      )
    },
    { 
      id: "contributions", 
      label: "All Contributions", 
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },

    { 
      id: "loans", 
      label: "All Loans", 
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      badge: pendingPaymentsCount > 0 ? pendingPaymentsCount : undefined,
    },
    { 
      id: "reports", 
      label: "Reports", 
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    },
    { 
      id: "chat", 
      label: "Chat", 
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      )
    },
    {
      id: "settings",
      label: "Settings",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    },
    {
      id: "profile",
      label: "Profile",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      )
    },
  ];

  if (!currentMember) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="flex flex-col items-center space-y-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-blue-200 dark:border-blue-800 rounded-full"></div>
            <div className="absolute top-0 left-0 w-16 h-16 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
          </div>
          <p className="text-gray-600 dark:text-gray-400 animate-pulse">Loading...</p>
        </div>
      </div>
    );
  }

  // Derived values are now calculated via useMemo at the top level

  // Beautiful iOS-style Toggle Button Component
  function BeautifulToggleButton() {
    const isEnabled = Boolean(localReportsEnabled);
    
    return (
      <div className="flex items-center gap-4">
        {/* Status Text */}
        <div className="flex items-center gap-2">
          <span className={`text-sm font-medium transition-colors duration-300 ${
            isEnabled 
              ? "text-green-600 dark:text-green-400" 
              : "text-gray-500 dark:text-gray-400"
          }`}>
            {isEnabled ? "Visible" : "Hidden"}
          </span>
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold transition-all duration-300 ${
            isEnabled 
              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" 
              : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
          }`}>
            {isEnabled ? (
              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            )}
            {isEnabled ? "ON" : "OFF"}
          </span>
        </div>

        {/* iOS-style Toggle Switch */}
        <button
          onClick={() => {
            const next = !isEnabled;
            setLocalReportsEnabled(next);
            void setReportsVisibility({ enabled: next });
          }}
          className="relative inline-flex h-8 w-14 items-center rounded-full transition-all duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800"
          role="switch"
          aria-checked={isEnabled}
        >
          {/* Toggle Background */}
          <span
            className={`${
              isEnabled 
                ? "bg-gradient-to-r from-green-500 to-emerald-500 shadow-lg shadow-green-500/30" 
                : "bg-gray-300 dark:bg-gray-600 shadow-inner"
            } inline-block h-8 w-14 transform rounded-full transition-all duration-300 ease-in-out`}
          />
          
          {/* Toggle Knob with Icons */}
          <span
            className={`${
              isEnabled ? "translate-x-7" : "translate-x-1"
            } absolute left-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-lg transform transition-all duration-300 ease-in-out`}
          >
            {isEnabled ? (
              <svg className="h-4 w-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="h-4 w-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            )}
          </span>
        </button>

        {/* Label */}
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {isEnabled ? "Reports visible to all members" : "Reports hidden from members"}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 animate-fadeIn">
      {/* Header Card */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl shadow-lg shadow-indigo-500/30 p-4 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold mb-1 sm:mb-2 flex items-center gap-2">
              Admin Dashboard
              {/* Verification Tick */}
              {currentMember.isVerified && (
                <svg className="w-6 h-6 text-blue-300 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
                </svg>
              )}
            </h1>
            <p className="text-indigo-100 text-sm">Welcome back, {currentMember.fullName}! Manage your partnership here.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="hidden sm:block">
              <Notifications />
            </div>
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
          </div>
        </div>
        {/* Mobile notifications toggle */}
        <div className="sm:hidden mt-3 flex gap-2">
          <Notifications />
          <ThemeToggle />
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Members */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 sm:p-5 border border-gray-100 dark:border-gray-700 hover-lift">
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Total Members</p>
          <p className="text-xl sm:text-3xl font-bold text-gray-900 dark:text-white">{totalMembers}</p>
          <div className="mt-2 flex items-center text-xs">
            <span className="text-green-600 dark:text-green-400 font-medium">{activeMembers} active</span>
            <span className="mx-1 text-gray-400">•</span>
            <span className="text-gray-500 dark:text-gray-400">{totalMembers - activeMembers} inactive</span>
          </div>
        </div>

        {/* Total Contributions */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 sm:p-5 border border-gray-100 dark:border-gray-700 hover-lift">
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Total Contributions</p>
          <p className="text-lg sm:text-3xl font-bold text-gray-900 dark:text-white">MWK {new Intl.NumberFormat('en-US').format(totalContributed)}</p>
          {/* Dynamic Progress Bar - responds to money movement */}
          {activeMembers > 0 && (
            <div className="mt-2">
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-green-500 h-2 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${Math.min((totalContributed / (activeMembers * 6000)) * 100, 100)}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>

        {/* Admin Role */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 sm:p-5 border border-gray-100 dark:border-gray-700 hover-lift">
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Your Role</p>
          <p className="text-lg sm:text-xl font-bold text-purple-600 dark:text-purple-400">{formatRole(currentMember.role)}</p>
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 hidden sm:block">Full access to all features</p>
        </div>

        {/* System Status */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 sm:p-5 border border-gray-100 dark:border-gray-700 hover-lift">
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">System Status</p>
          <p className="text-lg sm:text-xl font-bold text-green-600 dark:text-green-400">Operational</p>
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 hidden sm:block">All systems running smoothly</p>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden">
        {/* Admin reports visibility toggle shown when Reports tab is active */}
        {activeTab === "reports" && currentMember?.role === "sudoAccountant" && (
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-end gap-4 bg-gray-50 dark:bg-gray-700/30">
            <BeautifulToggleButton />
          </div>
        )}
        {/* Tabs */}
        <div className="border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
          <nav className="flex space-x-1 sm:space-x-2 px-4 min-w-max">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-4 px-3 border-b-2 font-medium text-sm whitespace-nowrap transition-all duration-200 ${
                  activeTab === tab.id
                    ? "border-blue-500 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300"
                }`}
              >
                <span className={`${activeTab === tab.id ? "text-blue-600 dark:text-blue-400" : "text-gray-400"}`}>
                  {tab.icon}
                </span>
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
                {tab.badge && (
                  <span className="ml-1 px-2 py-0.5 text-xs font-bold bg-red-500 text-white rounded-full">
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === "overview" && (
            <div className="space-y-6 animate-fadeIn">
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-xl p-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Partnership Overview</h2>
                <p className="text-gray-600 dark:text-gray-300 mb-6">
                  Welcome to the admin dashboard. Use the tabs above to manage members, 
                  approve contributions and loans, generate reports, and more.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white dark:bg-gray-700 rounded-lg p-4 shadow-sm">
                    <h3 className="font-medium text-gray-900 dark:text-white mb-2">Quick Actions</h3>
                    <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                      <li className="flex items-center"><span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>Review pending approvals</li>
                      <li className="flex items-center"><span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>Generate monthly reports</li>
                      <li className="flex items-center"><span className="w-2 h-2 bg-purple-500 rounded-full mr-2"></span>Monitor member activity</li>
                    </ul>
                  </div>
                  <div className="bg-white dark:bg-gray-700 rounded-lg p-4 shadow-sm">
                    <h3 className="font-medium text-gray-900 dark:text-white mb-2">Recent Activity</h3>
                    <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                      <li className="flex items-center"><span className="w-2 h-2 bg-yellow-500 rounded-full mr-2"></span>3 pending contributions</li>
                      <li className="flex items-center"><span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span>1 pending loan request</li>
                      <li className="flex items-center"><span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>New member joined today</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {activeTab === "approvals" && <PendingApprovals />}
          {activeTab === "members" && <MemberManagement />}
          {activeTab === "contributions" && (
            <div className="space-y-4 animate-fadeIn">
              <ContributionsList showAll={true} />
            </div>
          )}

          {activeTab === "loans" && <LoansList showAll={true} />}
          {activeTab === "reports" && <Reports />}
          {activeTab === "chat" && <Chat />}
          {activeTab === "profile" && (
            <div className="animate-fadeIn">
              <ProfileManager />
            </div>
          )}
          {activeTab === "settings" && (
            <div className="space-y-6 animate-fadeIn">
              {/* Settings Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mr-4">
                    <svg className="w-7 h-7 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">System Settings</h2>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">Manage system operations and data</p>
                  </div>
                </div>
              </div>

              {/* Settings Sub-tabs */}
              <div className="border-b border-gray-200 dark:border-gray-700">
                <nav className="flex space-x-4">
                  <button
                    id="settings-general"
                    className={`px-4 py-2 border-b-2 font-medium text-sm transition-colors ${
                      settingsSubTab === "general"
                        ? "border-blue-500 text-blue-600 dark:text-blue-400"
                        : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700"
                    }`}
                    onClick={() => setSettingsSubTab("general")}
                  >
                    General
                  </button>
                  <button
                    id="settings-logs"
                    className={`px-4 py-2 border-b-2 font-medium text-sm transition-colors ${
                      settingsSubTab === "logs"
                        ? "border-blue-500 text-blue-600 dark:text-blue-400"
                        : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700"
                    }`}
                    onClick={() => setSettingsSubTab("logs")}
                  >
                    Logs
                  </button>
                </nav>
              </div>

              {/* Settings Sub-tab Content */}
              {settingsSubTab === "general" && (
                <>
                  {/* Warning Banner */}
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
                    <div className="flex items-start">
                      <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                      <div>
                        <h3 className="font-semibold text-amber-800 dark:text-amber-200 mb-1">Irreversible Operations</h3>
                        <p className="text-amber-700 dark:text-amber-300 text-sm">
                          The following operations will permanently delete data. All actions require explicit confirmation and cannot be undone.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Danger Zone Cards */}
                  <div className="space-y-4">
                    {/* Clear Everything */}
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-red-200 dark:border-red-800/50 hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-xl flex items-center justify-center mr-4">
                            <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Clear Everything</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400">Complete system wipe - deletes all data</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setShowClearEverythingDialog(true)}
                          className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition-colors"
                        >
                          Clear All
                        </button>
                      </div>
                    </div>

                    {/* Clear All Reports */}
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mr-4">
                            <svg className="w-6 h-6 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Clear All Reports</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400">Reset all contributions, loans, and payments</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setShowClearReportsDialog(true)}
                          className="px-5 py-2.5 bg-gray-600 hover:bg-gray-700 text-white text-sm font-semibold rounded-lg transition-colors"
                        >
                          Clear Reports
                        </button>
                      </div>
                    </div>

                    {/* Clear All Messages */}
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mr-4">
                            <svg className="w-6 h-6 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Clear All Messages</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400">Delete all chat messages and notifications</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setShowClearMessagesDialog(true)}
                          className="px-5 py-2.5 bg-gray-600 hover:bg-gray-700 text-white text-sm font-semibold rounded-lg transition-colors"
                        >
                          Clear Messages
                        </button>
                      </div>
                    </div>

                    {/* Clear All Members */}
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mr-4">
                            <svg className="w-6 h-6 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Clear All Members</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400">Remove all members except admins</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setShowClearMembersDialog(true)}
                          className="px-5 py-2.5 bg-gray-600 hover:bg-gray-700 text-white text-sm font-semibold rounded-lg transition-colors"
                        >
                          Clear Members
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Advanced Tools Section */}
                  <div className="mt-8">
                    <AdminAdvancedTools />
                  </div>
                </>
              )}

              {/* Logs Sub-tab */}
              {settingsSubTab === "logs" && (
                <div className="mt-4">
                  <SystemLogs />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Theme Toggle */}
      <div className="sm:hidden flex justify-center">
        <ThemeToggle />
      </div>

      {/* Confirmation Dialogs */}
      {/* Clear Reports Dialog */}
      {showClearReportsDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 max-w-lg w-full overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-red-500 to-red-600 px-6 py-6 text-white">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center mr-4 flex-shrink-0">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Clear All Reports</h3>
                  <p className="text-red-100 text-xs mt-0.5 font-medium">Financial Data Reset</p>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 rounded-xl p-4 mb-5 border border-red-200 dark:border-red-800">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-red-600 dark:text-red-400 mt-1 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <div>
                    <h4 className="font-bold text-red-800 dark:text-red-200 mb-1 text-base">⚠️ Irreversible Action</h4>
                    <p className="text-red-700 dark:text-red-300 text-xs font-medium leading-relaxed">
                      This will <strong>permanently delete</strong> all financial data. All member contribution records will be erased.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="bg-red-50 dark:bg-red-900/10 rounded-lg p-4 border border-red-200 dark:border-red-700">
                  <h5 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center text-xs uppercase tracking-wide">
                    <span className="w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-xs mr-2 font-bold">✕</span>
                    Data Deleted
                  </h5>
                  <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-2">
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>All contributions</strong></span></li>
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>All loans & payments</strong></span></li>
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>Member balances reset</strong></span></li>
                  </ul>
                </div>

                <div className="bg-yellow-50 dark:bg-yellow-900/10 rounded-lg p-3 border border-yellow-200 dark:border-yellow-700">
                  <p className="text-xs text-yellow-800 dark:text-yellow-300 font-medium">
                    💾 Member profiles will <strong>NOT</strong> be deleted.
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                  Type <span className="font-mono bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 px-2 py-1 rounded text-xs font-bold">"CLEAR ALL REPORTS"</span> to confirm:
                </label>
                <input
                  type="text"
                  value={confirmationText}
                  onChange={(e) => setConfirmationText(e.target.value)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white font-mono text-xs font-semibold focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/50 transition"
                  placeholder="Type confirmation text..."
                  autoFocus
                />
                {confirmationText && confirmationText !== "CLEAR ALL REPORTS" && (
                  <p className="text-red-600 dark:text-red-400 text-xs font-medium mt-1.5">
                    ✗ Text does not match exactly
                  </p>
                )}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowClearReportsDialog(false);
                    setConfirmationText("");
                  }}
                  className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-white rounded-lg font-semibold text-sm transition"
                  disabled={isClearing}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    void (async () => {
                      if (confirmationText === "CLEAR ALL REPORTS") {
                        setIsClearing(true);
                        try {
                          await clearAllReportsMutation({ email: userEmail });
                          setShowClearReportsDialog(false);
                          setConfirmationText("");
                        } catch (error) {
                          console.error("Failed to clear reports:", error);
                        } finally {
                          setIsClearing(false);
                        }
                      }
                    })();
                  }}
                  disabled={confirmationText !== "CLEAR ALL REPORTS" || isClearing}
                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg font-semibold text-sm transition transform hover:-translate-y-0.5 shadow-md hover:shadow-lg"
                >
                  {isClearing ? "Clearing..." : "Clear Reports"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clear Messages Dialog */}
      {showClearMessagesDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 max-w-lg w-full overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-6 text-white">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center mr-4 flex-shrink-0">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Clear All Messages</h3>
                  <p className="text-orange-100 text-xs mt-0.5 font-medium">Communication History Reset</p>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/20 rounded-xl p-4 mb-5 border border-orange-200 dark:border-orange-800">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-orange-600 dark:text-orange-400 mt-1 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <div>
                    <h4 className="font-bold text-orange-800 dark:text-orange-200 mb-1 text-base">⚠️ Irreversible Action</h4>
                    <p className="text-orange-700 dark:text-orange-300 text-xs font-medium leading-relaxed">
                      This will <strong>permanently delete</strong> all messages, notifications, and attachments.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="bg-orange-50 dark:bg-orange-900/10 rounded-lg p-4 border border-orange-200 dark:border-orange-700">
                  <h5 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center text-xs uppercase tracking-wide">
                    <span className="w-5 h-5 bg-orange-500 text-white rounded-full flex items-center justify-center text-xs mr-2 font-bold">✕</span>
                    Data Deleted
                  </h5>
                  <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-2">
                    <li className="flex items-start"><span className="w-2 h-2 bg-orange-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>Private & group messages</strong></span></li>
                    <li className="flex items-start"><span className="w-2 h-2 bg-orange-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>All notifications</strong></span></li>
                    <li className="flex items-start"><span className="w-2 h-2 bg-orange-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>Attachments & media</strong></span></li>
                  </ul>
                </div>

                <div className="bg-yellow-50 dark:bg-yellow-900/10 rounded-lg p-3 border border-yellow-200 dark:border-yellow-700">
                  <p className="text-xs text-yellow-800 dark:text-yellow-300 font-medium">
                    ⏰ Member accounts will <strong>NOT</strong> be affected.
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                  Type <span className="font-mono bg-orange-100 dark:bg-orange-900/50 text-orange-700 dark:text-orange-300 px-2 py-1 rounded text-xs font-bold">"CLEAR ALL MESSAGES"</span> to confirm:
                </label>
                <input
                  type="text"
                  value={confirmationText}
                  onChange={(e) => setConfirmationText(e.target.value)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white font-mono text-xs font-semibold focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 dark:focus:ring-orange-900/50 transition"
                  placeholder="Type confirmation text..."
                  autoFocus
                />
                {confirmationText && confirmationText !== "CLEAR ALL MESSAGES" && (
                  <p className="text-orange-600 dark:text-orange-400 text-xs font-medium mt-1.5">
                    ✗ Text does not match exactly
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowClearMessagesDialog(false);
                    setConfirmationText("");
                  }}
                  className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-white rounded-lg font-semibold text-sm transition"
                  disabled={isClearing}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    void (async () => {
                      if (confirmationText === "CLEAR ALL MESSAGES") {
                        setIsClearing(true);
                        try {
                          await clearAllMessagesMutation({ email: userEmail });
                          setShowClearMessagesDialog(false);
                          setConfirmationText("");
                        } catch (error) {
                          console.error("Failed to clear messages:", error);
                        } finally {
                          setIsClearing(false);
                        }
                      }
                    })();
                  }}
                  disabled={confirmationText !== "CLEAR ALL MESSAGES" || isClearing}
                  className="flex-1 px-4 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg font-semibold text-sm transition transform hover:-translate-y-0.5 shadow-md hover:shadow-lg"
                >
                  {isClearing ? "Clearing..." : "Clear Messages"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clear Members Dialog */}
      {showClearMembersDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 max-w-lg w-full overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-red-500 to-red-600 px-6 py-6 text-white">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center mr-4 flex-shrink-0">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Clear All Members</h3>
                  <p className="text-red-100 text-xs mt-0.5 font-medium">Member Data Reset</p>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 rounded-2xl p-5 mb-7 border border-red-200 dark:border-red-800">
                <div className="flex items-start">
                  <svg className="w-6 h-6 text-red-600 dark:text-red-400 mt-1 mr-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <div>
                    <h4 className="font-bold text-red-800 dark:text-red-200 mb-1 text-base">⚠️ Irreversible Action</h4>
                    <p className="text-red-700 dark:text-red-300 text-xs font-medium leading-relaxed">
                      This will <strong>permanently delete</strong> all regular members (except admins) and their data.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="bg-red-50 dark:bg-red-900/10 rounded-lg p-4 border border-red-200 dark:border-red-700">
                  <h5 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center text-xs uppercase tracking-wide">
                    <span className="w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-xs mr-2 font-bold">✕</span>
                    Data Deleted
                  </h5>
                  <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-2">
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>Member profiles & accounts</strong></span></li>
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>Contributions, loans & payments</strong></span></li>
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>Messages & session data</strong></span></li>
                  </ul>
                </div>

                <div className="bg-green-50 dark:bg-green-900/10 rounded-lg p-3 border border-green-200 dark:border-green-700">
                  <p className="text-xs text-green-800 dark:text-green-300 font-medium">
                    ✓ Admin accounts will be <strong>preserved</strong>.
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                  Type <span className="font-mono bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 px-2 py-1 rounded text-xs font-bold">"CLEAR ALL MEMBERS"</span> to confirm:
                </label>
                <input
                  type="text"
                  value={confirmationText}
                  onChange={(e) => setConfirmationText(e.target.value)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white font-mono text-xs font-semibold focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/50 transition"
                  placeholder="Type confirmation text..."
                  autoFocus
                />
                {confirmationText && confirmationText !== "CLEAR ALL MEMBERS" && (
                  <p className="text-red-600 dark:text-red-400 text-xs font-medium mt-1.5">
                    ✗ Text does not match exactly
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowClearMembersDialog(false);
                    setConfirmationText("");
                  }}
                  className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-white rounded-lg font-semibold text-sm transition"
                  disabled={isClearing}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    void (async () => {
                      if (confirmationText === "CLEAR ALL MEMBERS") {
                        setIsClearing(true);
                        try {
                          await clearAllMembersMutation({ email: userEmail });
                          setShowClearMembersDialog(false);
                          setConfirmationText("");
                        } catch (error) {
                          console.error("Failed to clear members:", error);
                        } finally {
                          setIsClearing(false);
                        }
                      }
                    })();
                  }}
                  disabled={confirmationText !== "CLEAR ALL MEMBERS" || isClearing}
                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg font-semibold text-sm transition transform hover:-translate-y-0.5 shadow-md hover:shadow-lg"
                >
                  {isClearing ? "Clearing..." : "Clear Members"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clear Everything Dialog */}
      {showClearEverythingDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 max-w-lg w-full overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-red-700 to-red-900 px-6 py-6 text-white">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center mr-4 flex-shrink-0">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold tracking-tight">💀 CLEAR EVERYTHING 💀</h3>
                  <p className="text-red-100 text-xs mt-0.5 font-medium">Complete System Wipe</p>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-900/20 dark:to-orange-900/20 rounded-xl p-4 mb-5 border border-red-200 dark:border-red-800">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-red-600 dark:text-red-400 mt-1 mr-3 flex-shrink-0 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <div>
                    <h4 className="font-bold text-red-800 dark:text-red-200 mb-1 text-base">⚠️ EXTREMELY DANGEROUS ACTION ⚠️</h4>
                    <p className="text-red-700 dark:text-red-300 text-xs font-medium leading-relaxed">
                      This will <strong>PERMANENTLY AND IRREVERSIBLY DESTROY</strong> all data. <strong>CANNOT be undone</strong>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="bg-red-50 dark:bg-red-900/10 rounded-lg p-4 border border-red-200 dark:border-red-700">
                  <h5 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center text-xs uppercase tracking-wide">
                    <span className="w-5 h-5 bg-red-600 text-white rounded-full flex items-center justify-center text-xs mr-2 font-bold animate-pulse">✕</span>
                    Everything Will Be Deleted
                  </h5>
                  <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-2">
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>All members & profiles</strong></span></li>
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>All contributions & loans</strong></span></li>
                    <li className="flex items-start"><span className="w-2 h-2 bg-red-600 rounded-full mr-2 mt-1.5 flex-shrink-0"></span><span><strong>Messages, logs & everything</strong></span></li>
                  </ul>
                </div>

                <div className="bg-green-50 dark:bg-green-900/10 rounded-lg p-3 border border-green-200 dark:border-green-700">
                  <p className="text-xs text-green-800 dark:text-green-300 font-medium">
                    ✓ Admin accounts preserved if logged in as admin.
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                  Type <span className="font-mono bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 px-2 py-1 rounded text-xs font-bold">"CLEAR EVERYTHING"</span> to confirm:
                </label>
                <input
                  type="text"
                  value={confirmationText}
                  onChange={(e) => setConfirmationText(e.target.value)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white font-mono text-xs font-semibold focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/50 transition"
                  placeholder="Type confirmation text..."
                  autoFocus
                />
                {confirmationText && confirmationText !== "CLEAR EVERYTHING" && (
                  <p className="text-red-600 dark:text-red-400 text-xs font-medium mt-1.5">
                    ✗ Text does not match exactly
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowClearEverythingDialog(false);
                    setConfirmationText("");
                  }}
                  className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-white rounded-lg font-semibold text-sm transition"
                  disabled={isClearing}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    void (async () => {
                      if (confirmationText === "CLEAR EVERYTHING") {
                        setIsClearing(true);
                        try {
                          await clearEverythingMutation({ email: userEmail });
                          setShowClearEverythingDialog(false);
                          setConfirmationText("");
                        } catch (error) {
                          console.error("Failed to clear everything:", error);
                        } finally {
                          setIsClearing(false);
                        }
                      }
                    })();
                  }}
                  disabled={confirmationText !== "CLEAR EVERYTHING" || isClearing}
                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-lg font-semibold text-sm transition"
                >
                  {isClearing ? "Destroying..." : "Destroy Everything"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


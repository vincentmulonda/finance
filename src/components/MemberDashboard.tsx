import { useState, useMemo } from "react";
import { useQuery } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { ContributionForm } from "./ContributionForm";
import { LoanRequest } from "./LoanRequest";
import { ContributionsList } from "./ContributionsList";
import { LoansList } from "./LoansList";
import { Chat } from "./Chat";
import { ContributionCalendar, CompactContributionCalendar } from "./ContributionCalendar";
import Notifications from "./Notifications";
import { Reports } from "./Reports";
import { ChevronDown, ChevronUp, Calendar, CheckCircle } from "lucide-react";
import { ProfileManager } from "./ProfileManager";

export function MemberDashboard() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  
  const [activeTab, setActiveTab] = useState("contributions");
  const [showCalendarDropdown, setShowCalendarDropdown] = useState(false);
  
  // Always call useQuery at the top level
  const currentMember = useQuery(
    userEmail ? api.members.getMemberByEmailIncludeInactive : undefined,
    userEmail ? { email: userEmail } : undefined
  );
  const myLoans = useQuery(
    userEmail ? api.loans.getMyLoans : undefined,
    userEmail ? { email: userEmail } : undefined
  );
  const myContributions = useQuery(
    userEmail ? api.contributions.getMyContributions : undefined,
    userEmail ? { email: userEmail } : undefined
  );
  const groupTotal = useQuery(api.reports.getGroupTotalContributed as any);

  // Check if member has approved contribution for the current month
  const hasCurrentMonthContribution = useMemo(() => {
    if (!myContributions) return false;
    
    const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    
    return myContributions.some((c: any) => 
      c.status === "approved" && c.month === currentMonth
    );
  }, [myContributions]);

  // Calculate dynamic deadline info based on current date
  const deadlineInfo = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);
    const daysRemaining = Math.max(0, Math.ceil((lastDayOfMonth.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
    const monthLong = lastDayOfMonth.toLocaleDateString('en-US', { month: 'long' });
    
    return {
      monthName: lastDayOfMonth.toLocaleDateString('en-US', { month: 'short' }),
      deadline: lastDayOfMonth.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }),
      deadlineDay: lastDayOfMonth.getDate(),
      deadlineMonth: monthLong,
      daysRemaining,
    };
  }, []);

  // Helper function to add ordinal suffix to day
  const formatDayWithOrdinal = (day: number): string => {
    if (day > 3 && day < 21) return `${day}th`;
    switch (day % 10) {
      case 1: return `${day}st`;
      case 2: return `${day}nd`;
      case 3: return `${day}rd`;
      default: return `${day}th`;
    }
  };

  const tabs = [
    { id: "contributions", label: "Contributions", icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    )},
    { id: "loans", label: "Loans", icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    )},
    { id: "chat", label: "Chat", icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    )},
  ];
  // Always include Reports tab for members (use same icon as admin)
  tabs.push(    { id: "profile", label: "Profile", icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    )},
    { id: "reports", label: "Reports", icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  )});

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

  return (
    <div className="space-y-4 sm:space-y-6 animate-fadeIn">
      {/* Welcome Card */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/30 p-4 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-bold mb-2 flex items-center gap-2">
              {currentMember.fullName}
              {/* Verification Tick */}
              {currentMember.isVerified && (
                <svg className="w-6 h-6 text-blue-300 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
                </svg>
              )}
            </h1>
            <p className="text-blue-100 text-sm sm:text-base">Manage your contributions, loans, and connect with other members.</p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <Notifications />
            <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 sm:px-4 sm:py-3">
              <p className="text-blue-100 text-xs sm:text-sm">Total Contributed</p>
                <p className="text-xl sm:text-2xl font-bold">MWK {currentMember.totalContributed.toLocaleString()}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2 sm:px-4 sm:py-3">
              <p className="text-blue-100 text-xs sm:text-sm">Balance</p>
              {
                (() => {
                  // Calculate total from non-reversed contributions only
                  const actualContributed = (myContributions || [])
                    .filter((c: any) => !c.reversed && c.status === "approved")
                    .reduce((sum: number, c: any) => sum + (c.amount || 0), 0);
                  
                  const outstanding = (myLoans || []).reduce((s: number, l: any) => {
                    // Only count active (non-reversed) loans
                    if (l.reversed) return s;
                    return s + (l.status === "approved" ? (l.amount || 0) : 0);
                  }, 0);
                  const balance = actualContributed - outstanding;
                  const isNegative = balance < 0;
                  const formatted = new Intl.NumberFormat("en-US").format(Math.abs(balance));
                  return (
                    <p className={`text-xl sm:text-2xl font-bold ${isNegative ? "text-red-600 dark:text-red-400" : "text-white"}`}>
                      {isNegative ? `-MWK ${formatted}` : `MWK ${formatted}`}
                    </p>
                  );
                })()
              }
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2 sm:px-4 sm:py-3">
              <p className="text-blue-100 text-xs sm:text-sm">Group Total</p>
              <p className="text-xl sm:text-2xl font-bold">MWK {groupTotal ? groupTotal.total.toLocaleString() : "0"}</p>
              {/* Dynamic Progress Bar - responds to money movement */}
              {groupTotal && groupTotal.memberCount > 0 && (
                <div className="mt-2">
                  <div className="w-full bg-white/20 rounded-full h-1.5">
                    <div 
                      className="bg-green-400 h-1.5 rounded-full transition-all duration-500 ease-out"
                      style={{ width: `${Math.min((groupTotal.total / (groupTotal.memberCount * 6000)) * 100, 100)}%` }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 sm:p-5 border border-gray-100 dark:border-gray-700">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Contributions</p>
              <p className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">Active</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 sm:p-5 border border-gray-100 dark:border-gray-700">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-yellow-100 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Loan Status</p>
              {
                (() => {
                  // Determine availability: if user has any pending/approved loan with remaining amount, loans are unavailable
                  const hasOutstanding = (myLoans || []).some((l: any) => {
                    if (!l) return false;
                    if (l.status === "pending") return true;
                    if (l.status === "approved") return (l.remainingAmount ?? l.totalPayable ?? l.amount) > 0;
                    return false;
                  });

                  return (
                    <p className={`text-lg sm:text-xl font-bold ${hasOutstanding ? "text-red-600 dark:text-red-400" : "text-gray-900 dark:text-white"}`}>
                      {hasOutstanding ? "Unavailable" : "Available"}
                    </p>
                  );
                })()
              }
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 sm:p-5 border border-gray-100 dark:border-gray-700">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Members</p>
              <p className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">{groupTotal?.memberCount || 0} Active</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden">
        {/* Tabs */}
        <div className="border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
          <nav className="flex space-x-1 sm:space-x-4 px-4 min-w-max">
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
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === "contributions" && (
            <div className="space-y-4 animate-fadeIn">
              {/* Collapsible Calendar Dropdown */}
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md border border-gray-100 dark:border-gray-700 overflow-hidden">
                <button
                  onClick={() => setShowCalendarDropdown(!showCalendarDropdown)}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      hasCurrentMonthContribution 
                        ? "bg-green-100 dark:bg-green-900/30" 
                        : "bg-blue-100 dark:bg-blue-900/30"
                    }`}>
                      {hasCurrentMonthContribution ? (
                        <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                      ) : (
                        <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      )}
                    </div>
                    <div className="text-left">
                      <p className="font-medium text-gray-900 dark:text-white">Contribution Calendar</p>
                      <p className={`text-xs ${hasCurrentMonthContribution ? "text-green-600 dark:text-green-400" : "text-gray-500 dark:text-gray-400"}`}>
                        {hasCurrentMonthContribution ? "✓ This month completed" : `MWK 6,000 • Deadline: ${formatDayWithOrdinal(deadlineInfo.deadlineDay)} ${deadlineInfo.deadlineMonth}`}
                      </p>
                    </div>
                  </div>
                  {showCalendarDropdown ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </button>
                
                {/* Dropdown Content */}
                {showCalendarDropdown && (
                  <div className="px-4 pb-4 animate-fadeIn">
                    <CompactContributionCalendar
                      defaultAmount={6000}
                      hasCurrentMonthContribution={hasCurrentMonthContribution}
                    />
                  </div>
                )}
              </div>
              
              <ContributionForm />
              <ContributionsList showAll={false} />
            </div>
          )}
          
          {activeTab === "loans" && (
            <div className="space-y-6 animate-fadeIn">
              <LoanRequest />
              <LoansList showAll={false} />
            </div>
          )}
          
          {activeTab === "chat" && <Chat />}
          
          {activeTab === "reports" && <Reports />}
          {activeTab === "profile" && (
            <div className="animate-fadeIn">
              <ProfileManager />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}



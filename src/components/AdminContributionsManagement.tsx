import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { ReversalDialog } from "./ReversalDialog";

// Icons
const UserIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

const DollarSignIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 1v22m5.5-4.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM6.5 4.5a2.5 2.5 0 115 0 2.5 2.5 0 01-5 0z" />
  </svg>
);

const TrashIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const CheckCircleIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const XCircleIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const ClockIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const ArrowLeftIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
  </svg>
);

export default function AdminContributionsManagement() {
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [deletingContribution, setDeletingContribution] = useState<string | null>(null);
  const [showReversed, setShowReversed] = useState(false);
  
  // Reversal dialog state
  const [reversalDialogOpen, setReversalDialogOpen] = useState(false);
  const [reversalItem, setReversalItem] = useState<any>(null);

  const members = useQuery(api.members.getAllMembers);
  const memberContributions = useQuery(
    api.contributions.getMemberContributions,
    selectedMember ? { memberId: selectedMember._id } : undefined
  );
  const deleteContribution = useMutation(api.contributions.deleteContributionPreserveInterest);

  const isLoading = members === undefined || (selectedMember && memberContributions === undefined);

  const handleDeleteContribution = async (contributionId: any) => {
    if (!confirm("Are you sure you want to delete this contribution? This action cannot be undone.")) {
      return;
    }

    setDeletingContribution(contributionId);
    try {
      await deleteContribution({ contributionId });
      toast.success("Contribution deleted successfully");
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete contribution");
    } finally {
      setDeletingContribution(null);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-MW', {
      style: 'currency',
      currency: 'MWK',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircleIcon className="w-3 h-3" />
            Approved
          </span>
        );
      case "pending":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
            <ClockIcon className="w-3 h-3" />
            Pending
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
            <XCircleIcon className="w-3 h-3" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400">
            {status}
          </span>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex items-center space-x-3">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600">Loading contributions...</span>
        </div>
      </div>
    );
  }

  if (selectedMember) {
    return (
      <div className="space-y-6">
        {/* Header with back button */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSelectedMember(null)}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeftIcon className="w-5 h-5" />
              Back to Members
            </button>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-3">
                <UserIcon className="w-6 h-6" />
                {selectedMember.fullName}'s Contributions
              </h3>
              <p className="text-gray-600">@{selectedMember.username}</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-2xl font-bold text-green-600">{formatCurrency(memberContributions?.reduce((sum, c) => sum + c.amount, 0) || 0)}</p>
              <p className="text-sm text-gray-500">Total Contributed</p>
            </div>
            
            {/* Hide Reversed Toggle */}
            <div className="flex items-center gap-3 px-4 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
              <span className={`text-sm font-medium ${showReversed ? "text-gray-600 dark:text-gray-400" : "text-gray-400 dark:text-gray-500"}`}>
                Hide Reversed
              </span>
              <button
                onClick={() => setShowReversed(!showReversed)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  showReversed ? "bg-orange-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    showReversed ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
              <span className={`text-sm font-medium ${showReversed ? "text-orange-600 dark:text-orange-400" : "text-gray-400 dark:text-gray-500"}`}>
                Show Reversed
              </span>
            </div>
          </div>
        </div>

        {/* Contributions List */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          {memberContributions && memberContributions.length > 0 ? (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {memberContributions.map((contribution: any) => (
                <div
                  key={contribution._id}
                  className="p-6 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                        <DollarSignIcon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {formatCurrency(contribution.amount)}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {contribution.month}
                        </p>
                        {contribution.description && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {contribution.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      {getStatusBadge(contribution.status)}
                      <div className="text-right">
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {formatDate(contribution.submittedAt)}
                        </p>
                        {contribution.approvedAt && (
                          <p className="text-xs text-green-600 dark:text-green-400">
                            Approved {formatDate(contribution.approvedAt)}
                          </p>
                        )}
                      </div>
                      {contribution.status === "approved" && (
                        <div className="flex items-center gap-2">
                          {showReversed && (
                            <button
                              onClick={() => {
                                setReversalItem({
                                  _id: contribution._id,
                                  amount: contribution.amount,
                                  month: contribution.month,
                                  memberName: selectedMember.fullName,
                                  memberUsername: selectedMember.username,
                                });
                                setReversalDialogOpen(true);
                              }}
                              className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                              title="Completely Reverse contribution"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                              </svg>
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteContribution(contribution._id)}
                            disabled={deletingContribution === contribution._id}
                            className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title="Delete contribution"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <DollarSignIcon className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400">No contributions found</p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                This member hasn&apos;t made any contributions yet.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Members List View
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-3">
          <UserIcon className="w-6 h-6" />
          All Members Contributions
        </h3>
        <div className="text-sm text-gray-500">
          {members?.length || 0} members
        </div>
      </div>

      <div className="grid gap-4">
        {members?.map((member: any) => (
          <div
            key={member._id}
            onClick={() => setSelectedMember(member)}
            className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 hover:shadow-md hover:border-blue-300 dark:hover:border-blue-600 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 dark:text-blue-400 font-bold">
                    {member.fullName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">
                    {member.fullName}
                  </h4>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    @{member.username}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold text-green-600 dark:text-green-400">
                  {formatCurrency(member.totalContributed)}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Total Contributed
                </p>
              </div>
            </div>
          </div>
        ))}

        {(!members || members.length === 0) && (
          <div className="text-center py-12">
            <UserIcon className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No members found</p>
          </div>
        )}
      </div>

      {/* Reversal Dialog for contributions */}
      <ReversalDialog
        isOpen={reversalDialogOpen}
        onClose={() => {
          setReversalDialogOpen(false);
          setReversalItem(null);
        }}
        type="contribution"
        item={reversalItem || {}}
        onReversed={() => {
          // Data will automatically refresh via Convex reactivity
        }}
      />
    </div>
  );
}


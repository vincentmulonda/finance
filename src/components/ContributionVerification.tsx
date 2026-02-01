import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

export function ContributionVerification() {
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [contributionToDelete, setContributionToDelete] = useState<any>(null);
  const [showDetails, setShowDetails] = useState(false);

  const verificationResults = useQuery(
    api.contributions.verifyContributions as any
  );

  const deleteContribution = useMutation(
    api.contributions.deleteContributionPreserveInterest as any
  );

  const recalculateAll = useMutation(
    api.contributions.recalculateAllMembersTotalsCorrect as any
  );

  const recalculateMember = useMutation(
    api.contributions.recalculateMemberTotalCorrect as any
  );

  const handleDeleteContribution = async (contributionId: string) => {
    try {
      const result = await deleteContribution({ contributionId: contributionId as any });
      toast.success(`Deleted contribution of MWK ${result.deletedContributionAmount.toLocaleString()} for ${result.memberName}`);
      setShowDeleteConfirm(false);
      setContributionToDelete(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete contribution");
    }
  };

  const handleRecalculateAll = async () => {
    try {
      const results = await recalculateAll({});
      const fixed = results.filter((r: any) => !r.wasCorrect).length;
      toast.success(`Recalculated ${results.length} members. ${fixed} had discrepancies.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to recalculate");
    }
  };

  const hasDiscrepancies = verificationResults?.filter((r: any) => r.hasDiscrepancy) || [];
  const cleanMembers = verificationResults?.filter((r: any) => !r.hasDiscrepancy) || [];

  if (verificationResults === undefined) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center space-x-3">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600">Verifying contributions...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Contribution Verification
            </h2>
            <p className="text-amber-100 text-sm mt-1">
              Check if all members received their contributions correctly
            </p>
          </div>
          <button
            onClick={handleRecalculateAll}
            className="bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Recalculate All Totals
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-5 border border-red-200 dark:border-red-800">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-red-500 rounded-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-red-700 dark:text-red-300">With Issues</span>
          </div>
          <p className="text-3xl font-bold text-red-900 dark:text-red-100">{hasDiscrepancies.length}</p>
        </div>

        <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-5 border border-green-200 dark:border-green-800">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-green-500 rounded-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-green-700 dark:text-green-300">All Correct</span>
          </div>
          <p className="text-3xl font-bold text-green-900 dark:text-green-100">{cleanMembers.length}</p>
        </div>

        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-5 border border-blue-200 dark:border-blue-800">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-500 rounded-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-blue-700 dark:text-blue-300">Total Members</span>
          </div>
          <p className="text-3xl font-bold text-blue-900 dark:text-blue-100">{verificationResults.length}</p>
        </div>
      </div>

      {/* Members with Issues */}
      {hasDiscrepancies.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-red-200 dark:border-red-800 overflow-hidden">
          <div className="bg-red-50 dark:bg-red-900/20 px-6 py-4 border-b border-red-200 dark:border-red-800">
            <h3 className="text-lg font-semibold text-red-900 dark:text-red-100 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              Members with Discrepancies ({hasDiscrepancies.length})
            </h3>
            <p className="text-sm text-red-700 dark:text-red-300 mt-1">
              These members have incorrect contribution totals. Click to view details.
            </p>
          </div>

          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {hasDiscrepancies.map((member: any) => (
              <div
                key={member.memberId}
                className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer"
                onClick={() => {
                  setSelectedMember(member);
                  setShowDetails(true);
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                      <span className="text-red-600 dark:text-red-400 font-bold">
                        {member.memberName.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{member.memberName}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">@{member.memberUsername}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold text-lg ${member.discrepancy > 0 ? "text-red-600" : "text-blue-600"}`}>
                      {member.discrepancy > 0 ? "+" : ""}{member.discrepancy.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500">discrepancy</p>
                  </div>
                </div>

                {/* Quick Stats */}
                <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
                  <div className="bg-gray-100 dark:bg-gray-700 rounded p-2">
                    <span className="text-gray-500">Current Total</span>
                    <p className="font-medium text-gray-900 dark:text-white">MWK {member.currentTotalContributed.toLocaleString()}</p>
                  </div>
                  <div className="bg-gray-100 dark:bg-gray-700 rounded p-2">
                    <span className="text-gray-500">Contributions</span>
                    <p className="font-medium text-gray-900 dark:text-white">MWK {member.totalContributedFromRecords.toLocaleString()}</p>
                  </div>
                  <div className="bg-red-100 dark:bg-red-900/30 rounded p-2">
                    <span className="text-red-500">Outstanding</span>
                    <p className="font-medium text-red-900 dark:text-red-100">MWK {member.totalOutstandingLoan?.toLocaleString() ?? 0}</p>
                  </div>
                  <div className="bg-green-100 dark:bg-green-900/30 rounded p-2">
                    <span className="text-green-500">Loan Payments</span>
                    <p className="font-medium text-green-900 dark:text-green-100">MWK {member.totalLoanPaymentsReceived.toLocaleString()}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}



      {/* Member Details Modal */}
      {showDetails && selectedMember && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {selectedMember.memberName}'s Details
              </h3>
              <button
                onClick={() => setShowDetails(false)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
              {/* Summary */}
              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-amber-700 dark:text-amber-300">Current Total</p>
                    <p className="text-2xl font-bold text-amber-900 dark:text-amber-100">
                      MWK {selectedMember.currentTotalContributed.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-amber-700 dark:text-amber-300">Expected Total</p>
                    <p className="text-2xl font-bold text-amber-900 dark:text-amber-100">
                      MWK {selectedMember.expectedTotal.toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    selectedMember.discrepancy > 0
                      ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                      : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                  }`}>
                    {selectedMember.discrepancy > 0
                      ? `Over by MWK ${selectedMember.discrepancy.toLocaleString()}`
                      : `Under by MWK ${Math.abs(selectedMember.discrepancy).toLocaleString()}`}
                  </span>
                </div>
              </div>

              {/* Breakdown */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-gray-100 dark:bg-gray-700 rounded-xl p-4 text-center">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Contributions</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">
                    MWK {selectedMember.totalContributedFromRecords.toLocaleString()}
                  </p>
                </div>
                <div className="bg-red-100 dark:bg-red-900/30 rounded-xl p-4 text-center">
                  <p className="text-sm text-red-600 dark:text-red-400 mb-1">Outstanding</p>
                  <p className="text-xl font-bold text-red-900 dark:text-red-100">
                    MWK {selectedMember.totalOutstandingLoan?.toLocaleString() ?? 0}
                  </p>
                </div>
                <div className="bg-green-100 dark:bg-green-900/30 rounded-xl p-4 text-center">
                  <p className="text-sm text-green-600 dark:text-green-400 mb-1">Loan Payments</p>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400">
                    MWK {selectedMember.totalLoanPaymentsReceived.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Contributions List */}
              <div className="mb-6">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-3">
                  Contributions ({selectedMember.contributions.length})
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedMember.contributions.map((contribution: any) => (
                    <div
                      key={contribution.id}
                      className="flex items-center justify-between bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3"
                    >
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          MWK {contribution.amount.toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-500">{contribution.month}</p>
                      </div>
                      <button
                        onClick={() => {
                          setContributionToDelete(contribution);
                          setShowDeleteConfirm(true);
                        }}
                        className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 text-sm font-medium px-3 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Loan Info */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-3">
                  Loan Information
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-blue-700 dark:text-blue-300">Active Loans</p>
                    <p className="font-medium text-blue-900 dark:text-blue-100">{selectedMember.activeLoansCount ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-blue-700 dark:text-blue-300">Payments Made</p>
                    <p className="font-medium text-blue-900 dark:text-blue-100">{selectedMember.loanPaymentsCount}</p>
                  </div>
                </div>
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-2">
                  * Deleting a contribution will NOT affect loan payments or interest earned.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && contributionToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full shadow-2xl">
            <div className="p-6">
              <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white text-center mb-2">
                Delete Contribution?
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-center mb-6">
                Are you sure you want to delete the contribution of{" "}
                <span className="font-semibold text-red-600 dark:text-red-400">
                  MWK {contributionToDelete.amount.toLocaleString()}
                </span>{" "}
                for {selectedMember?.memberName}?
              </p>

              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-3 mb-6">
                <p className="text-sm text-amber-800 dark:text-amber-200">
                  <strong>Note:</strong> This will recalculate the member's total contributed amount.
                  Loan payments and interest earned will remain intact.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setContributionToDelete(null);
                  }}
                  className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteContribution(contributionToDelete.id)}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {verificationResults.length === 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">No Members Found</h3>
          <p className="text-gray-600 dark:text-gray-400">
            There are no members to verify. Add some members first.
          </p>
        </div>
      )}
    </div>
  );
}


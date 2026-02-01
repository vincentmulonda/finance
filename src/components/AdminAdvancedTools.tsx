import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { useUser } from "@clerk/clerk-react";

// Custom Confirmation Dialog Component
function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  memberName,
  totalContributed,
  description,
  confirmText,
  cancelText,
  isDestructive,
  isLoading,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  memberName: string;
  totalContributed: number;
  description: string;
  confirmText: string;
  cancelText: string;
  isDestructive: boolean;
  isLoading: boolean;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      
      {/* Dialog */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-lg transform overflow-hidden rounded-2xl bg-white shadow-2xl transition-all">
          {/* Header */}
          <div className={`px-8 py-6 ${isDestructive ? 'bg-gradient-to-r from-red-500 to-red-600' : 'bg-gradient-to-r from-blue-500 to-indigo-600'}`}>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-white/20 backdrop-blur rounded-xl flex items-center justify-center">
                {isDestructive ? (
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                ) : (
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </div>
              <div className="text-white">
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="text-red-100 text-sm mt-1">This action cannot be undone</p>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="px-8 py-6">
            {/* Member Info Card */}
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-5 border border-gray-200 mb-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-md">
                    {memberName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-lg">{memberName}</p>
                    <p className="text-sm text-gray-500">Member</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Current Total</p>
                  <p className="text-2xl font-bold text-gray-900">MWK {totalContributed.toLocaleString()}</p>
                </div>
              </div>
            </div>

            {/* Warning Box */}
            <div className={`rounded-xl p-5 mb-6 ${isDestructive ? 'bg-red-50 border border-red-200' : 'bg-amber-50 border border-amber-200'}`}>
              <div className="flex items-start gap-3">
                <svg className={`w-6 h-6 flex-shrink-0 mt-0.5 ${isDestructive ? 'text-red-600' : 'text-amber-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                <div>
                  <p className={`font-semibold ${isDestructive ? 'text-red-800' : 'text-amber-800'}`}>Action Description</p>
                  <p className={`text-sm mt-1 ${isDestructive ? 'text-red-700' : 'text-amber-700'}`}>{description}</p>
                </div>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex gap-4">
              <button
                onClick={onClose}
                disabled={isLoading}
                className="flex-1 px-6 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold"
              >
                {cancelText}
              </button>
              <button
                onClick={onConfirm}
                disabled={isLoading}
                className={`flex-1 px-6 py-3 text-white rounded-xl transition-all duration-200 font-semibold flex items-center justify-center shadow-md ${
                  isDestructive 
                    ? 'bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800' 
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Processing...
                  </>
                ) : (
                  confirmText
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminAdvancedTools() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  const allMembers = useQuery(api.members.getAllMembers);
  const deleteAllContributionsPreserveInterest = useMutation(api.contributions.deleteAllContributionsPreserveInterest);
  const deleteAllContributionsPreservePrincipal = useMutation(api.contributions.deleteAllContributionsPreservePrincipal);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [showBasicDialog, setShowBasicDialog] = useState(false);
  const [showAdvancedDialog, setShowAdvancedDialog] = useState(false);

  // Get selected member info
  const selectedMember = allMembers?.find((m: any) => m._id === selectedMemberId);
  const totalContributed = selectedMember?.totalContributed || 0;

  // Handler to delete all contributions for a member while preserving loan payments/interest
  const handleDeleteAllContributions = async () => {
    setShowBasicDialog(false);
    setIsDeleting(true);
    try {
      const result = await deleteAllContributionsPreserveInterest({
        memberId: selectedMemberId as any,
        email: userEmail,
      });
      
      toast.success(`Successfully deleted all contributions for ${selectedMember?.fullName}`, {
        description: result.message,
      });
      setSelectedMemberId("");
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete contributions");
    } finally {
      setIsDeleting(false);
    }
  };

  // Handler to delete all contributions for a member while preserving ONLY loan principal
  const handleDeleteAllContributionsPreservePrincipal = async () => {
    setShowAdvancedDialog(false);
    setIsDeleting(true);
    try {
      const result = await deleteAllContributionsPreservePrincipal({
        memberId: selectedMemberId as any,
        email: userEmail,
      });
      
      toast.success(`Successfully deleted all contributions for ${selectedMember?.fullName}`, {
        description: result.message,
      });
      setSelectedMemberId("");
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete contributions");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Danger Zone Header */}
      <div className="bg-gradient-to-r from-red-500 to-red-600 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white/20 backdrop-blur rounded-xl flex items-center justify-center">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <div>
            <h3 className="text-xl font-bold">Advanced Tools</h3>
            <p className="text-red-100 text-sm mt-1">Delete member contributions with configurable preservation options</p>
          </div>
        </div>
      </div>

      {/* Member Selection */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gray-50 border-b border-gray-100 px-8 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div>
                <h4 className="font-bold text-gray-900">Select Member</h4>
                <p className="text-sm text-gray-500">Choose a member to manage their contributions</p>
              </div>
            </div>
            <span className="px-4 py-2 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold">
              {allMembers?.filter((m: any) => m.role !== "sudoAccountant").length || 0} members
            </span>
          </div>
        </div>
        
        <div className="p-8">
          <div className="relative">
            <select
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="w-full px-5 py-4 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 text-gray-900 appearance-none cursor-pointer hover:border-gray-300"
            >
              <option value="">Choose a member...</option>
              {allMembers
                ?.filter((m: any) => m.role !== "sudoAccountant")
                .sort((a: any, b: any) => (b.totalContributed || 0) - (a.totalContributed || 0))
                .map((member: any) => (
                  <option key={member._id} value={member._id}>
                    {member.fullName} • MWK {(member.totalContributed || 0).toLocaleString()}
                  </option>
                ))}
            </select>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>

          {/* Selected Member Details */}
          {selectedMemberId && selectedMember && (
            <div className="mt-6 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-6 border border-gray-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-md">
                    {selectedMember.fullName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-lg">{selectedMember.fullName}</p>
                    <p className="text-sm text-gray-500">@{selectedMember.username}</p>
                  </div>
                </div>
                <div className="flex gap-6 text-center">
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Current Total</p>
                    <p className="text-2xl font-bold text-red-600">MWK {(selectedMember.totalContributed || 0).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tool Selection */}
      {selectedMemberId && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Basic Tool - Preserve Interest */}
          <div className="bg-white rounded-2xl shadow-sm border-2 border-blue-200 overflow-hidden hover:border-blue-300 transition-all duration-300">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4 border-b border-blue-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center shadow-md">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div>
                  <h4 className="font-bold text-gray-900">Basic Tool</h4>
                  <p className="text-xs text-blue-600 font-semibold">Preserve Loan Payments + Interest</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              {/* Description */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
                <p className="text-sm text-blue-900 font-semibold mb-3">What this tool does:</p>
                <ul className="space-y-2">
                  <li className="flex items-start text-sm text-blue-800">
                    <svg className="w-4 h-4 text-blue-600 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span><strong>Deletes:</strong> All contributions from the member</span>
                  </li>
                  <li className="flex items-start text-sm text-blue-800">
                    <svg className="w-4 h-4 text-blue-600 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span><strong>Preserves:</strong> All loan payments made</span>
                  </li>
                  <li className="flex items-start text-sm text-blue-800">
                    <svg className="w-4 h-4 text-blue-600 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span><strong>Preserves:</strong> Interest earned on payments</span>
                  </li>
                </ul>
              </div>

              {/* Example Section */}
              <div className="space-y-4 mb-6">
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4">
                  <p className="text-sm font-bold text-amber-900 mb-3">Example Scenario:</p>
                  <div className="space-y-2 text-sm text-amber-800">
                    <div className="flex justify-between items-center bg-white/50 p-2 rounded">
                      <span>• Member contributed:</span>
                      <span className="font-semibold">MWK 20,000</span>
                    </div>
                    <div className="flex justify-between items-center bg-white/50 p-2 rounded">
                      <span>• Member took loan:</span>
                      <span className="font-semibold">MWK 20,000</span>
                    </div>
                    <div className="flex justify-between items-center bg-white/50 p-2 rounded">
                      <span>• Member repaid:</span>
                      <span className="font-semibold">MWK 24,000</span>
                    </div>
                    <div className="flex justify-between items-center bg-white/50 p-2 rounded">
                      <span>• Interest earned:</span>
                      <span className="font-semibold text-green-600">+MWK 4,000</span>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4">
                  <p className="text-sm font-bold text-green-900 mb-2">Result After Using Basic Tool:</p>
                  <div className="bg-white rounded p-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-semibold text-gray-700">New Total Contribution:</span>
                      <span className="text-lg font-bold text-green-600">MWK 24,000</span>
                    </div>
                    <p className="text-xs text-green-700 mt-2">✓ Interest is preserved! Member keeps the MWK 4,000 they earned</p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowBasicDialog(true)}
                disabled={isDeleting}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-4 px-6 rounded-xl hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold flex items-center justify-center shadow-md hover:shadow-lg transform hover:-translate-y-0.5 active:translate-y-0"
              >
                Apply Basic Tool
              </button>
            </div>
          </div>

          {/* Advanced Tool - Preserve Principal Only */}
          <div className="bg-white rounded-2xl shadow-sm border-2 border-purple-200 overflow-hidden hover:border-purple-300 transition-all duration-300">
            <div className="bg-gradient-to-r from-purple-50 to-pink-50 px-6 py-4 border-b border-purple-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-600 rounded-xl flex items-center justify-center shadow-md">
                  <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM15.657 14.243a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414l.707.707zM11 17a1 1 0 102 0v-1a1 1 0 10-2 0v1zM5.757 15.657a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414l-.707.707zM4 11a1 1 0 110 2H3a1 1 0 110-2h1zM5.757 4.343a1 1 0 011.414 1.414l-.707.707a1 1 0 01-1.414-1.414l.707-.707z" />
                  </svg>
                </div>
                <div>
                  <h4 className="font-bold text-gray-900">Advanced Tool</h4>
                  <p className="text-xs text-purple-600 font-semibold">Preserve Loan Principal Only</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              {/* Description */}
              <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 mb-6">
                <p className="text-sm font-bold text-purple-900 mb-3">What this tool does:</p>
                <ul className="space-y-2">
                  <li className="flex items-start text-sm text-purple-800">
                    <svg className="w-4 h-4 text-purple-600 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span><strong>Deletes:</strong> All contributions from the member</span>
                  </li>
                  <li className="flex items-start text-sm text-purple-800">
                    <svg className="w-4 h-4 text-purple-600 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span><strong>Preserves:</strong> Only the outstanding loan principal</span>
                  </li>
                  <li className="flex items-start text-sm text-purple-800">
                    <svg className="w-4 h-4 text-red-500 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                    <span><strong>Resets:</strong> All interest earned</span>
                  </li>
                </ul>
              </div>

              {/* Example Section */}
              <div className="space-y-4 mb-6">
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4">
                  <p className="text-sm font-bold text-amber-900 mb-3">Example Scenario:</p>
                  <div className="space-y-2 text-sm text-amber-800">
                    <div className="flex justify-between items-center bg-white/50 p-2 rounded">
                      <span>• Member contributed:</span>
                      <span className="font-semibold">MWK 20,000</span>
                    </div>
                    <div className="flex justify-between items-center bg-white/50 p-2 rounded">
                      <span>• Member took loan:</span>
                      <span className="font-semibold">MWK 20,000</span>
                    </div>
                    <div className="flex justify-between items-center bg-white/50 p-2 rounded">
                      <span>• Member repaid:</span>
                      <span className="font-semibold">MWK 24,000</span>
                    </div>
                    <div className="flex justify-between items-center bg-white/50 p-2 rounded">
                      <span>• Interest earned:</span>
                      <span className="font-semibold text-red-600">-MWK 4,000</span>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-xl p-4">
                  <p className="text-sm font-bold text-purple-900 mb-2">Result After Using Advanced Tool:</p>
                  <div className="bg-white rounded p-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-semibold text-gray-700">New Total Contribution:</span>
                      <span className="text-lg font-bold text-purple-600">MWK 20,000</span>
                    </div>
                    <p className="text-xs text-purple-700 mt-2">⚠ Interest is removed! Member's outstanding principal is preserved</p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowAdvancedDialog(true)}
                disabled={isDeleting}
                className="w-full bg-gradient-to-r from-purple-600 to-purple-700 text-white py-4 px-6 rounded-xl hover:from-purple-700 hover:to-purple-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold flex items-center justify-center shadow-md hover:shadow-lg transform hover:-translate-y-0.5 active:translate-y-0"
              >
                Apply Advanced Tool
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Button */}
      {selectedMemberId && (
        <div className="flex justify-center">
          <button
            onClick={() => setSelectedMemberId("")}
            disabled={isDeleting}
            className="px-8 bg-gray-100 text-gray-700 py-3 rounded-xl hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold"
          >
            Cancel Selection
          </button>
        </div>
      )}

      {/* Basic Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={showBasicDialog}
        onClose={() => setShowBasicDialog(false)}
        onConfirm={() => { void handleDeleteAllContributions(); }}
        title="Basic Tool: Delete All Contributions"
        memberName={selectedMember?.fullName || ""}
        totalContributed={totalContributed}
        description="This will DELETE ALL contributions for this member. All loan payments + interest will be PRESERVED."
        confirmText="Yes, Delete Contributions"
        cancelText="Cancel"
        isDestructive={true}
        isLoading={isDeleting}
      />

      {/* Advanced Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={showAdvancedDialog}
        onClose={() => setShowAdvancedDialog(false)}
        onConfirm={() => { void handleDeleteAllContributionsPreservePrincipal(); }}
        title="Advanced Tool: Delete All Contributions"
        memberName={selectedMember?.fullName || ""}
        totalContributed={totalContributed}
        description="This will DELETE ALL contributions for this member. ONLY outstanding loan principal will be preserved. Interest earned will be RESET."
        confirmText="Yes, Delete Contributions"
        cancelText="Cancel"
        isDestructive={true}
        isLoading={isDeleting}
      />
    </div>
  );
}


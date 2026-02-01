import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { useUser } from "@clerk/clerk-react";

export function MemberManagement() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedMaxMembers, setSelectedMaxMembers] = useState<number | null>(null);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [memberFilter, setMemberFilter] = useState<"all" | "regular" | "admins">("regular");

  const settings = useQuery(api.admin.getAllSettings);
  const allMembers = useQuery(api.members.getAllMembers);
  const deactivateMember = useMutation(api.members.deactivateMember);
  const activateMember = useMutation(api.members.activateMember);
  const deleteMember = useMutation(api.members.deleteMember);
  const setMaxMembersMutation = useMutation(api.admin.setMaxMembers);
  const toggleMemberVerification = useMutation(api.members.toggleMemberVerification);
  const updateMemberRole = useMutation(api.members.updateMemberRole);

  const handleSetMaxMembers = async () => {
    setError("");
    setSuccess("");

    if (!selectedMaxMembers || selectedMaxMembers <= 0) {
      setError("Please select a valid maximum members limit");
      return;
    }

    setLoading(true);
    try {
      await setMaxMembersMutation({
        maxMembers: selectedMaxMembers,
        email: userEmail,
      });

      setSuccess(`Maximum members updated to ${selectedMaxMembers} successfully!`);
      setTimeout(() => {
        setSuccess("");
        setSelectedMaxMembers(null);
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update maximum members");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (memberId: string, currentStatus: boolean) => {
    try {
      if (currentStatus) {
        await deactivateMember({ 
          memberId: memberId as any, 
          email: userEmail 
        });
        toast.success("Member deactivated successfully");
        // Update selected member if it's the same one
        if (selectedMember?._id === memberId) {
          setSelectedMember({ ...selectedMember, isActive: false });
        }
      } else {
        await activateMember({ 
          memberId: memberId as any, 
          email: userEmail 
        });
        toast.success("Member activated successfully");
        // Update selected member if it's the same one
        if (selectedMember?._id === memberId) {
          setSelectedMember({ ...selectedMember, isActive: true });
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update member status");
    }
  };

  const handleDeleteMember = async () => {
    if (!selectedMember) return;
    if (deleteConfirmText !== "DELETE") {
      toast.error("Please type DELETE to confirm");
      return;
    }

    try {
      await deleteMember({
        memberId: selectedMember._id,
        email: userEmail
      });
      toast.success("Member deleted successfully");
      setShowDeleteConfirm(false);
      setDeleteConfirmText("");
      setSelectedMember(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete member");
    }
  };

  const openMemberDetails = (member: any) => {
    setSelectedMember(member);
  };

  const handleToggleVerification = async (memberId: string, currentStatus: boolean) => {
    try {
      const result = await toggleMemberVerification({
        memberId: memberId as any,
        email: userEmail
      });
      toast.success(result.isVerified ? "Member verified successfully" : "Verification removed");
      // Update selected member if it's the same one
      if (selectedMember?._id === memberId) {
        setSelectedMember({ ...selectedMember, isVerified: result.isVerified });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update verification status");
    }
  };

  const handleUpdateRole = async (memberId: string, newRole: string) => {
    try {
      await updateMemberRole({
        memberId: memberId as any,
        newRole,
        email: userEmail
      });
      toast.success(`Role updated to ${newRole}`);
      // Update selected member if it's the same one
      if (selectedMember?._id === memberId) {
        setSelectedMember({ ...selectedMember, role: newRole });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update role");
    }
  };

  // Role badge component
  const RoleBadge = ({ role }: { role: string }) => {
    const colors: Record<string, string> = {
      sudoAccountant: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
      admin: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
      member: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
    };
    
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[role] || colors.member}`}>
        {role.charAt(0).toUpperCase() + role.slice(1)}
      </span>
    );
  };

  // Verification tick icon component
  const VerificationTick = ({ verified, size = "w-4 h-4" }: { verified?: boolean; size?: string }) => (
    verified ? (
      <svg className={`${size} text-blue-500 flex-shrink-0 ml-1`} viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
      </svg>
    ) : null
  );

  // Filter members based on selection
  const filteredMembers = allMembers?.filter((m: any) => {
    if (memberFilter === "regular") return m.role !== "sudoAccountant";
    if (memberFilter === "admins") return m.role === "admin" || m.role === "sudoAccountant";
    return true; // all
  }) || [];
  
  const displayMembers = memberFilter === "all" ? filteredMembers : filteredMembers;
  const activeCount = displayMembers.filter((m: any) => m.isActive).length;
  const inactiveCount = displayMembers.filter((m: any) => !m.isActive).length;

  return (
    <>
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Member Management</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">Control partnership member limits</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
            <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide">Total Members</label>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{displayMembers.length}</p>
          </div>
          <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-800">
            <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide">Active</label>
            <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">{activeCount}</p>
          </div>
          <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg border border-red-200 dark:border-red-800">
            <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide">Inactive</label>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">{inactiveCount}</p>
          </div>
        </div>

        <div className="space-y-4">
          {settings && (
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Maximum Members Allowed
              </label>
              <input
                type="number"
                min="1"
                placeholder="Enter number of members"
                value={settings.maxMembers || ""}
                onChange={async (e) => {
                  const value = e.target.value ? Number(e.target.value) : null;
                  if (value !== null && value > 0) {
                    setLoading(true);
                    try {
                      await setMaxMembersMutation({
                        maxMembers: value,
                        email: userEmail,
                      });
                      setSuccess(`Maximum members updated to ${value} successfully!`);
                      setTimeout(() => setSuccess(""), 2000);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Failed to update maximum members");
                      setTimeout(() => setError(""), 3000);
                    } finally {
                      setLoading(false);
                    }
                  }
                }}
                disabled={loading}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 dark:disabled:bg-gray-700 disabled:cursor-not-allowed"
              />
              {loading && (
                <div className="mt-2 flex items-center text-sm text-blue-600 dark:text-blue-400">
                  <div className="w-4 h-4 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin mr-2"></div>
                  Updating...
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <p className="text-red-800 dark:text-red-300 text-sm">{error}</p>
              </div>
            </div>
          )}

          {success && (
            <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-green-800 dark:text-green-300 text-sm">{success}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Member List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mt-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">All Members</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">Click on a member to view details</p>
            </div>
          </div>
          
          {/* Filter Buttons */}
          <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
            <button
              onClick={() => setMemberFilter("regular")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                memberFilter === "regular"
                  ? "bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              Members
            </button>
            <button
              onClick={() => setMemberFilter("admins")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                memberFilter === "admins"
                  ? "bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              Admins
            </button>
            <button
              onClick={() => setMemberFilter("all")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                memberFilter === "all"
                  ? "bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              All
            </button>
          </div>
        </div>

        {allMembers === undefined ? (
          <div className="flex justify-center py-8">
            <div className="w-8 h-8 border-4 border-blue-200 rounded-full border-t-blue-600 animate-spin"></div>
          </div>
        ) : displayMembers.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            No members found. Members will appear here after signing up.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-400">Member</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-400">Role</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-400">Joined</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-400">Status</th>
                </tr>
              </thead>
              <tbody>
                {displayMembers.map((member: any) => (
                  <tr 
                    key={member._id} 
                    className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition-colors"
                    onClick={() => openMemberDetails(member)}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white font-bold">
                          {member.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-900 dark:text-white">{member.fullName}</p>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleVerification(member._id, member.isVerified);
                            }}
                            className={`flex-shrink-0 p-1 rounded-full transition-colors ${
                              member.isVerified
                                ? "bg-emerald-500 hover:bg-emerald-600"
                                : "bg-gray-200 dark:bg-gray-600 hover:bg-gray-300 dark:hover:bg-gray-500"
                            }`}
                            title={member.isVerified ? "Click to unverify" : "Click to verify"}
                          >
                            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <RoleBadge role={member.role} />
                    </td>
                    <td className="py-3 px-4 text-gray-600 dark:text-gray-300">
                      {new Date(member.joinedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        member.isActive 
                          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" 
                          : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                      }`}>
                        {member.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Member Details Modal */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setSelectedMember(null); setShowDeleteConfirm(false); setDeleteConfirmText(""); }} />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-white/20 backdrop-blur rounded-full flex items-center justify-center text-2xl font-bold">
                    {selectedMember.fullName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">{selectedMember.fullName}</h2>
                    <p className="text-blue-100">@{selectedMember.username}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">Email</p>
                  <p className="font-medium text-gray-900 dark:text-white">{selectedMember.clerkEmail || "N/A"}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">Phone</p>
                  <p className="font-medium text-gray-900 dark:text-white">{selectedMember.phone || "N/A"}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">Total Contributed</p>
                  <p className="font-medium text-gray-900 dark:text-white">MWK {selectedMember.totalContributed.toLocaleString()}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">Status</p>
                  <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                    selectedMember.isActive 
                      ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" 
                      : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                  }`}>
                    {selectedMember.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>

              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 mb-6">
                <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">Joined Date</p>
                <p className="font-medium text-gray-900 dark:text-white">{new Date(selectedMember.joinedAt).toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}</p>
              </div>

              {/* Role Selector */}
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 mb-6">
                <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Role</p>
                <select
                  value={selectedMember.role}
                  onChange={(e) => handleUpdateRole(selectedMember._id, e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                  <option value="sudoAccountant">Super Admin</option>
                </select>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Only super admins can change roles
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-3">
                <div className="flex gap-3">
                  {selectedMember.isActive ? (
                    <button
                      onClick={() => handleToggleActive(selectedMember._id, true)}
                      className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Deactivate
                    </button>
                  ) : (
                    <button
                      onClick={() => handleToggleActive(selectedMember._id, false)}
                      className="flex-1 px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Activate
                    </button>
                  )}
                  <button
                    onClick={() => handleToggleVerification(selectedMember._id, selectedMember.isVerified)}
                    className={`flex-1 px-4 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
                      selectedMember.isVerified
                        ? "bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/30 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300"
                        : "bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    {selectedMember.isVerified ? "Unverify" : "Verify"}
                  </button>
                </div>
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="w-full px-4 py-3 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  Delete Member
                </button>
              </div>

            </div>

            {/* Close button */}
            <button
              onClick={() => { setSelectedMember(null); setShowDeleteConfirm(false); setDeleteConfirmText(""); }}
              className="absolute top-4 right-4 w-8 h-8 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && selectedMember && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Delete Member?</h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                This will permanently delete <strong>{selectedMember.fullName}</strong> and all their contributions, loans, and messages. This action cannot be undone.
              </p>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Type <span className="font-mono bg-gray-100 dark:bg-gray-600 px-2 py-1 rounded text-red-600">DELETE</span> to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-500 focus:border-transparent"
                placeholder="DELETE"
                autoFocus
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteMember}
                disabled={deleteConfirmText !== "DELETE"}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors disabled:cursor-not-allowed"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}


    </>
  );
}


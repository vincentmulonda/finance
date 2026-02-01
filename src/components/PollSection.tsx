import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface PollSectionProps {
  isAdmin: boolean;
  showCreatePrompt?: boolean;
  onCreatePromptChange?: (show: boolean) => void;
}

// Quick Poll Creation Prompt Dialog (WhatsApp style)
function QuickPollDialog({
  isOpen,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (question: string, options: string[]) => Promise<void>;
}) {
  const [question, setQuestion] = useState("");
  const [option1, setOption1] = useState("");
  const [option2, setOption2] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!question.trim()) {
      toast.error("Poll question is required");
      return;
    }
    if (!option1.trim() || !option2.trim()) {
      toast.error("Please enter at least 2 options");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(question.trim(), [option1.trim(), option2.trim()]);
      setQuestion("");
      setOption1("");
      setOption2("");
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden">
        <div className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Create Poll
          </h3>
          
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Question
              </label>
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="What's your question?"
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#00a884]"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Option 1
              </label>
              <input
                type="text"
                value={option1}
                onChange={(e) => setOption1(e.target.value)}
                placeholder="First option"
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#00a884]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Option 2
              </label>
              <input
                type="text"
                value={option2}
                onChange={(e) => setOption2(e.target.value)}
                placeholder="Second option"
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#00a884]"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-gray-700 flex">
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex-1 py-3 text-sm font-medium text-[#00a884] hover:bg-[#00a884]/10 transition-colors disabled:opacity-50 border-l border-gray-200 dark:border-gray-700"
          >
            {isSubmitting ? "Creating..." : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
}

// WhatsApp-style Empty State
function EmptyState({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="text-center py-8 px-4">
      <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
      </div>
      <p className="text-gray-500 dark:text-gray-400 text-sm">
        {isAdmin ? "No polls yet" : "No active polls"}
      </p>
    </div>
  );
}

// WhatsApp-style Status Badge
function StatusBadge({ isClosed }: { isClosed: boolean }) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${
      isClosed 
        ? "bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400"
        : "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
    }`}>
      {isClosed ? "Closed" : "Active"}
    </span>
  );
}

// Format relative time (WhatsApp style)
function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;
  
  return new Date(timestamp).toLocaleDateString();
}

export function PollSection({ isAdmin, showCreatePrompt = false, onCreatePromptChange }: PollSectionProps) {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pollToDelete, setPollToDelete] = useState<string | null>(null);
  const [votedPolls, setVotedPolls] = useState<Set<string>>(new Set());

  const polls = useQuery(api.polls.getActivePolls, { email: userEmail });
  const createPoll = useMutation(api.polls.createPoll);
  const votePoll = useMutation(api.polls.votePoll);
  const closePoll = useMutation(api.polls.closePoll);
  const deletePoll = useMutation(api.polls.deletePoll);

  const handleCreatePollQuick = async (question: string, options: string[]) => {
    try {
      await createPoll({
        question,
        options,
        email: userEmail,
      });
      toast.success("Poll created!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create poll");
      throw error;
    }
  };

  const handleVote = async (pollId: string, option: string) => {
    try {
      await votePoll({
        pollId: pollId as any,
        option,
        email: userEmail,
      });
      setVotedPolls(prev => new Set([...prev, pollId]));
      toast.success("Vote recorded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to vote");
    }
  };

  const handleClosePoll = async (pollId: string) => {
    try {
      await closePoll({
        pollId: pollId as any,
        email: userEmail,
      });
      toast.success("Poll closed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to close poll");
    }
  };

  const handleDeletePoll = async () => {
    if (!pollToDelete) return;
    
    try {
      await deletePoll({
        pollId: pollToDelete as any,
        email: userEmail,
      });
      toast.success("Poll deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete poll");
    } finally {
      setDeleteConfirmOpen(false);
      setPollToDelete(null);
    }
  };

  const openDeleteConfirm = (pollId: string) => {
    setPollToDelete(pollId);
    setDeleteConfirmOpen(true);
  };

  if (!polls) {
    return (
      <div className="flex justify-center items-center p-8">
        <span className="text-gray-500 dark:text-gray-400 text-sm">Loading...</span>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-900">
      {/* Quick Poll Creation Dialog */}
      <QuickPollDialog
        isOpen={showCreatePrompt}
        onClose={() => onCreatePromptChange?.(false)}
        onSubmit={handleCreatePollQuick}
      />

      {/* Polls List */}
      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        {!polls || polls.length === 0 ? (
          <EmptyState isAdmin={isAdmin} />
        ) : (
          polls.map((poll: any) => {
            const optionPercentage = poll.voteCount > 0;

            return (
              <div key={poll._id} className="p-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                {/* Poll Header */}
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-900 dark:text-white text-sm">
                        {poll.question}
                      </span>
                      <StatusBadge isClosed={poll.isClosed} />
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <span>{poll.creatorName}</span>
                      <span>•</span>
                      <span>{formatRelativeTime(poll.createdAt)}</span>
                      <span>•</span>
                      <span>{poll.voteCount} votes</span>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-1">
                      {!poll.isClosed && (
                        <button
                          onClick={() => handleClosePoll(poll._id)}
                          className="p-1 text-gray-400 hover:text-amber-600"
                          title="Close"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636" />
                          </svg>
                        </button>
                      )}
                      <button
                        onClick={() => openDeleteConfirm(poll._id)}
                        className="p-1 text-gray-400 hover:text-red-500"
                        title="Delete"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>

                {/* Poll Options */}
                <div className="space-y-1">
                  {poll.options.map((option: string) => {
                    const voteCount = poll.voteMap[option] || 0;
                    const percent = poll.voteCount > 0 ? (voteCount / poll.voteCount) * 100 : 0;
                    const isSelected = poll.memberVote === option || votedPolls.has(poll._id);

                    return (
                      <button
                        key={option}
                        onClick={() => !poll.isClosed && handleVote(poll._id, option)}
                        disabled={poll.isClosed}
                        className={`w-full text-left px-3 py-2 rounded-lg transition-all relative ${
                          isSelected
                            ? "bg-[#d9fdd3] dark:bg-[#005c4b]"
                            : "hover:bg-gray-100 dark:hover:bg-gray-800"
                        } ${poll.isClosed ? "cursor-default" : "cursor-pointer"}`}
                      >
                        <div className="flex items-center justify-between relative z-10">
                          <div className="flex items-center gap-2">
                            <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                              isSelected
                                ? "border-[#00a884] bg-[#00a884]"
                                : "border-gray-400 dark:border-gray-500"
                            }`}>
                              {isSelected && (
                                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              )}
                            </span>
                            <span className={`text-sm ${
                              isSelected
                                ? "text-[#00a884] dark:text-[#25d72e] font-medium"
                                : "text-gray-900 dark:text-white"
                            }`}>
                              {option}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              {voteCount}
                            </span>
                            <span className={`text-xs font-medium w-8 text-right ${
                              isSelected
                                ? "text-[#00a884] dark:text-[#25d72e]"
                                : "text-gray-500 dark:text-gray-400"
                            }`}>
                              {percent.toFixed(0)}%
                            </span>
                          </div>
                        </div>
                        
                        {/* Progress Bar (WhatsApp style - simple line) */}
                        {poll.voteCount > 0 && (
                          <div 
                            className={`absolute left-0 top-0 bottom-0 rounded-lg transition-all duration-300 ${
                              isSelected
                                ? "bg-[#d9fdd3]/50 dark:bg-[#005c4b]/30"
                                : "bg-gray-200 dark:bg-gray-700"
                            }`}
                            style={{ width: `${percent}%` }}
                          ></div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Vote Status */}
                {!poll.isClosed && !poll.hasVoted && !votedPolls.has(poll._id) && (
                  <p className="text-xs text-[#00a884] mt-2 select none">
                    Tap to vote
                  </p>
                )}
                {(poll.hasVoted || votedPolls.has(poll._id)) && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 flex items-center gap-1">
                    <svg className="w-3.5 h-3.5 text-[#00a884]" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    You voted
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}


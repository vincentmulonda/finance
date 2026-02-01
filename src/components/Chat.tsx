import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { PollSection } from "./PollSection";

// Background color options
const BACKGROUND_COLORS = [
  { name: "Default Light", value: "#f9fafb", darkValue: "#111827" },
  { name: "Warm Beige", value: "#fef3c7", darkValue: "#78350f" },
  { name: "Soft Blue", value: "#dbeafe", darkValue: "#1e3a8a" },
  { name: "Mint Green", value: "#d1fae5", darkValue: "#065f46" },
  { name: "Soft Pink", value: "#fce7f3", darkValue: "#831843" },
  { name: "Lavender", value: "#ede9fe", darkValue: "#5b21b6" },
  { name: "Peach", value: "#ffedd5", darkValue: "#9a3412" },
  { name: "Sky Blue", value: "#e0f2fe", darkValue: "#075985" },
];

// LocalStorage key
const CHAT_BG_COLOR_KEY = "chatBackgroundColor";
const CHAT_BG_DARK_KEY = "chatBackgroundDark";

export function Chat() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  const [isOnline, setIsOnline] = useState(true);
  
  // Background customization state
  const [bgColor, setBgColor] = useState<string>("#f9fafb");
  const [darkBgColor, setDarkBgColor] = useState<string>("#111827");
  const [showSettings, setShowSettings] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Monitor internet connectivity
  useEffect(() => {
    // Set initial state
    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      toast.success("Connected to internet");
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast.error("Internet unavailable");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Load saved background colors from localStorage
  useEffect(() => {
    const savedLightColor = localStorage.getItem(CHAT_BG_COLOR_KEY);
    const savedDarkColor = localStorage.getItem(CHAT_BG_DARK_KEY);
    
    if (savedLightColor) setBgColor(savedLightColor);
    if (savedDarkColor) setDarkBgColor(savedDarkColor);
  }, []);

  // Detect dark mode
  useEffect(() => {
    const checkDarkMode = () => {
      const isDark = document.documentElement.classList.contains('dark') || 
                     window.matchMedia('(prefers-color-scheme: dark)').matches;
      setIsDarkMode(isDark);
    };
    
    checkDarkMode();
    
    // Listen for dark mode changes
    const observer = new MutationObserver(checkDarkMode);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', checkDarkMode);
    
    return () => {
      observer.disconnect();
      window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', checkDarkMode);
    };
  }, []);


  const onlineMembers = useQuery(api.messages.getOnlineMembers);
  const membersWithStatus = useQuery(api.messages.getMembersWithOnlineStatus);
  const allMembers = useQuery(api.members.getAllMembers);
  const sendMessage = useMutation(api.messages.sendMessage);
  const editMessage = useMutation(api.messages.editMessage);
  const deleteMessage = useMutation(api.messages.deleteMessage);
  const updateLastSeen = useMutation(api.messages.updateLastSeen);
  const addReaction = useMutation(api.messages.addReaction);
  const removeReaction = useMutation(api.messages.removeReaction);
  
  // Get member by email for Clerk auth - always call at top level
  const currentMember = useQuery(
    api.members.getMemberByEmail,
    userEmail ? { email: userEmail } : "skip"
  );
  
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeEmojiCategory, setActiveEmojiCategory] = useState<string>("smileys");
  const [showMembersList, setShowMembersList] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState<string | null>(null);
  const [showPolls, setShowPolls] = useState(false);
  const [openPollDialog, setOpenPollDialog] = useState(false);
  const [votedPolls, setVotedPolls] = useState<Set<string>>(new Set());
  
  const messages = useQuery(api.messages.getMessages, { email: userEmail });
  const polls = useQuery(api.polls.getActivePolls, { email: userEmail });
  const messageReactions = useQuery(api.messages.getMessageReactions, {
    messageIds: messages?.map((m) => m._id) ?? [],
  });
  const votePoll = useMutation(api.polls.votePoll);
  const closePoll = useMutation(api.polls.closePoll);
  const deletePoll = useMutation(api.polls.deletePoll);
  const createPoll = useMutation(api.polls.createPoll);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  
  // Emoji categories
  const emojiCategories: Record<string, string[]> = {
    smileys: ["😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂", "🙂", "😊", "😇", "🥰", "😍", "🤩", "😘", "😗", "😚", "😋", "😛", "😜", "🤪", "😝", "🤑", "🤗", "🤭", "🤫", "🤔", "🤐", "🤨", "😐", "😑", "😶", "😏", "😒", "🙄", "😬", "🤥", "😌", "😔", "😪", "🤤", "😴", "😷"],
    gestures: ["👋", "🤚", "🖐️", "✋", "🖖", "👌", "🤌", "🤏", "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉", "👆", "🖕", "👇", "☝️", "👍", "👎", "✊", "👊", "🤛", "🤜", "👏", "🙌", "👐", "🤲", "🤝", "🙏", "💪", "🦾", "🦿", "🦵", "🦶", "👂", "🦻", "👃", "🧠", "🦷", "🦴"],
    hearts: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘", "💝", "💟", "♥️"],
    objects: ["🎉", "🎊", "🎈", "🎁", "🏆", "🥇", "🎯", "🧿", "💡", "📢", "🔔", "🔕", "🎵", "🎶", "💯", "💢", "♨️", "💧", "🔥", "💩", "💪", "👑", "🎩", "🧢", "⛑️", "📛", "💍", "💎", "🔪", "💣", "🧨", "🎄", "🎋", "🎍"],
    nature: ["🌸", "💮", "🏵️", "🌹", "🥀", "🌺", "🌻", "🌼", "🌷", "🌱", "🪴", "🌲", "🌳", "🌴", "🌵", "🌾", "🌿", "☘️", "🍀", "🍁", "🍂", "🍃", "🍇", "🍈", "🍉", "🍊", "🍋", "🍌", "🍍", "🍎", "🍏", "🍐", "🍑", "🍒", "🍓", "🫐", "🥝", "🍅", "🫒"],
    animals: ["🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐽", "🐸", "🐵", "🙈", "🙉", "🙊", "🐒", "🐔", "🐧", "🐦", "🐤", "🐣", "🐥", "🦆", "🦅", "🦉", "🦇", "🐺", "🐗", "🐴", "🦄", "🐝", "🐛", "🦋", "🐌", "🐞", "🐜", "🦟", "🦗"],
    food: ["🍕", "🍔", "🍟", "🌭", "🍿", "🧈", "🥚", "🍳", "🥓", "🥞", "🧇", "🧀", "🍖", "🍗", "🥩", "🥓", "🌮", "🌯", "🫔", "🥙", "🧆", "🥗", "🥘", "🫕", "🍝", "🍜", "🍲", "🍛", "🍣", "🍱", "🥟", "🦪", "🍤", "🍙", "🍚", "🍘", "🍥", "🥠", "🥮", "🍢", "🍡", "🍧", "🍨", "🍦"],
    symbols: ["🚗", "🚕", "🚙", "🚌", "🚎", "🏎️", "🚓", "🚑", "🚒", "🚐", "🛻", "🚚", "🚛", "🚜", "🏍️", "🛵", "🚲", "🛴", "🛺", "🚨", "🚔", "🚍", "🚘", "🚖", "🚡", "🚠", "🚟", "🛤️", "🛣️", "⛽", "🚧", "🚦", "🚥", "🚏", "🗺️", "🗼", "🗽", "⛲", "⛱️", "🏖️", "🏝️", "🏜️", "🌋", "⛰️", "🏔️"],
    tech: ["📱", "📲", "💻", "🖥️", "🖨️", "⌨️", "🖱️", "🖲️", "💽", "💾", "💿", "📀", "🧮", "🎥", "🎞️", "📽️", "📺", "📷", "📸", "📹", "📼", "🔍", "🔎", "🕯️", "💡", "🔦", "🏮", "🪔", "📔", "📕", "📗", "📘", "📙", "📚", "📖", "🔖", "🧷", "🔗", "📎", "🖇️", "📐", "📏", "🧮", "📌", "📍", "✂️"],
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isFullscreen]);

  // Update last seen periodically to show online status
  useEffect(() => {
    if (!userEmail) return;

    // Update immediately
    updateLastSeen({ email: userEmail });

    // Update every minute
    const interval = setInterval(() => {
      updateLastSeen({ email: userEmail });
    }, 60000);

    return () => clearInterval(interval);
  }, [userEmail, updateLastSeen]);

  // Check if a member is online
  const isMemberOnline = useCallback((memberId: string) => {
    if (!onlineMembers) return false;
    return onlineMembers.some(m => m.id === memberId);
  }, [onlineMembers]);

  // Check if a member is verified
  const isMemberVerified = useCallback((memberId: string) => {
    if (!allMembers) return false;
    const member = allMembers.find((m: any) => m._id === memberId);
    return member?.isVerified || false;
  }, [allMembers]);

  // Check if a message can be edited (within 10 minutes)
  const canEditMessage = useCallback((messageSentAt: number) => {
    const tenMinutes = 10 * 60 * 1000; // 10 minutes in milliseconds
    return Date.now() - messageSentAt < tenMinutes;
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) {
      toast.error("Please enter a message");
      return;
    }

    setIsLoading(true);
    try {
      await sendMessage({
        email: userEmail,
        content: newMessage.trim(),
        image: undefined,
      });

      setNewMessage("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to send message");
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    
    // Simulate typing indicator
    setIsTyping(true);
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      setIsTyping(false);
    }, 1000);
  };

  // Start editing a message
  const startEditing = (messageId: string, currentContent: string) => {
    setEditingMessageId(messageId);
    setEditContent(currentContent);
  };

  // Save edited message
  const saveEdit = async (messageId: string) => {
    if (!editContent.trim()) {
      toast.error("Message cannot be empty");
      return;
    }

    try {
      await editMessage({ messageId: messageId as any, content: editContent.trim(), email: userEmail });
      toast.success("Message updated");
      setEditingMessageId(null);
      setEditContent("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to edit message");
    }
  };

  // Cancel editing
  const cancelEdit = () => {
    setEditingMessageId(null);
    setEditContent("");
  };

  // Confirm delete message
  const confirmDelete = async () => {
    if (!deleteConfirmId) return;

    try {
      await deleteMessage({ messageId: deleteConfirmId as any, email: userEmail });
      toast.success("Message deleted");
      setDeleteConfirmId(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete message");
    }
  };

  // Toggle fullscreen
  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  // Handle poll voting
  const handlePollVote = async (pollId: string, option: string) => {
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

  // Handle poll closing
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

  // Handle poll deletion
  const handleDeletePoll = async (pollId: string) => {
    try {
      await deletePoll({
        pollId: pollId as any,
        email: userEmail,
      });
      toast.success("Poll deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete poll");
    }
  };

  // Handle poll creation from chat
  const handleCreatePollQuick = async (question: string, options: string[]) => {
    try {
      await createPoll({
        question,
        options,
        email: userEmail,
      });
      toast.success("Poll created!");
      setOpenPollDialog(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create poll");
    }
  };

  // Handle background color change
  const handleBgColorChange = (lightColor: string, darkColor: string, name: string) => {
    setBgColor(lightColor);
    setDarkBgColor(darkColor);
    localStorage.setItem(CHAT_BG_COLOR_KEY, lightColor);
    localStorage.setItem(CHAT_BG_DARK_KEY, darkColor);
  };

  // Reset to default colors
  const resetBgColors = () => {
    const defaultLight = "#f9fafb";
    const defaultDark = "#111827";
    setBgColor(defaultLight);
    setDarkBgColor(defaultDark);
    localStorage.setItem(CHAT_BG_COLOR_KEY, defaultLight);
    localStorage.setItem(CHAT_BG_DARK_KEY, defaultDark);
    toast.success("Background reset to default");
  };

  if (!messages || !currentMember) {
    return (
      <div className="flex justify-center items-center h-96">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-10 h-10 border-4 border-blue-200 dark:border-blue-800 rounded-full border-t-blue-600 animate-spin"></div>
          <p className="text-gray-500 dark:text-gray-400">Loading chat...</p>
        </div>
      </div>
    );
  }

  // Fullscreen styles
  const fullscreenClass = isFullscreen 
    ? "fixed inset-0 z-50 m-0 rounded-none h-screen" 
    : "rounded-xl";

  // Online count
  const onlineCount = onlineMembers?.length || 0;

  return (
    <div className={`bg-white dark:bg-gray-800 shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden transition-all duration-300 ${fullscreenClass}`}>
      {/* Chat Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative">
              <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              {/* Online indicator */}
              <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                onlineCount > 0 ? 'bg-green-400' : 'bg-gray-400'
              }`}></div>
            </div>
            <div>
              <h3 className="font-semibold">Partnership Chat</h3>
              <p className="text-xs text-blue-100 flex items-center gap-1">
                <span className={`w-2 h-2 rounded-full ${onlineCount > 0 ? 'bg-green-300' : 'bg-gray-300'}`}></span>
                {onlineCount > 0 ? `${onlineCount} online` : 'All offline'}
              </p>
            </div>
          </div>
          
          {/* Right side: Connection status, Members button, and fullscreen toggle */}
          <div className="flex items-center space-x-3">
            {/* Internet status indicator */}
            {!isOnline && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/80 rounded-lg animate-pulse">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-2.83m-1.414 5.658a9 9 0 01-2.167-9.238m7.824 2.167a1 1 0 111.414 1.414m-1.414-1.414L3 3m8.293 8.293l1.414 1.414" />
                </svg>
                <span className="text-xs font-medium">No internet</span>
              </div>
            )}

            {/* Create Poll Button */}
            {(currentMember?.role === "admin" || currentMember?.role === "sudoAccountant") && (
              <button
                onClick={() => {
                  setShowPolls(true);
                  setOpenPollDialog(true);
                }}
                className="p-2 rounded-lg transition-colors hover:bg-white/10"
                title="Create poll"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                </svg>
              </button>
            )}

            {/* Members List Button */}
            <button
              onClick={() => setShowMembersList(!showMembersList)}
              className={`p-2 rounded-lg transition-colors relative ${
                showMembersList ? 'bg-white/20' : 'hover:bg-white/10'
              }`}
              title="Show members list"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              {/* Member count badge */}
              {allMembers && allMembers.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-xs flex items-center justify-center font-medium">
                  {allMembers.length}
                </span>
              )}
            </button>
            
            {/* Fullscreen Toggle Button */}
            <button
              onClick={toggleFullscreen}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              )}
            </button>
            
            {/* Settings Toggle Button */}
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-lg transition-colors ${showSettings ? 'bg-white/20' : 'hover:bg-white/10'}`}
              title="Chat background settings"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="bg-white/95 dark:bg-gray-800/95 border-t border-gray-100 dark:border-gray-700 p-4 animate-fadeIn">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-medium text-gray-900 dark:text-white">Chat Background</h4>
            <button
              onClick={resetBgColors}
              className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
            >
              Reset to Default
            </button>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {BACKGROUND_COLORS.map((color) => (
              <button
                key={color.name}
                onClick={() => handleBgColorChange(color.value, color.darkValue, color.name)}
                className={`relative group rounded-full overflow-hidden transition-all duration-200 ${
                  bgColor === color.value ? 'ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-gray-800' : 'hover:ring-2 hover:ring-gray-300 dark:hover:ring-gray-600'
                }`}
                title={color.name}
              >
                {/* Light mode preview - rounded */}
                <div 
                  className="h-10 w-10 rounded-full"
                  style={{ backgroundColor: color.value }}
                >
                  {/* Dark mode indicator */}
                  <div 
                    className="absolute bottom-0 right-0 w-4 h-4 rounded-full"
                    style={{ backgroundColor: color.darkValue }}
                  ></div>
                </div>
                {/* Color name tooltip */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 dark:bg-gray-700 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                  {color.name}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Members List Panel */}
      {showMembersList && (
        <div className="bg-white/95 dark:bg-gray-800/95 border-t border-gray-100 dark:border-gray-700 p-4 animate-fadeIn">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Members ({allMembers?.length || 0})
            </h4>
            <button
              onClick={() => setShowMembersList(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          {/* Online/Offline Stats */}
          <div className="flex items-center gap-4 mb-3 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-green-400 rounded-full animate-pulse"></span>
              <span className="text-gray-600 dark:text-gray-400">
                {onlineCount} online
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-gray-300 dark:bg-gray-600 rounded-full"></span>
              <span className="text-gray-600 dark:text-gray-400">
                {(allMembers?.length || 0) - onlineCount} offline
              </span>
            </div>
          </div>

          {/* Members List */}
          {membersWithStatus && membersWithStatus.length > 0 ? (
            <div className="max-h-60 overflow-y-auto space-y-1">
              {membersWithStatus
                .sort((a: any, b: any) => {
                  // Sort: online first, then by name
                  if (a.isOnline && !b.isOnline) return -1;
                  if (!a.isOnline && b.isOnline) return 1;
                  return a.fullName.localeCompare(b.fullName);
                })
                .map((member: any) => (
                <div
                  key={member.id}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  {/* Avatar with online indicator */}
                  <div className="relative flex-shrink-0">
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-sm font-medium">
                      {member.fullName.charAt(0).toUpperCase()}
                    </div>
                    {/* Online indicator ring */}
                    <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-gray-800 ${
                      member.isOnline ? 'bg-green-400' : 'bg-gray-300 dark:bg-gray-600'
                    }`}></span>
                  </div>
                  
                  {/* Member info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate flex items-center gap-1.5">
                      {member.fullName}
                      {member.isOnline && (
                        <span className="text-[10px] text-green-500 dark:text-green-400 font-normal flex items-center gap-0.5">
                          <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span>
                          Online
                        </span>
                      )}
                    </p>
                    {/* Verification badge */}
                    {member.isVerified && (
                      <div className="flex items-center gap-1 mt-0.5">
                        <svg className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                          <path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
                        </svg>
                        <span className="text-[10px] text-blue-500 dark:text-blue-400">Verified</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-gray-500 dark:text-gray-400">
              <svg className="w-12 h-12 mx-auto mb-2 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <p className="text-sm">No members found</p>
            </div>
          )}
        </div>
      )}

      {/* Messages Container */}
      <div 
        className="h-[calc(100vh-220px)] min-h-[200px] max-h-[calc(100vh-140px)] sm:h-[320px] md:h-[400px] lg:h-[480px] overflow-y-auto p-3 sm:p-4 space-y-2 sm:space-y-4"
        style={{ 
          backgroundColor: isDarkMode ? darkBgColor : bgColor,
          transition: 'background-color 0.3s ease'
        }}
      >
        {!messages || messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400">
            <svg className="w-16 h-16 mb-4 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p className="text-center">No messages yet.</p>
            <p className="text-sm">Start the conversation!</p>
          </div>
        ) : (
          <>
            {/* Render all polls and messages */}
            {polls && polls.length > 0 && (
              polls.map((poll: any) => {
                const optionPercentage = poll.voteCount > 0;
                const isCreator = poll.createdBy === currentMember?._id;

                return (
                  <div
                    key={`poll-${poll._id}`}
                    className="flex justify-start animate-fadeIn mb-2"
                  >
                    <div className="bg-white dark:bg-gray-700 rounded-lg p-3 max-w-sm shadow-sm border border-gray-100 dark:border-gray-600">
                      {/* Poll Question */}
                      <div className="mb-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-gray-900 dark:text-white text-sm pr-2">
                            {poll.question}
                          </p>
                          {poll.isClosed && (
                            <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-xs rounded whitespace-nowrap flex-shrink-0">
                              Closed
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {poll.creatorName} • {poll.voteCount} {poll.voteCount === 1 ? 'vote' : 'votes'}
                        </div>
                      </div>

                      {/* Poll Options */}
                      <div className="space-y-2 mb-3">
                        {poll.options.map((option: string) => {
                          const voteCount = poll.voteMap[option] || 0;
                          const percent = poll.voteCount > 0 ? (voteCount / poll.voteCount) * 100 : 0;
                          const isSelected = poll.memberVote === option || votedPolls.has(poll._id);

                          return (
                            <button
                              key={option}
                              onClick={() => !poll.isClosed && handlePollVote(poll._id, option)}
                              disabled={poll.isClosed}
                              className={`w-full text-left px-2.5 py-2 rounded transition-all relative text-sm ${
                                isSelected
                                  ? "bg-green-100 dark:bg-green-900/30"
                                  : "bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700"
                              } ${poll.isClosed ? "cursor-default" : "cursor-pointer"}`}
                            >
                              <div className="flex items-center justify-between relative z-10">
                                <div className="flex items-center gap-2">
                                  <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                    isSelected
                                      ? "border-green-600 bg-green-600"
                                      : "border-gray-400 dark:border-gray-500"
                                  }`}>
                                    {isSelected && (
                                      <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                      </svg>
                                    )}
                                  </span>
                                  <span className={`text-sm ${
                                    isSelected
                                      ? "text-green-600 dark:text-green-400 font-medium"
                                      : "text-gray-900 dark:text-white"
                                  }`}>
                                    {option}
                                  </span>
                                </div>
                                <span className="text-xs text-gray-600 dark:text-gray-400">
                                  {voteCount} • {percent.toFixed(0)}%
                                </span>
                              </div>
                              {/* Progress Bar */}
                              {poll.voteCount > 0 && (
                                <div 
                                  className={`absolute left-0 top-0 bottom-0 rounded transition-all ${
                                    isSelected
                                      ? "bg-green-200 dark:bg-green-900/50"
                                      : "bg-gray-200 dark:bg-gray-700"
                                  }`}
                                  style={{ width: `${percent}%` }}
                                ></div>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Votes Status */}
                      {!poll.isClosed && !poll.hasVoted && !votedPolls.has(poll._id) && (
                        <p className="text-xs text-green-600 dark:text-green-400">Tap to vote</p>
                      )}
                      {(poll.hasVoted || votedPolls.has(poll._id)) && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                          <svg className="w-3 h-3 text-green-600 dark:text-green-400" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                          You voted
                        </p>
                      )}

                      {/* Admin Controls */}
                      {currentMember && (currentMember.role === "admin" || currentMember.role === "sudoAccountant") && (
                        <div className="flex gap-2 mt-3 pt-2 border-t border-gray-200 dark:border-gray-600">
                          {!poll.isClosed && (
                            <button
                              onClick={() => handleClosePoll(poll._id)}
                              className="px-2 py-1 text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded hover:bg-amber-200 dark:hover:bg-amber-900/50 transition-colors"
                            >
                              Close
                            </button>
                          )}
                          <button
                            onClick={() => handleDeletePoll(poll._id)}
                            className="px-2 py-1 text-xs bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 rounded hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {/* Regular messages */}
            {messages.map((message) => {
              const isOwnMessage = message.senderId === currentMember._id;
            const senderOnline = !isOwnMessage && isMemberOnline(message.senderId);
            const senderVerified = isMemberVerified(message.senderId);
            const editable = isOwnMessage && canEditMessage(message.sentAt);
            return (
              <div
                key={message._id}
                className={`flex ${isOwnMessage ? "justify-end" : "justify-start"} animate-fadeIn group`}
              >
                <div
                  className={`relative max-w-[85%] sm:max-w-[80%] lg:max-w-[70%] rounded-xl sm:rounded-2xl px-3 py-2 sm:px-4 sm:py-3 ${
                    isOwnMessage
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-sm sm:rounded-br-md"
                      : "bg-white dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-100 dark:border-gray-600 rounded-bl-sm shadow-sm"
                  }`}
                >
                  {/* Message Actions (only for own messages and within 10 minutes) */}
                  {editable && (
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity flex space-x-1">
                      {/* Edit Button */}
                      <button
                        onClick={() => startEditing(message._id, message.content)}
                        className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                        title="Edit message"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      
                      {/* Delete Button */}
                      <button
                        onClick={() => setDeleteConfirmId(message._id)}
                        className="p-1.5 hover:bg-red-500/30 rounded-lg transition-colors"
                        title="Delete message"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  )}
                  
                  {/* Non-own message: show sender name with verification tick */}
                  {!isOwnMessage && (
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-xs font-medium text-gray-600 dark:text-gray-400 flex items-center gap-1">
                        {(message as any).senderName}
                        {senderVerified && (
                          <svg className="w-4 h-4 text-blue-500 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            <path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
                          </svg>
                        )}
                      </p>
                      {/* Online indicator for other users' messages */}
                      {senderOnline && (
                        <span className="flex items-center gap-1">
                          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                          <span className="text-[10px] text-green-500 dark:text-green-400">Online</span>
                        </span>
                      )}
                    </div>
                  )}
                  
                  {/* Message Content or Edit Input */}
                  {editingMessageId === message._id ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-white/50"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit(message._id);
                          if (e.key === 'Escape') cancelEdit();
                        }}
                      />
                      <div className="flex space-x-2">
                        <button
                          onClick={() => saveEdit(message._id)}
                          className="px-3 py-1 bg-white/20 hover:bg-white/30 rounded-lg text-xs transition-colors"
                        >
                          Save
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {message.content && (
                        <p className="text-sm leading-relaxed">{message.content}</p>
                      )}
                      
                      {/* Message Footer: Edited badge, verification tick, timestamp */}
                      <div className="flex items-center justify-between mt-1 gap-2">
                        <div className="flex items-center gap-2">
                          {/* Edited Badge */}
                          {(message as any).isEdited && (
                            <p className={`text-xs ${
                              isOwnMessage ? "text-blue-200" : "text-gray-400 dark:text-gray-500"
                            }`}>
                              Edited
                            </p>
                          )}
                          
                          {/* Own message verification tick */}
                          {isOwnMessage && senderVerified && (
                            <svg className="w-4 h-4 text-blue-300 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                              <path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
                            </svg>
                          )}
                        </div>
                        
                        {/* Timestamp */}
                        <p className={`text-xs ${
                          isOwnMessage ? "text-blue-100" : "text-gray-400 dark:text-gray-500"
                        }`}>
                          {new Date(message.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      
                      {/* Show edit timeout warning if close to expiring */}
                      {editable && isOwnMessage && (() => {
                        const timeLeft = 10 * 60 * 1000 - (Date.now() - message.sentAt);
                        if (timeLeft > 0 && timeLeft < 60000) { // Less than 1 minute left
                          const secondsLeft = Math.ceil(timeLeft / 1000);
                          return (
                            <p className="text-xs text-orange-300 mt-1">
                              Edit expires in {secondsLeft}s
                            </p>
                          );
                        }
                        return null;
                      })()}
                    </>
                  )}

                  {/* Reaction Button */}
                  <div className="absolute -bottom-2 left-2 opacity-0 group-hover:opacity-100 transition-all duration-200 transform hover:scale-110">
                    <button
                      onClick={() => setShowReactionPicker(showReactionPicker === message._id ? null : message._id)}
                      className="p-2 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-200"
                      title="Add reaction"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h1m4 0h1m-6 4h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                      </svg>
                    </button>
                  </div>

                  {/* Reaction Picker */}
                  {showReactionPicker === message._id && (
                    <div className="absolute top-full left-0 mt-2 p-3 bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900 border border-gray-200 dark:border-gray-600 rounded-xl shadow-2xl z-20 animate-bounce-in">
                      <div className="flex gap-2">
                        {["👍", "❤️", "😂", "😮", "😢", "😡", "🎉", "🔥"].map((emoji) => (
                          <button
                            key={emoji}
                            onClick={async () => {
                              try {
                                await addReaction({
                                  messageId: message._id,
                                  emoji,
                                  email: userEmail,
                                });
                                setShowReactionPicker(null);
                                toast.success(`Reacted with ${emoji}`);
                              } catch (error) {
                                toast.error("Failed to add reaction");
                              }
                            }}
                            className="p-2 hover:bg-gradient-to-br hover:from-blue-100 hover:to-indigo-100 dark:hover:from-blue-900/30 dark:hover:to-indigo-900/30 rounded-lg transition-all duration-200 hover:scale-125 transform cursor-pointer"
                            title={`React with ${emoji}`}
                          >
                            <span className="text-2xl filter drop-shadow-md">{emoji}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Reactions Display */}
                {messageReactions && (() => {
                  const messageReactionData = messageReactions.find(r => r.messageId === message._id);
                  if (!messageReactionData || !messageReactionData.reactions) return null;

                  const reactionEntries = messageReactionData.reactions;
                  if (reactionEntries.length === 0) return null;

                  return (
                    <div className="mt-2 flex flex-wrap gap-1.5 animate-bounce-in">
                      {reactionEntries.map((reaction) => (
                        <button
                          key={reaction.emoji}
                          onClick={async () => {
                            try {
                              await removeReaction({
                                messageId: message._id,
                                email: userEmail,
                              });
                            } catch (error) {
                              toast.error("Failed to remove reaction");
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs transition-all duration-200 cursor-pointer hover:opacity-80"
                          title={`${reaction.members.join(', ')} reacted with ${reaction.emoji}`}
                        >
                          <span className="text-base transform hover:scale-125 transition-transform duration-200">{reaction.emoji}</span>
                          <span className="text-foreground/60 dark:text-foreground/50">{reaction.count}</span>
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>
            );
          })}
          </>
        )}
        
        {/* Typing Indicator */}
        {isTyping && (
          <div className="flex justify-start animate-fadeIn">
            <div className="bg-white dark:bg-gray-700 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm border border-gray-100 dark:border-gray-600">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Polls Section Toggle */}
      <div className="px-4 pt-3 pb-0 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700">
        {showPolls && (
          <div className="mb-3 max-h-96 overflow-y-auto">
            <PollSection 
              isAdmin={currentMember?.role === "admin" || currentMember?.role === "sudoAccountant"}
              showCreatePrompt={openPollDialog}
              onCreatePromptChange={setOpenPollDialog}
            />
          </div>
        )}
      </div>

      {/* Message Input */}
      <form onSubmit={(e) => { e.preventDefault(); void handleSubmit(e); }} className="p-4 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700">
        {/* Emoji Picker */}
        {showEmojiPicker && (
          <div className="mb-3 p-3 bg-gray-100 dark:bg-gray-700 rounded-xl animate-fadeIn">
            {/* Category Tabs */}
            <div className="flex flex-wrap gap-1 mb-2 pb-2 border-b border-gray-200 dark:border-gray-600">
              {Object.keys(emojiCategories).map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveEmojiCategory(category)}
                  className={`px-2 py-1 text-xs rounded-lg transition-colors ${
                    activeEmojiCategory === category
                      ? "bg-blue-100 dark:bg-blue-900/30 text-blue-600 font-medium"
                      : "text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600"
                  }`}
                >
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                </button>
              ))}
            </div>
            
            {/* Emoji Grid */}
            <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
              {emojiCategories[activeEmojiCategory]?.map((emoji, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => {
                    setNewMessage(prev => prev + emoji);
                    setShowEmojiPicker(false);
                  }}
                  className="text-xl hover:scale-125 transition-transform hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg p-1"
                  title={emoji}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}
        
        {/* Input Row */}
        <div className="flex space-x-3">
          {/* Emoji Picker Toggle */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className={`p-3 rounded-xl transition-all duration-200 ${
                showEmojiPicker 
                  ? "bg-blue-100 dark:bg-blue-900/30 text-blue-600" 
                  : "bg-gray-100 dark:bg-gray-700 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              }`}
              title="Add emoji"
            >
              <span className="text-xl">😊</span>
            </button>
          </div>
          
          <input
            type="text"
            value={newMessage}
            onChange={handleInputChange}
            placeholder={isOnline ? "Type your message..." : "No internet connection"}
            disabled={!isOnline}
            className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 border-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          
          <button
            type="submit"
            disabled={isLoading || !newMessage.trim() || !isOnline}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg shadow-blue-500/30 flex items-center justify-center"
            title={!isOnline ? "No internet connection" : "Send message"}
          >
            {isLoading ? (
              <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            )}
          </button>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-sm mx-4 shadow-xl animate-fadeIn">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h4 className="text-lg font-semibold text-gray-900 dark:text-white">Delete Message</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">This action cannot be undone.</p>
              </div>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


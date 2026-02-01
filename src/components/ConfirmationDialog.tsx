import { useState, useEffect, ReactNode } from "react";

interface ConfirmationDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: "danger" | "primary" | "warning";
  icon?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  isOpen,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  confirmVariant = "danger",
  icon,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
    } else {
      setTimeout(() => setIsVisible(false), 200);
    }
  }, [isOpen]);

  if (!isVisible) return null;

  const variantStyles = {
    danger: "bg-red-600 hover:bg-red-700 focus:ring-red-500",
    primary: "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500",
    warning: "bg-yellow-600 hover:bg-yellow-700 focus:ring-yellow-500",
  };

  const iconBgColors = {
    danger: "bg-red-100 dark:bg-red-900/30",
    primary: "bg-blue-100 dark:bg-blue-900/30",
    warning: "bg-yellow-100 dark:bg-yellow-900/30",
  };

  const iconColors = {
    danger: "text-red-600 dark:text-red-400",
    primary: "text-blue-600 dark:text-blue-400",
    warning: "text-yellow-600 dark:text-yellow-400",
  };

  return (
    <div 
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
        isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
      } transition-opacity duration-200`}
    >
      {/* Backdrop */}
      <div 
        className={`absolute inset-0 bg-black/50 backdrop-blur-sm ${
          isOpen ? "opacity-100" : "opacity-0"
        } transition-opacity duration-200`}
        onClick={onCancel}
      />
      
      {/* Dialog */}
      <div 
        className={`relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full transform transition-all duration-300 ${
          isOpen 
            ? "scale-100 translate-y-0 opacity-100" 
            : "scale-95 translate-y-4 opacity-0"
        }`}
      >
        {/* Header with icon */}
        <div className="flex items-center justify-center pt-6 pb-4">
          <div className={`w-16 h-16 ${iconBgColors[confirmVariant]} rounded-full flex items-center justify-center`}>
            {icon || (
              <svg 
                className={`w-8 h-8 ${iconColors[confirmVariant]}`} 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" 
                />
              </svg>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="px-6 text-center">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
            {title}
          </h3>
          <p className="text-gray-600 dark:text-gray-300">
            {message}
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3 p-6 pt-4">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 px-4 py-2.5 text-white rounded-xl font-medium transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 ${variantStyles[confirmVariant]}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

// Hook for using confirmation dialog
interface UseConfirmationOptions {
  title?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: "danger" | "primary" | "warning";
}

export function useConfirmation<T extends () => Promise<void> | void>(
  callback: T,
  options: UseConfirmationOptions = {}
) {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [config, setConfig] = useState<UseConfirmationOptions>(options);

  const confirm = (action?: () => void, customOptions?: Partial<UseConfirmationOptions>) => {
    if (customOptions) {
      setConfig({ ...config, ...customOptions });
    }
    if (action) {
      setPendingAction(() => action);
    }
    setIsOpen(true);
  };

  const handleConfirm = () => {
    if (pendingAction) {
      pendingAction();
    } else {
      callback();
    }
    setIsOpen(false);
    setPendingAction(null);
  };

  const handleCancel = () => {
    setIsOpen(false);
    setPendingAction(null);
  };

  const Dialog = () => (
    <ConfirmationDialog
      isOpen={isOpen}
      title={config.title || "Confirm Action"}
      message={config.message || "Are you sure you want to proceed with this action?"}
      confirmText={config.confirmText || "Confirm"}
      cancelText={config.cancelText || "Cancel"}
      confirmVariant={config.confirmVariant || "danger"}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
    />
  );

  return { confirm, Dialog };
}


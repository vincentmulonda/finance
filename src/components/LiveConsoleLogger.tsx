// Component to display real-time console logs and system events
import { useState, useEffect } from "react";

interface LogEntry {
  timestamp: number;
  level: "info" | "warning" | "error" | "log";
  message: string;
  data?: any;
}

export function LiveConsoleLogger() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const maxLogs = 100;

  useEffect(() => {
    // Intercept console methods
    const originalLog = console.log;
    const originalError = console.error;
    const originalWarn = console.warn;

    const addLog = (level: LogEntry["level"], message: any, data?: any) => {
      const logEntry: LogEntry = {
        timestamp: Date.now(),
        level,
        message: typeof message === "string" ? message : JSON.stringify(message),
        data,
      };

      setLogs((prev) => {
        const newLogs = [logEntry, ...prev];
        return newLogs.slice(0, maxLogs);
      });
    };

    console.log = (...args) => {
      originalLog(...args);
      addLog("log", args[0], args.slice(1));
    };

    console.error = (...args) => {
      originalError(...args);
      addLog("error", args[0], args.slice(1));
    };

    console.warn = (...args) => {
      originalWarn(...args);
      addLog("warning", args[0], args.slice(1));
    };

    return () => {
      console.log = originalLog;
      console.error = originalError;
      console.warn = originalWarn;
    };
  }, []);

  const getLevelColor = (level: LogEntry["level"]) => {
    const colors = {
      log: "text-gray-600 dark:text-gray-400",
      info: "text-blue-600 dark:text-blue-400",
      warning: "text-yellow-600 dark:text-yellow-400",
      error: "text-red-600 dark:text-red-400",
    };
    return colors[level];
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="bg-gray-900 dark:bg-gray-950 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors shadow-lg flex items-center gap-2"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        Console ({logs.length})
      </button>

      {isExpanded && (
        <div className="absolute bottom-12 right-0 bg-gray-900 dark:bg-gray-950 text-gray-100 rounded-lg shadow-2xl w-96 max-h-96 overflow-hidden flex flex-col border border-gray-700">
          <div className="bg-gray-800 px-4 py-2 border-b border-gray-700 flex items-center justify-between sticky top-0">
            <h3 className="font-semibold text-sm">System Console</h3>
            <button
              onClick={() => setLogs([])}
              className="text-xs text-gray-400 hover:text-gray-200"
            >
              Clear
            </button>
          </div>
          <div className="overflow-y-auto flex-1 font-mono text-xs space-y-1 p-3">
            {logs.length === 0 ? (
              <div className="text-gray-500">No logs yet...</div>
            ) : (
              logs.map((log, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-gray-500 flex-shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span className={getLevelColor(log.level)} >
                    [{log.level.toUpperCase()}]
                  </span>
                  <span className="text-gray-300 flex-1 break-words">{log.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

import React from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export function MemberReports() {
  const groupTotal = useQuery(api.reports.getGroupTotalContributed as any);

  return (
    <div className="space-y-4">
      <h4 className="text-lg font-medium">Reports</h4>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Your admin has enabled reports for members. Below is a summary.
      </p>

      <div className="bg-white dark:bg-gray-800 rounded p-4 border dark:border-gray-700">
        <p className="text-sm text-gray-600 dark:text-gray-400">Group Total Contributions</p>
        <p className="text-2xl font-bold">MWK {groupTotal ? groupTotal.total.toLocaleString() : "0"}</p>
      </div>
    </div>
  );
}

export default MemberReports;

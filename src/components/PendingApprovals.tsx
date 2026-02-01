import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

export function PendingApprovals() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  
  const pendingContributions = useQuery(api.contributions.getPendingContributions, userEmail ? { email: userEmail } : undefined);
  const pendingLoans = useQuery(api.loans.getPendingLoans, userEmail ? { email: userEmail } : undefined);
  
  const approveContribution = useMutation(api.contributions.approveContribution);
  const approveLoan = useMutation(api.loans.approveLoan);
  const markLoanAsPaid = useMutation(api.loans.markLoanAsPaid);

  const handleApproveContribution = async (contributionId: string, approved: boolean) => {
    try {
      await approveContribution({ contributionId: contributionId as any, approved });
      toast.success(`Contribution ${approved ? "approved" : "rejected"}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to process contribution");
    }
  };

  const handleApproveLoan = async (loanId: string, approved: boolean) => {
    try {
      await approveLoan({ loanId: loanId as any, approved });
      toast.success(`Loan ${approved ? "approved" : "rejected"}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to process loan");
    }
  };

  const handleMarkPaid = async (loanId: string) => {
    try {
      await markLoanAsPaid({ loanId: loanId as any });
      toast.success("Loan marked as paid");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to mark loan as paid");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-semibold mb-4">Pending Contributions</h3>
        {pendingContributions && pendingContributions.length > 0 ? (
          <div className="space-y-4">
            {pendingContributions.map((contribution) => (
              <div key={contribution._id} className="border rounded-lg p-4 bg-white">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium">{contribution.memberName} (@{contribution.memberUsername})</p>
                    <p className="text-lg font-semibold">MWK {contribution.amount.toLocaleString()}</p>
                    <p className="text-gray-600">Month: {contribution.month}</p>
                    <p className="text-sm text-gray-500">
                      Submitted: {new Date(contribution.submittedAt).toLocaleString()}
                    </p>
                    {contribution.proofOfPayment && (
                      <a
                        href={`/api/storage/${contribution.proofOfPayment}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline text-sm"
                      >
                        View Proof of Payment
                      </a>
                    )}
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleApproveContribution(contribution._id, true)}
                      className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleApproveContribution(contribution._id, false)}
                      className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No pending contributions.</p>
        )}
      </div>

      <div>
        <h3 className="text-lg font-semibold mb-4">Pending Loans</h3>
        {pendingLoans && pendingLoans.length > 0 ? (
          <div className="space-y-4">
            {pendingLoans.map((loan) => (
              <div key={loan._id} className="border rounded-lg p-4 bg-white">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium">{loan.borrowerName} (@{loan.borrowerUsername})</p>
                    <p className="text-lg font-semibold">MWK {loan.amount.toLocaleString()}</p>
                    <p className="text-sm text-gray-500">
                      Requested: {new Date(loan.requestedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleApproveLoan(loan._id, true)}
                      className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleApproveLoan(loan._id, false)}
                      className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No pending loans.</p>
        )}
      </div>

      <div>
        <h3 className="text-lg font-semibold mb-4">Approved Loans (Mark as Paid)</h3>
        <ApprovedLoans onMarkPaid={handleMarkPaid} />
      </div>
    </div>
  );
}

function ApprovedLoans({ onMarkPaid }: { onMarkPaid: (loanId: string) => void }) {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  
  // Pass email for Clerk auth (only if email is available)
  const allLoans = useQuery(api.loans.getAllLoans, userEmail ? { email: userEmail } : undefined);
  
  const approvedLoans = allLoans?.filter(loan => loan.status === "approved") || [];

  if (approvedLoans.length === 0) {
    return <p className="text-gray-500">No approved loans awaiting payment.</p>;
  }

  return (
    <div className="space-y-4">
      {approvedLoans.map((loan) => (
        <div key={loan._id} className="border rounded-lg p-4 bg-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-medium">{(loan as any).borrowerName} (@{(loan as any).borrowerUsername})</p>
              <p className="text-lg font-semibold">MWK {loan.amount.toLocaleString()}</p>
              <p className="text-sm text-gray-500">
                Approved: {loan.approvedAt ? new Date(loan.approvedAt).toLocaleString() : "N/A"}
              </p>
            </div>
            <button
              onClick={() => onMarkPaid(loan._id)}
              className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700"
            >
              Mark as Paid
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

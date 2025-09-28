import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";
import { toast } from "sonner";

interface CreditTabProps {
  user: any;
}

export function CreditTab({ user }: CreditTabProps) {
  const [selectedAccount, setSelectedAccount] = useState<Id<"creditAccounts"> | null>(null);
  const creditAccounts = useQuery(api.credit.listCreditAccounts);
  const receivablesSummary = useQuery(api.credit.getReceivablesSummary);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-gray-900">Credit Management</h2>
      </div>

      {/* Summary Cards */}
      {receivablesSummary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="bg-red-500 rounded-md p-3 text-white text-xl">
                💳
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Outstanding</p>
                <p className="text-2xl font-semibold text-gray-900">
                  ₹{receivablesSummary.totalOutstanding.toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="bg-green-500 rounded-md p-3 text-white text-xl">
                💰
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Advance</p>
                <p className="text-2xl font-semibold text-gray-900">
                  ₹{receivablesSummary.totalAdvance.toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="bg-blue-500 rounded-md p-3 text-white text-xl">
                👥
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Accounts</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {receivablesSummary.activeAccounts}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="bg-purple-500 rounded-md p-3 text-white text-xl">
                📊
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Accounts</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {receivablesSummary.totalAccounts}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Credit Accounts List */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Credit Accounts</h3>
        </div>

        {creditAccounts ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Phone
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Outstanding
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Advance
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {creditAccounts.map((account) => (
                  <tr key={account._id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {account.customerName}
                        </div>
                        {account.address && (
                          <div className="text-sm text-gray-500">
                            {account.address}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {account.phone}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`text-sm font-medium ${
                        account.outstanding > 0 ? "text-red-600" : "text-gray-900"
                      }`}>
                        ₹{account.outstanding.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`text-sm font-medium ${
                        account.advanceBalance > 0 ? "text-green-600" : "text-gray-900"
                      }`}>
                        ₹{account.advanceBalance.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => setSelectedAccount(account._id)}
                        className="text-blue-600 hover:text-blue-900"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex justify-center items-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          </div>
        )}
      </div>

      {/* Account Details Modal */}
      {selectedAccount && (
        <CreditAccountModal
          accountId={selectedAccount}
          onClose={() => setSelectedAccount(null)}
        />
      )}
    </div>
  );
}

function CreditAccountModal({ accountId, onClose }: { 
  accountId: Id<"creditAccounts">; 
  onClose: () => void; 
}) {
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentData, setPaymentData] = useState({
    amount: "",
    method: "cash",
    signature: "",
  });

  const accountDetails = useQuery(api.credit.getCreditAccount, { accountId });
  const recordPayment = useMutation(api.credit.recordCreditPayment);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      await recordPayment({
        creditAccountId: accountId,
        amount: parseFloat(paymentData.amount),
        method: paymentData.method,
        signature: paymentData.signature || undefined,
      });
      
      setShowPaymentForm(false);
      setPaymentData({ amount: "", method: "cash", signature: "" });
      toast.success("Payment recorded successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to record payment");
    }
  };

  if (!accountDetails) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
        </div>
      </div>
    );
  }

  const { account, payments, sales } = accountDetails;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {account.customerName}
              </h3>
              <p className="text-sm text-gray-600">{account.phone}</p>
              {account.address && (
                <p className="text-sm text-gray-600">{account.address}</p>
              )}
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Account Summary */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-red-50 p-4 rounded-lg">
              <p className="text-sm text-red-600 font-medium">Outstanding</p>
              <p className="text-2xl font-bold text-red-700">
                ₹{account.outstanding.toLocaleString()}
              </p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <p className="text-sm text-green-600 font-medium">Advance Balance</p>
              <p className="text-2xl font-bold text-green-700">
                ₹{account.advanceBalance.toLocaleString()}
              </p>
            </div>
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm text-blue-600 font-medium">Total Due</p>
              <p className="text-2xl font-bold text-blue-700">
                ₹{account.totalDue.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Record Payment Button */}
          {account.outstanding > 0 && (
            <div className="mb-6">
              <button
                onClick={() => setShowPaymentForm(!showPaymentForm)}
                className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors"
              >
                Record Payment
              </button>
            </div>
          )}

          {/* Payment Form */}
          {showPaymentForm && (
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <h4 className="font-medium text-gray-900 mb-4">Record New Payment</h4>
              <form onSubmit={handlePayment} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Amount *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={paymentData.amount}
                      onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Method *
                    </label>
                    <select
                      value={paymentData.method}
                      onChange={(e) => setPaymentData({ ...paymentData, method: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="bank">Bank Transfer</option>
                      <option value="cheque">Cheque</option>
                    </select>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Signature (Optional)
                  </label>
                  <textarea
                    value={paymentData.signature}
                    onChange={(e) => setPaymentData({ ...paymentData, signature: e.target.value })}
                    placeholder="Customer signature or notes"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                  />
                </div>

                <div className="flex space-x-3">
                  <button
                    type="button"
                    onClick={() => setShowPaymentForm(false)}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
                  >
                    Record Payment
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Payment History */}
          <div className="mb-6">
            <h4 className="font-medium text-gray-900 mb-4">Payment History</h4>
            {payments.length > 0 ? (
              <div className="space-y-3">
                {payments.map((payment) => (
                  <div key={payment._id} className="bg-white border rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">₹{payment.amount.toLocaleString()}</p>
                        <p className="text-sm text-gray-600">
                          {payment.method} • {new Date(payment.createdAt).toLocaleDateString()}
                        </p>
                        <p className="text-sm text-gray-600">
                          Collected by: {payment.collectorName}
                        </p>
                        {payment.signature && (
                          <p className="text-sm text-gray-600 mt-1">
                            Note: {payment.signature}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500">No payments recorded yet.</p>
            )}
          </div>

          {/* Sales History */}
          <div>
            <h4 className="font-medium text-gray-900 mb-4">Credit Sales</h4>
            {sales.length > 0 ? (
              <div className="space-y-3">
                {sales.map((sale) => (
                  <div key={sale._id} className="bg-white border rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">₹{sale.total.toLocaleString()}</p>
                        <p className="text-sm text-gray-600">
                          {sale.items.length} item(s) • {new Date(sale.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        sale.status === "complete" 
                          ? "bg-green-100 text-green-800" 
                          : "bg-yellow-100 text-yellow-800"
                      }`}>
                        {sale.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500">No credit sales found.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

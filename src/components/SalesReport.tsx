import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

interface SalesReportProps {
  user: any;
}

export function SalesReport({ user }: SalesReportProps) {
  const [paymentFilter, setPaymentFilter] = useState<"credit" | "cash" | null>(
    null
  );
  const queryArgs = {
    ...(paymentFilter !== null && { paymentType: paymentFilter }),
  };

  const sales = useQuery(api.sales.listSales, queryArgs);
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-gray-900">
          Sales Management
        </h2>
        <select
          value={paymentFilter || ""}
          onChange={(e) =>
            setPaymentFilter(
              e.target.value === ""
                ? null
                : (e.target.value as "credit" | "cash")
            )
          }
          className="border rounded-md px-2 py-1 text-sm"
        >
          <option value="">All Payments</option>
          <option value="cash">Cash</option>
          <option value="credit">Credit</option>
        </select>
      </div>

      <div className="mb-8">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Sales</h3>
        {sales ? (
          <div className="bg-white rounded-lg shadow ">
            <div className="overflow-y-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Items
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Payment
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Sold By
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Customer
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {sales.map((sale) => (
                    <>
                      <tr
                        key={sale._id}
                        className="cursor-pointer hover:bg-gray-50"
                        onClick={() =>
                          setExpanded(expanded === sale._id ? null : sale._id)
                        }
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {new Date(sale.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {sale.items.length} item(s)
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          ₹{sale.total.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${
                              sale.paymentType === "cash"
                                ? "bg-green-100 text-green-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {sale.paymentType}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {sale.createdByName}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {sale.buyer?.name || "-"}
                        </td>
                      </tr>
                      {expanded === sale._id && (
                        <tr>
                          <td colSpan={6} className="bg-gray-50 px-6 py-6">
                            <div className="bg-white border rounded-lg shadow p-4 space-y-4">
                              {/* Header */}
                              <div className="flex justify-between items-center border-b pb-2">
                                <div>
                                  <h4 className="text-lg font-semibold text-gray-900">
                                    Invoice
                                  </h4>
                                  <p className="text-sm text-gray-500">
                                    Sale ID: {sale._id.slice(0, 8)} •{" "}
                                    {new Date(sale.createdAt).toLocaleString()}
                                  </p>
                                </div>
                                <span
                                  className={`px-3 py-1 rounded-full text-xs font-medium ${
                                    sale.paymentType === "cash"
                                      ? "bg-green-100 text-green-800"
                                      : "bg-blue-100 text-blue-800"
                                  }`}
                                >
                                  {sale.paymentType}
                                </span>
                              </div>

                              {/* Items */}
                              <table className="w-full text-sm border-collapse">
                                <thead>
                                  <tr className="bg-gray-50 text-gray-600">
                                    <th className="text-left p-2 border">
                                      Item
                                    </th>
                                    <th className="text-left p-2 border">
                                      SKU
                                    </th>
                                    <th className="text-right p-2 border">
                                      Qty
                                    </th>
                                    <th className="text-right p-2 border">
                                      Unit Price
                                    </th>
                                    <th className="text-right p-2 border">
                                      Unit
                                    </th>
                                    <th className="text-right p-2 border">
                                      Total
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sale.items.map((item, i) => (
                                    <tr key={i} className="border-t">
                                      <td className="p-2">{item.itemName}</td>
                                      <td className="p-2 text-gray-500">
                                        {item.itemSku}
                                      </td>
                                      <td className="p-2 text-right">
                                        {item.qty}
                                      </td>
                                      <td className="p-2 text-right">
                                        ₹{item.unitPrice.toFixed(2)}
                                      </td>
                                      <td className="p-2 text-right">
                                        {item.unitType}
                                      </td>
                                      <td className="p-2 text-right font-medium">
                                        ₹{item.total.toFixed(2)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>

                              {/* Totals */}
                              <div className="flex justify-end">
                                <div className="w-64 space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Subtotal
                                    </span>
                                    <span className="font-medium">
                                      ₹{sale.subtotal.toFixed(2)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Tax</span>
                                    <span className="font-medium">
                                      ₹{sale.taxAmount.toFixed(2)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between text-base font-semibold border-t pt-1">
                                    <span>Total</span>
                                    <span>₹{sale.total.toFixed(2)}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Footer */}
                              <div className="flex justify-between items-center pt-2 border-t text-xs text-gray-500">
                                <span>Sold by: {sale.createdByName}</span>
                                <span>Customer: {sale.buyer?.name || "—"}</span>
                              </div>

                              {/* Download / Print */}
                              {/* <div className="flex justify-end">
                                <button
                                  onClick={() => window.print()}
                                  className="mt-2 px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                                >
                                  Download / Print
                                </button>
                              </div> */}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="flex justify-center items-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          </div>
        )}
      </div>
    </div>
  );
}

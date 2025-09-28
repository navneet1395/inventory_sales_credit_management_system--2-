import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface SalesTabProps {
  user: any;
}

export function SalesTab({ user }: SalesTabProps) {
  const [showNewSale, setShowNewSale] = useState(false);
  const [showSalesHistory, setShowSalesHistory] = useState(false);
  const sales = useQuery(api.sales.listSales, { limit: 20 });

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-gray-900">Sales Management</h2>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowSalesHistory(!showSalesHistory)}
            className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition-colors"
          >
            {showSalesHistory ? "Hide History" : "View History"}
          </button>
          <button
            onClick={() => setShowNewSale(true)}
            className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors"
          >
            New Sale
          </button>
        </div>
      </div>

      {/* Sales History */}
      {showSalesHistory && (
        <div className="mb-8">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Sales</h3>
          {sales ? (
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <div className="overflow-x-auto">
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
                      <tr key={sale._id}>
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
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            sale.paymentType === "cash" 
                              ? "bg-green-100 text-green-800" 
                              : "bg-blue-100 text-blue-800"
                          }`}>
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
      )}

      {/* New Sale Modal */}
      {showNewSale && (
        <NewSaleModal
          user={user}
          onClose={() => setShowNewSale(false)}
          onSuccess={() => {
            setShowNewSale(false);
            toast.success("Sale completed successfully");
          }}
        />
      )}
    </div>
  );
}

function NewSaleModal({ user, onClose, onSuccess }: { 
  user: any; 
  onClose: () => void; 
  onSuccess: () => void; 
}) {
  const [cart, setCart] = useState<any[]>([]);
  const [paymentType, setPaymentType] = useState<"cash" | "credit">("cash");
  const [buyer, setBuyer] = useState({ name: "", phone: "", address: "" });
  const [showCustomerForm, setShowCustomerForm] = useState(false);

  const items = useQuery(api.items.listItems);
  const createSale = useMutation(api.sales.createSale);

  const addToCart = (item: any, qty: number, unitType: "carton" | "piece") => {
    const existingIndex = cart.findIndex(
      (cartItem) => cartItem.itemId === item._id && cartItem.unitType === unitType
    );

    if (existingIndex >= 0) {
      const newCart = [...cart];
      newCart[existingIndex].qty += qty;
      setCart(newCart);
    } else {
      setCart([...cart, {
        itemId: item._id,
        itemName: item.name,
        qty,
        unitType,
        unitPrice: unitType === "carton" 
          ? item.sellPrice * (item.perCartonQty || 1)
          : item.sellPrice,
        total: (unitType === "carton" 
          ? item.sellPrice * (item.perCartonQty || 1)
          : item.sellPrice) * qty,
      }]);
    }
  };

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  const getTotalAmount = () => {
    return cart.reduce((sum, item) => sum + item.total, 0);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }

    if (paymentType === "credit" && user.worker.role !== "owner") {
      toast.error("Only owners can create credit sales");
      return;
    }

    if (paymentType === "credit" && (!buyer.name || !buyer.phone)) {
      toast.error("Customer name and phone are required for credit sales");
      return;
    }

    try {
      await createSale({
        items: cart.map(item => ({
          itemId: item.itemId,
          qty: item.qty,
          unitType: item.unitType,
        })),
        paymentType,
        buyer: paymentType === "credit" ? buyer : undefined,
      });
      onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create sale");
    }
  };

  if (!items) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden flex">
        {/* Items Grid */}
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">Select Items</h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => (
              <ItemSaleCard
                key={item._id}
                item={item}
                onAddToCart={addToCart}
              />
            ))}
          </div>
        </div>

        {/* Cart Sidebar */}
        <div className="w-96 bg-gray-50 p-6 border-l overflow-y-auto">
          <h3 className="text-lg font-semibold mb-4">Cart</h3>

          {/* Cart Items */}
          <div className="space-y-3 mb-6">
            {cart.map((item, index) => (
              <div key={index} className="bg-white p-3 rounded-md">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <p className="font-medium text-sm">{item.itemName}</p>
                    <p className="text-xs text-gray-600">
                      {item.qty} {item.unitType}(s) × ₹{item.unitPrice}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">₹{item.total}</p>
                    <button
                      onClick={() => removeFromCart(index)}
                      className="text-red-500 text-xs hover:text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Payment Type */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Type
            </label>
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setPaymentType("cash");
                  setShowCustomerForm(false);
                }}
                className={`flex-1 py-2 px-3 rounded-md text-sm font-medium ${
                  paymentType === "cash"
                    ? "bg-green-600 text-white"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                Cash
              </button>
              {user.worker.role === "owner" && (
                <button
                  onClick={() => {
                    setPaymentType("credit");
                    setShowCustomerForm(true);
                  }}
                  className={`flex-1 py-2 px-3 rounded-md text-sm font-medium ${
                    paymentType === "credit"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                  }`}
                >
                  Credit
                </button>
              )}
            </div>
          </div>

          {/* Customer Form for Credit */}
          {showCustomerForm && (
            <div className="mb-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={buyer.name}
                  onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={buyer.phone}
                  onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={buyer.address}
                  onChange={(e) => setBuyer({ ...buyer, address: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* Total */}
          <div className="border-t pt-4 mb-4">
            <div className="flex justify-between items-center">
              <span className="text-lg font-semibold">Total:</span>
              <span className="text-xl font-bold text-green-600">
                ₹{getTotalAmount().toLocaleString()}
              </span>
            </div>
          </div>

          {/* Checkout Button */}
          <button
            onClick={handleCheckout}
            disabled={cart.length === 0}
            className="w-full bg-green-600 text-white py-3 rounded-md font-semibold hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Complete Sale
          </button>
        </div>
      </div>
    </div>
  );
}

function ItemSaleCard({ item, onAddToCart }: { 
  item: any; 
  onAddToCart: (item: any, qty: number, unitType: "carton" | "piece") => void; 
}) {
  const [customQty, setCustomQty] = useState(1);
  const [showCustomInput, setShowCustomInput] = useState(false);

  const isOutOfStock = item.currentStock <= 0;

  return (
    <div className={`bg-white rounded-lg shadow p-4 ${
      isOutOfStock ? "opacity-50" : ""
    }`}>
      <div className="mb-3">
        <h4 className="font-medium text-gray-900">{item.name}</h4>
        <p className="text-sm text-gray-600">SKU: {item.sku}</p>
        <p className="text-sm text-gray-600">Stock: {item.currentStock} {item.unit}s</p>
        <p className="text-lg font-semibold text-green-600">₹{item.sellPrice}</p>
      </div>

      {!isOutOfStock && (
        <div className="space-y-2">
          {/* Quick Add Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => onAddToCart(item, 1, "piece")}
              className="bg-blue-100 text-blue-800 py-2 px-2 rounded text-xs font-medium hover:bg-blue-200 transition-colors"
              title="Add 1 piece"
            >
              ➕ 1pc
            </button>
            
            {item.perCartonQty && (
              <button
                onClick={() => onAddToCart(item, 1, "carton")}
                className="bg-purple-100 text-purple-800 py-2 px-2 rounded text-xs font-medium hover:bg-purple-200 transition-colors"
                title={`Add 1 carton (${item.perCartonQty} pieces)`}
              >
                📦 1ctn
              </button>
            )}
            
            <button
              onClick={() => setShowCustomInput(!showCustomInput)}
              className="bg-gray-100 text-gray-800 py-2 px-2 rounded text-xs font-medium hover:bg-gray-200 transition-colors"
              title="Custom quantity"
            >
              🔢 Custom
            </button>
          </div>

          {/* Custom Quantity Input */}
          {showCustomInput && (
            <div className="mt-3 p-3 bg-gray-50 rounded">
              <div className="flex items-center space-x-2 mb-2">
                <input
                  type="number"
                  min="1"
                  value={customQty}
                  onChange={(e) => setCustomQty(parseInt(e.target.value) || 1)}
                  className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                />
                <select
                  onChange={(e) => {
                    const unitType = e.target.value as "piece" | "carton";
                    onAddToCart(item, customQty, unitType);
                    setShowCustomInput(false);
                  }}
                  className="px-2 py-1 border border-gray-300 rounded text-sm"
                >
                  <option value="">Select</option>
                  <option value="piece">Piece(s)</option>
                  {item.perCartonQty && <option value="carton">Carton(s)</option>}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {isOutOfStock && (
        <div className="text-center py-2">
          <span className="text-red-600 font-medium">Out of Stock</span>
        </div>
      )}
    </div>
  );
}

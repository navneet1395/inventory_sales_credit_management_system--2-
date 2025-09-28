import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface PurchasesTabProps {
  user: any;
}

export function PurchasesTab({ user }: PurchasesTabProps) {
  const [showNewPurchase, setShowNewPurchase] = useState(false);
  const purchases = useQuery(api.purchases.listPurchases, { limit: 20 });

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-gray-900">Purchase Management</h2>
        <button
          onClick={() => setShowNewPurchase(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
        >
          New Purchase Invoice
        </button>
      </div>

      {/* Purchase History */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Recent Purchases</h3>
        </div>

        {purchases ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Invoice No
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Supplier
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Items
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Amount
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {purchases.map((purchase) => (
                  <tr key={purchase._id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {purchase.invoiceNo}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {purchase.supplier}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(purchase.date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {purchase.items.length} item(s)
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      ₹{purchase.totalAmount.toLocaleString()}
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

      {/* New Purchase Modal */}
      {showNewPurchase && (
        <NewPurchaseModal
          onClose={() => setShowNewPurchase(false)}
          onSuccess={() => {
            setShowNewPurchase(false);
            toast.success("Purchase invoice created successfully");
          }}
        />
      )}
    </div>
  );
}

function NewPurchaseModal({ onClose, onSuccess }: { 
  onClose: () => void; 
  onSuccess: () => void; 
}) {
  const [formData, setFormData] = useState({
    invoiceNo: "",
    supplier: "",
    date: new Date().toISOString().split('T')[0],
  });
  const [purchaseItems, setPurchaseItems] = useState<any[]>([]);

  const items = useQuery(api.items.listItems);
  const createPurchase = useMutation(api.purchases.createPurchaseInvoice);

  const addItem = () => {
    setPurchaseItems([...purchaseItems, {
      itemId: "",
      cartons: 0,
      perCartonQty: 1,
      looseUnits: 0,
      costPrice: 0,
    }]);
  };

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...purchaseItems];
    newItems[index] = { ...newItems[index], [field]: value };
    
    // Auto-fill per carton qty when item is selected
    if (field === "itemId" && items) {
      const selectedItem = items.find(item => item._id === value);
      if (selectedItem && selectedItem.perCartonQty) {
        newItems[index].perCartonQty = selectedItem.perCartonQty;
        newItems[index].costPrice = (selectedItem as any).costPrice || 0;
      }
    }
    
    setPurchaseItems(newItems);
  };

  const removeItem = (index: number) => {
    setPurchaseItems(purchaseItems.filter((_, i) => i !== index));
  };

  const getTotalAmount = () => {
    return purchaseItems.reduce((sum, item) => {
      const totalUnits = (item.cartons * item.perCartonQty) + item.looseUnits;
      return sum + (totalUnits * item.costPrice);
    }, 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (purchaseItems.length === 0) {
      toast.error("Please add at least one item");
      return;
    }

    try {
      await createPurchase({
        invoiceNo: formData.invoiceNo,
        supplier: formData.supplier,
        date: new Date(formData.date).getTime(),
        items: purchaseItems,
      });
      onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create purchase invoice");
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
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-gray-900">New Purchase Invoice</h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Invoice Details */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Invoice No *
              </label>
              <input
                type="text"
                required
                value={formData.invoiceNo}
                onChange={(e) => setFormData({ ...formData, invoiceNo: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier *
              </label>
              <input
                type="text"
                required
                value={formData.supplier}
                onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Items Section */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-lg font-medium text-gray-900">Items</h4>
              <button
                type="button"
                onClick={addItem}
                className="bg-green-600 text-white px-3 py-1 rounded-md hover:bg-green-700 transition-colors"
              >
                Add Item
              </button>
            </div>

            <div className="space-y-4">
              {purchaseItems.map((item, index) => (
                <div key={index} className="bg-gray-50 p-4 rounded-lg">
                  <div className="grid grid-cols-6 gap-4">
                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Item *
                      </label>
                      <select
                        required
                        value={item.itemId}
                        onChange={(e) => updateItem(index, "itemId", e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Select Item</option>
                        {items.map((availableItem) => (
                          <option key={availableItem._id} value={availableItem._id}>
                            {availableItem.name} ({availableItem.sku})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Cartons
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={item.cartons}
                        onChange={(e) => updateItem(index, "cartons", parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Per Carton
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={item.perCartonQty}
                        onChange={(e) => updateItem(index, "perCartonQty", parseInt(e.target.value) || 1)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Loose Units
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={item.looseUnits}
                        onChange={(e) => updateItem(index, "looseUnits", parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Cost Price *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={item.costPrice}
                        onChange={(e) => updateItem(index, "costPrice", parseFloat(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-3">
                    <div className="text-sm text-gray-600">
                      Total Units: {(item.cartons * item.perCartonQty) + item.looseUnits} | 
                      Amount: ₹{((item.cartons * item.perCartonQty) + item.looseUnits) * item.costPrice}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Total */}
          <div className="border-t pt-4 mb-6">
            <div className="flex justify-between items-center">
              <span className="text-lg font-semibold">Total Amount:</span>
              <span className="text-xl font-bold text-blue-600">
                ₹{getTotalAmount().toLocaleString()}
              </span>
            </div>
          </div>

          {/* Submit Buttons */}
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={purchaseItems.length === 0}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Create Purchase Invoice
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

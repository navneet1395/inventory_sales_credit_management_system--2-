import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface InventoryTabProps {
  user: any;
}

interface ItemVariant {
  id: string;
  name: string;
  mrp: number;
  costPrice: number;
  sellPrice: number;
  barcode?: string;
}

export function ImprovedInventoryTab({ user }: InventoryTabProps) {
  const [showAddItem, setShowAddItem] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const items = useQuery(api.items.listItems) || [];
  const lowStockItems = useQuery(api.items.getLowStockItems) || [];

  // Filter items
  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Get unique categories
  const categories = Array.from(new Set(items.map(item => item.category)));

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-gray-900">Inventory Management</h2>
        {user.worker.role === "owner" && (
          <button
            onClick={() => setShowAddItem(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
          >
            Add Item
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex space-x-4 mb-6">
        <input
          type="text"
          placeholder="Search items..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Categories</option>
          {categories.map(category => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>
      </div>

      {/* Low Stock Alert */}
      {lowStockItems.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-6">
          <h3 className="text-red-800 font-medium mb-2">⚠️ Low Stock Alert</h3>
          <p className="text-red-700 text-sm">
            {lowStockItems.length} items are running low on stock
          </p>
        </div>
      )}

      {/* Items Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Item Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Variants
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Stock
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Pricing
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredItems.map((item) => (
                <ItemRow
                  key={item._id}
                  item={item}
                  onEdit={() => setEditingItem(item)}
                  canEdit={user.worker.role === "owner"}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Item Modal */}
      {(showAddItem || editingItem) && (
        <ItemModal
          item={editingItem}
          onClose={() => {
            setShowAddItem(false);
            setEditingItem(null);
          }}
          onSuccess={() => {
            setShowAddItem(false);
            setEditingItem(null);
            toast.success(editingItem ? "Item updated successfully" : "Item created successfully");
          }}
        />
      )}
    </div>
  );
}

function ItemRow({ item, onEdit, canEdit }: { 
  item: any; 
  onEdit: () => void; 
  canEdit: boolean; 
}) {
  const stockStatus = item.currentStock <= item.reorderLevel ? "low" : "good";
  const hasVariants = item.variants && item.variants.length > 0;

  return (
    <tr className={stockStatus === "low" ? "bg-red-50" : ""}>
      <td className="px-6 py-4">
        <div>
          <div className="text-sm font-medium text-gray-900">{item.name}</div>
          <div className="text-sm text-gray-500">{item.sku}</div>
          <div className="text-xs text-gray-400">{item.category} • {item.unit}</div>
        </div>
      </td>
      <td className="px-6 py-4">
        {hasVariants ? (
          <div className="space-y-1">
            {item.variants.map((variant: ItemVariant) => (
              <div key={variant.id} className="text-xs bg-gray-100 px-2 py-1 rounded">
                {variant.name} - ₹{variant.sellPrice}
              </div>
            ))}
          </div>
        ) : (
          <span className="text-sm text-gray-500">No variants</span>
        )}
      </td>
      <td className="px-6 py-4">
        <div className="text-sm">
          <div className={`font-medium ${stockStatus === "low" ? "text-red-600" : "text-gray-900"}`}>
            {item.currentStock} {item.unit}
          </div>
          <div className="text-xs text-gray-500">
            Cartons: {item.cartonStock} • Loose: {item.looseStock}
          </div>
          <div className="text-xs text-gray-400">
            Reorder at: {item.reorderLevel}
          </div>
        </div>
      </td>
      <td className="px-6 py-4">
        <div className="text-sm">
          {hasVariants ? (
            <span className="text-gray-500">Multiple variants</span>
          ) : (
            <>
              <div className="text-gray-900">₹{(item as any).sellPrice || 0}</div>
              <div className="text-xs text-gray-500">Cost: ₹{(item as any).costPrice || 0}</div>
            </>
          )}
        </div>
      </td>
      <td className="px-6 py-4 text-sm font-medium">
        {canEdit && (
          <button
            onClick={onEdit}
            className="text-blue-600 hover:text-blue-900"
          >
            Edit
          </button>
        )}
      </td>
    </tr>
  );
}

function ItemModal({ item, onClose, onSuccess }: {
  item?: any;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    sku: item?.sku || "",
    name: item?.name || "",
    unit: item?.unit || "piece",
    category: item?.category || "",
    costPrice: (item as any)?.costPrice || 0,
    sellPrice: (item as any)?.sellPrice || 0,
    taxRate: item?.taxRate || 0.18,
    perCartonQty: item?.perCartonQty || 1,
    reorderLevel: item?.reorderLevel || 10,
  });

  const [variants, setVariants] = useState<ItemVariant[]>(
    item?.variants || []
  );

  const createItem = useMutation(api.items.createItem);
  const updateItem = useMutation(api.items.updateItem);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (item) {
        await updateItem({
          itemId: item._id,
          ...formData,
          variants: variants.length > 0 ? variants : undefined,
        });
      } else {
        await createItem({
          ...formData,
          variants: variants.length > 0 ? variants : undefined,
        });
      }
      onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save item");
    }
  };

  const addVariant = () => {
    const newVariant: ItemVariant = {
      id: Date.now().toString(),
      name: "",
      mrp: 0,
      costPrice: 0,
      sellPrice: 0,
    };
    setVariants([...variants, newVariant]);
  };

  const updateVariant = (index: number, field: keyof ItemVariant, value: any) => {
    const newVariants = [...variants];
    (newVariants[index] as any)[field] = value;
    setVariants(newVariants);
  };

  const removeVariant = (index: number) => {
    setVariants(variants.filter((_, i) => i !== index));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">
              {item ? "Edit Item" : "Add New Item"}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Details */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  SKU *
                </label>
                <input
                  type="text"
                  required
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Unit *
                </label>
                <select
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="piece">Piece</option>
                  <option value="kg">Kilogram</option>
                  <option value="liter">Liter</option>
                  <option value="packet">Packet</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category *
                </label>
                <input
                  type="text"
                  required
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Default Pricing (when no variants) */}
            {variants.length === 0 && (
              <div className="border rounded-lg p-4">
                <h4 className="font-medium mb-3">Default Pricing</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Cost Price *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formData.costPrice}
                      onChange={(e) => setFormData({ ...formData, costPrice: parseFloat(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Sell Price *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formData.sellPrice}
                      onChange={(e) => setFormData({ ...formData, sellPrice: parseFloat(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Variants */}
            <div className="border rounded-lg p-4">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-medium">Price Variants</h4>
                <button
                  type="button"
                  onClick={addVariant}
                  className="text-blue-600 hover:text-blue-800 text-sm"
                >
                  + Add Variant
                </button>
              </div>
              
              {variants.map((variant, index) => (
                <div key={variant.id} className="grid grid-cols-5 gap-2 mb-2 items-end">
                  <div>
                    <label className="block text-xs text-gray-600">Name</label>
                    <input
                      type="text"
                      placeholder="e.g., 5 Rs Pack"
                      value={variant.name}
                      onChange={(e) => updateVariant(index, "name", e.target.value)}
                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600">MRP</label>
                    <input
                      type="number"
                      step="0.01"
                      value={variant.mrp}
                      onChange={(e) => updateVariant(index, "mrp", parseFloat(e.target.value))}
                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600">Cost</label>
                    <input
                      type="number"
                      step="0.01"
                      value={variant.costPrice}
                      onChange={(e) => updateVariant(index, "costPrice", parseFloat(e.target.value))}
                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600">Sell</label>
                    <input
                      type="number"
                      step="0.01"
                      value={variant.sellPrice}
                      onChange={(e) => updateVariant(index, "sellPrice", parseFloat(e.target.value))}
                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeVariant(index)}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {/* Other Settings */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tax Rate (0-1) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1"
                  required
                  value={formData.taxRate}
                  onChange={(e) => setFormData({ ...formData, taxRate: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Per Carton Qty
                </label>
                <input
                  type="number"
                  value={formData.perCartonQty}
                  onChange={(e) => setFormData({ ...formData, perCartonQty: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reorder Level *
                </label>
                <input
                  type="number"
                  required
                  value={formData.reorderLevel}
                  onChange={(e) => setFormData({ ...formData, reorderLevel: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex space-x-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                {item ? "Update Item" : "Create Item"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

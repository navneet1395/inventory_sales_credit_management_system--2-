import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface SalesTabProps {
  user: any;
}

interface CartItem {
  itemId: string;
  variantId?: string;
  name: string;
  sku: string;
  qty: number;
  unitType: "carton" | "piece";
  unitPrice: number;
  total: number;
  availableStock: number;
}

export function ImprovedSalesTab({ user }: SalesTabProps) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [paymentType, setPaymentType] = useState<"cash" | "credit">("cash");
  const [buyer, setBuyer] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [showCheckout, setShowCheckout] = useState(false);

  const items = useQuery(api.items.listItems) || [];
  const createSale = useMutation(api.sales.createSale);

  // Filter items based on search and category
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           item.sku.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [items, searchTerm, selectedCategory]);

  // Get unique categories
  const categories = useMemo(() => {
    const cats = new Set(items.map(item => item.category));
    return Array.from(cats);
  }, [items]);

  const addToCart = (item: any, variantId?: string, unitType: "carton" | "piece" = "piece") => {
    const variant = variantId ? item.variants?.find((v: any) => v.id === variantId) : null;
    const cartKey = `${item._id}-${variantId || 'default'}-${unitType}`;
    
    const existingItem = cart.find(cartItem => 
      cartItem.itemId === item._id && 
      cartItem.variantId === variantId && 
      cartItem.unitType === unitType
    );

    const unitPrice = unitType === "carton" 
      ? (variant?.sellPrice || item.sellPrice) * (item.perCartonQty || 1)
      : (variant?.sellPrice || item.sellPrice);

    if (existingItem) {
      setCart(cart.map(cartItem =>
        cartItem.itemId === item._id && 
        cartItem.variantId === variantId && 
        cartItem.unitType === unitType
          ? {
              ...cartItem,
              qty: cartItem.qty + 1,
              total: (cartItem.qty + 1) * unitPrice
            }
          : cartItem
      ));
    } else {
      const newItem: CartItem = {
        itemId: item._id,
        variantId,
        name: `${item.name}${variant ? ` (${variant.name})` : ''}`,
        sku: item.sku,
        qty: 1,
        unitType,
        unitPrice,
        total: unitPrice,
        availableStock: item.currentStock,
      };
      setCart([...cart, newItem]);
    }
  };

  const updateCartItemQty = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removeFromCart(index);
      return;
    }

    setCart(cart.map((item, i) =>
      i === index
        ? { ...item, qty: newQty, total: newQty * item.unitPrice }
        : item
    ));
  };

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.total, 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }

    if (paymentType === "credit" && (!buyer.name || !buyer.phone)) {
      toast.error("Buyer name and phone are required for credit sales");
      return;
    }

    try {
      const saleItems = cart.map(item => ({
        itemId: item.itemId as any,
        qty: item.qty,
        unitType: item.unitType,
      }));

      await createSale({
        items: saleItems,
        paymentType,
        buyer: paymentType === "credit" ? buyer : undefined,
      });

      toast.success("Sale completed successfully!");
      setCart([]);
      setBuyer({ name: "", phone: "", address: "" });
      setShowCheckout(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to complete sale");
    }
  };

  return (
    <div className="flex h-full">
      {/* Items Panel */}
      <div className="flex-1 p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Items</h2>
          <div className="flex space-x-4">
            <input
              type="text"
              placeholder="Search items..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <ItemCard
              key={item._id}
              item={item}
              onAddToCart={addToCart}
            />
          ))}
        </div>
      </div>

      {/* Cart Panel */}
      <div className="w-96 bg-gray-50 border-l border-gray-200 p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Cart ({cartItemCount})</h3>
          {cart.length > 0 && (
            <button
              onClick={() => setCart([])}
              className="text-red-600 hover:text-red-800 text-sm"
            >
              Clear All
            </button>
          )}
        </div>

        <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
          {cart.map((item, index) => (
            <div key={index} className="bg-white p-3 rounded-md shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1">
                  <h4 className="font-medium text-sm">{item.name}</h4>
                  <p className="text-xs text-gray-500">{item.sku}</p>
                  <p className="text-xs text-gray-500">
                    {item.unitType} • ₹{item.unitPrice}
                  </p>
                </div>
                <button
                  onClick={() => removeFromCart(index)}
                  className="text-red-500 hover:text-red-700 text-sm"
                >
                  ✕
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => updateCartItemQty(index, item.qty - 1)}
                    className="w-6 h-6 bg-gray-200 rounded text-sm hover:bg-gray-300"
                  >
                    -
                  </button>
                  <span className="w-8 text-center text-sm">{item.qty}</span>
                  <button
                    onClick={() => updateCartItemQty(index, item.qty + 1)}
                    className="w-6 h-6 bg-gray-200 rounded text-sm hover:bg-gray-300"
                  >
                    +
                  </button>
                </div>
                <span className="font-medium text-sm">₹{item.total}</span>
              </div>
            </div>
          ))}
        </div>

        {cart.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <p>Cart is empty</p>
            <p className="text-sm">Add items to start a sale</p>
          </div>
        )}

        {cart.length > 0 && (
          <div className="border-t pt-4">
            <div className="flex justify-between items-center mb-4">
              <span className="font-semibold">Total:</span>
              <span className="font-bold text-lg">₹{cartTotal}</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Payment Type</label>
                <select
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value as "cash" | "credit")}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="cash">Cash</option>
                  {user.worker.role === "owner" && <option value="credit">Credit</option>}
                </select>
              </div>

              {paymentType === "credit" && (
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Customer Name *"
                    value={buyer.name}
                    onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="tel"
                    placeholder="Phone Number *"
                    value={buyer.phone}
                    onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    placeholder="Address (optional)"
                    value={buyer.address}
                    onChange={(e) => setBuyer({ ...buyer, address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <button
                onClick={handleCheckout}
                className="w-full bg-green-600 text-white py-3 rounded-md hover:bg-green-700 transition-colors font-medium"
              >
                Complete Sale
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ItemCard({ item, onAddToCart }: { item: any; onAddToCart: (item: any, variantId?: string, unitType?: "carton" | "piece") => void }) {
  const [selectedVariant, setSelectedVariant] = useState<string>("");
  const [unitType, setUnitType] = useState<"carton" | "piece">("piece");

  const hasVariants = item.variants && item.variants.length > 0;
  const currentVariant = hasVariants && selectedVariant 
    ? item.variants.find((v: any) => v.id === selectedVariant)
    : null;

  const displayPrice = currentVariant?.sellPrice || item.sellPrice;
  const stockStatus = item.currentStock <= item.reorderLevel ? "low" : "good";

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
      <div className="mb-3">
        <h3 className="font-medium text-gray-900">{item.name}</h3>
        <p className="text-sm text-gray-500">{item.sku}</p>
        <p className="text-xs text-gray-400">{item.category}</p>
      </div>

      {hasVariants && (
        <div className="mb-3">
          <label className="block text-xs font-medium text-gray-700 mb-1">Variant</label>
          <select
            value={selectedVariant}
            onChange={(e) => setSelectedVariant(e.target.value)}
            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">Default</option>
            {item.variants.map((variant: any) => (
              <option key={variant.id} value={variant.id}>
                {variant.name} - ₹{variant.sellPrice}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-lg font-semibold text-green-600">₹{displayPrice}</span>
          <span className={`text-xs px-2 py-1 rounded ${
            stockStatus === "low" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"
          }`}>
            Stock: {item.currentStock}
          </span>
        </div>
        
        <div className="flex space-x-2 mb-2">
          <button
            onClick={() => setUnitType("piece")}
            className={`flex-1 py-1 px-2 text-xs rounded ${
              unitType === "piece" 
                ? "bg-blue-600 text-white" 
                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
            }`}
          >
            Piece
          </button>
          {item.perCartonQty && (
            <button
              onClick={() => setUnitType("carton")}
              className={`flex-1 py-1 px-2 text-xs rounded ${
                unitType === "carton" 
                  ? "bg-blue-600 text-white" 
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
            >
              Carton ({item.perCartonQty})
            </button>
          )}
        </div>
      </div>

      <button
        onClick={() => onAddToCart(item, selectedVariant || undefined, unitType)}
        disabled={item.currentStock === 0}
        className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
      >
        {item.currentStock === 0 ? "Out of Stock" : "Add to Cart"}
      </button>
    </div>
  );
}

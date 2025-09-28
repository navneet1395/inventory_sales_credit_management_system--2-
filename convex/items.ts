import { mutation, query, internalMutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

// Create item with variants (owner only)
export const createItem = mutation({
  args: {
    sku: v.string(),
    name: v.string(),
    unit: v.string(),
    category: v.string(),
    variants: v.optional(v.array(v.object({
      id: v.string(),
      name: v.string(),
      mrp: v.number(),
      costPrice: v.number(),
      sellPrice: v.number(),
      barcode: v.optional(v.string()),
    }))),
    // Default pricing (used when no variants)
    costPrice: v.number(),
    sellPrice: v.number(),
    taxRate: v.number(),
    perCartonQty: v.optional(v.number()),
    reorderLevel: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const worker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!worker) throw new Error("Worker not found");

    // Check if worker is locked
    if (worker.locked) {
      throw new Error("Account is locked. Contact store owner.");
    }

    // Only owners can create items
    if (worker.role !== "owner") {
      throw new Error("Only owners can create items");
    }

    // Check if SKU already exists in this store
    const existingItem = await ctx.db
      .query("items")
      .withIndex("by_sku", (q) => q.eq("sku", args.sku))
      .filter((q) => q.eq(q.field("storeId"), worker.storeId))
      .first();
    
    if (existingItem) {
      throw new Error("SKU already exists in your store");
    }

    // Validate input values
    if (args.costPrice < 0 || args.sellPrice < 0) {
      throw new Error("Prices cannot be negative");
    }

    if (args.taxRate < 0 || args.taxRate > 1) {
      throw new Error("Tax rate must be between 0 and 1");
    }

    if (args.reorderLevel < 0) {
      throw new Error("Reorder level cannot be negative");
    }

    // Validate variants if provided
    if (args.variants) {
      for (const variant of args.variants) {
        if (variant.costPrice < 0 || variant.sellPrice < 0 || variant.mrp < 0) {
          throw new Error("Variant prices cannot be negative");
        }
      }
    }

    const itemId = await ctx.db.insert("items", {
      ...args,
      variants: args.variants || [],
      currentStock: 0,
      cartonStock: 0,
      looseStock: 0,
      storeId: worker.storeId,
      createdBy: userId,
      createdAt: Date.now(),
    });

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "item_created",
      entityType: "item",
      entityId: itemId,
      actorId: userId,
      details: { after: args },
      storeId: worker.storeId,
      timestamp: Date.now(),
    });

    return itemId;
  },
});

// Update item (owner only)
export const updateItem = mutation({
  args: {
    itemId: v.id("items"),
    name: v.optional(v.string()),
    unit: v.optional(v.string()),
    category: v.optional(v.string()),
    variants: v.optional(v.array(v.object({
      id: v.string(),
      name: v.string(),
      mrp: v.number(),
      costPrice: v.number(),
      sellPrice: v.number(),
      barcode: v.optional(v.string()),
    }))),
    costPrice: v.optional(v.number()),
    sellPrice: v.optional(v.number()),
    taxRate: v.optional(v.number()),
    perCartonQty: v.optional(v.number()),
    reorderLevel: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const worker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!worker) throw new Error("Worker not found");

    // Check if worker is locked
    if (worker.locked) {
      throw new Error("Account is locked. Contact store owner.");
    }

    // Only owners can update items
    if (worker.role !== "owner") {
      throw new Error("Only owners can update items");
    }

    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Item not found");

    // Check if item belongs to same store
    if (item.storeId !== worker.storeId) {
      throw new Error("Item does not belong to your store");
    }

    // Validate input values
    if (args.costPrice !== undefined && args.costPrice < 0) {
      throw new Error("Cost price cannot be negative");
    }

    if (args.sellPrice !== undefined && args.sellPrice < 0) {
      throw new Error("Sell price cannot be negative");
    }

    if (args.taxRate !== undefined && (args.taxRate < 0 || args.taxRate > 1)) {
      throw new Error("Tax rate must be between 0 and 1");
    }

    if (args.reorderLevel !== undefined && args.reorderLevel < 0) {
      throw new Error("Reorder level cannot be negative");
    }

    // Validate variants if provided
    if (args.variants) {
      for (const variant of args.variants) {
        if (variant.costPrice < 0 || variant.sellPrice < 0 || variant.mrp < 0) {
          throw new Error("Variant prices cannot be negative");
        }
      }
    }

    const { itemId, ...updateData } = args;
    const filteredUpdateData = Object.fromEntries(
      Object.entries(updateData).filter(([_, value]) => value !== undefined)
    );

    await ctx.db.patch(args.itemId, filteredUpdateData);

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "item_updated",
      entityType: "item",
      entityId: args.itemId,
      actorId: userId,
      details: {
        before: item,
        after: { ...item, ...filteredUpdateData },
      },
      storeId: worker.storeId,
      timestamp: Date.now(),
    });

    return null;
  },
});

// List items
export const listItems = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const worker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!worker) throw new Error("Worker not found");

    // Check if worker is locked
    if (worker.locked) {
      throw new Error("Account is locked. Contact store owner.");
    }

    return await ctx.db
      .query("items")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .collect();
  },
});

// Get items by category
export const getItemsByCategory = query({
  args: {
    category: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const worker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!worker) throw new Error("Worker not found");

    if (worker.locked) {
      throw new Error("Account is locked. Contact store owner.");
    }

    return await ctx.db
      .query("items")
      .withIndex("by_category", (q) => q.eq("category", args.category))
      .filter((q) => q.eq(q.field("storeId"), worker.storeId))
      .collect();
  },
});

// Update item stock (internal use by purchases/sales)
export const updateItemStock = internalMutation({
  args: {
    itemId: v.id("items"),
    cartonChange: v.number(),
    looseChange: v.number(),
  },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Item not found");

    const newCartonStock = Math.max(0, item.cartonStock + args.cartonChange);
    const newLooseStock = Math.max(0, item.looseStock + args.looseChange);
    const newCurrentStock = (newCartonStock * (item.perCartonQty || 1)) + newLooseStock;

    await ctx.db.patch(args.itemId, {
      cartonStock: newCartonStock,
      looseStock: newLooseStock,
      currentStock: newCurrentStock,
    });

    return null;
  },
});

// Get low stock items
export const getLowStockItems = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const worker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!worker) throw new Error("Worker not found");

    // Check if worker is locked
    if (worker.locked) {
      throw new Error("Account is locked. Contact store owner.");
    }

    const items = await ctx.db
      .query("items")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .collect();

    return items.filter(item => item.currentStock <= item.reorderLevel);
  },
});

// Delete item (owner only)
export const deleteItem = mutation({
  args: {
    itemId: v.id("items"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const worker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!worker) throw new Error("Worker not found");

    // Check if worker is locked
    if (worker.locked) {
      throw new Error("Account is locked. Contact store owner.");
    }

    // Only owners can delete items
    if (worker.role !== "owner") {
      throw new Error("Only owners can delete items");
    }

    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Item not found");

    // Check if item belongs to same store
    if (item.storeId !== worker.storeId) {
      throw new Error("Item does not belong to your store");
    }

    // Check if item has been used in any sales
    const allSales = await ctx.db
      .query("sales")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .collect();

    const salesWithItem = allSales.find(sale => 
      sale.items.some(saleItem => saleItem.itemId === args.itemId)
    );

    if (salesWithItem) {
      throw new Error("Cannot delete item that has been used in sales");
    }

    await ctx.db.delete(args.itemId);

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "item_deleted",
      entityType: "item",
      entityId: args.itemId,
      actorId: userId,
      details: { before: item },
      storeId: worker.storeId,
      timestamp: Date.now(),
    });

    return null;
  },
});

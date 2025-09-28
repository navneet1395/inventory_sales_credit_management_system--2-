import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

// Create purchase invoice
export const createPurchaseInvoice = mutation({
  args: {
    invoiceNo: v.string(),
    supplier: v.string(),
    date: v.number(),
    items: v.array(v.object({
      itemId: v.id("items"),
      variantId: v.optional(v.string()),
      cartons: v.number(),
      perCartonQty: v.number(),
      looseUnits: v.number(),
      costPrice: v.number(),
    })),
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

    if (worker.role !== "owner") {
      throw new Error("Only owners can create purchase invoices");
    }

    // Calculate total amount
    let totalAmount = 0;
    for (const item of args.items) {
      const totalUnits = (item.cartons * item.perCartonQty) + item.looseUnits;
      totalAmount += totalUnits * item.costPrice;
    }

    // Create purchase record
    const purchaseId = await ctx.db.insert("purchases", {
      ...args,
      totalAmount,
      storeId: worker.storeId,
      createdBy: userId,
      createdAt: Date.now(),
    });

    // Update stock for each item
    for (const purchaseItem of args.items) {
      await ctx.runMutation(internal.items.updateItemStock, {
        itemId: purchaseItem.itemId,
        cartonChange: purchaseItem.cartons,
        looseChange: purchaseItem.looseUnits,
      });

      // Update cost price for the variant or default
      const item = await ctx.db.get(purchaseItem.itemId);
      if (item) {
        if (purchaseItem.variantId && item.variants) {
          // Update variant cost price
          const updatedVariants = item.variants.map(v => 
            v.id === purchaseItem.variantId ? { ...v, costPrice: purchaseItem.costPrice } : v
          );
          await ctx.db.patch(purchaseItem.itemId, { variants: updatedVariants });
        } else {
          // Update default cost price
          await ctx.db.patch(purchaseItem.itemId, { costPrice: purchaseItem.costPrice } as any);
        }
      }
    }

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "purchase_invoice_created",
      entityType: "purchase",
      entityId: purchaseId,
      actorId: userId,
      details: {
        after: {
          invoiceNo: args.invoiceNo,
          supplier: args.supplier,
          totalAmount,
          itemCount: args.items.length,
        },
      },
      storeId: worker.storeId,
      timestamp: Date.now(),
    });

    return purchaseId;
  },
});

// List purchases
export const listPurchases = query({
  args: {
    limit: v.optional(v.number()),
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

    const purchases = await ctx.db
      .query("purchases")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .order("desc")
      .take(args.limit || 50);

    // Enrich with item details
    const enrichedPurchases = [];
    for (const purchase of purchases) {
      const enrichedItems = [];
      for (const item of purchase.items) {
        const itemDetails = await ctx.db.get(item.itemId);
        enrichedItems.push({
          ...item,
          itemName: itemDetails?.name || "Unknown",
          itemSku: itemDetails?.sku || "Unknown",
        });
      }
      enrichedPurchases.push({
        ...purchase,
        items: enrichedItems,
      });
    }

    return enrichedPurchases;
  },
});

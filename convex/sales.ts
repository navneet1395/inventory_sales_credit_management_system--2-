import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

// Create sale
export const createSale = mutation({
  args: {
    items: v.array(
      v.object({
        itemId: v.id("items"),
        variantId: v.optional(v.string()),
        qty: v.number(),
        unitType: v.union(v.literal("carton"), v.literal("piece")),
      })
    ),
    paymentType: v.union(v.literal("cash"), v.literal("credit")),
    buyer: v.optional(
      v.object({
        name: v.string(),
        phone: v.string(),
        address: v.optional(v.string()),
      })
    ),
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

    // Only owners can create credit sales
    if (args.paymentType === "credit" && worker.role !== "owner") {
      throw new Error("Only owners can create credit sales");
    }

    // Credit sales require buyer information
    if (args.paymentType === "credit" && !args.buyer) {
      throw new Error("Buyer information is required for credit sales");
    }

    // Calculate totals and check stock
    const saleItems = [];
    let subtotal = 0;
    let taxAmount = 0;

    for (const saleItem of args.items) {
      const item = await ctx.db.get(saleItem.itemId);
      if (!item) throw new Error(`Item not found: ${saleItem.itemId}`);

      // Check if item belongs to same store
      if (item.storeId !== worker.storeId) {
        throw new Error(`Item ${item.name} does not belong to your store`);
      }

      // Get variant if specified
      const variant = saleItem.variantId
        ? item.variants?.find((v) => v.id === saleItem.variantId)
        : null;

      // Check stock availability
      const requiredUnits =
        saleItem.unitType === "carton"
          ? saleItem.qty * (item.perCartonQty || 1)
          : saleItem.qty;

      if (item.currentStock < requiredUnits) {
        throw new Error(
          `Insufficient stock for ${item.name}. Available: ${item.currentStock}, Required: ${requiredUnits}`
        );
      }

      const unitPrice =
        saleItem.unitType === "carton"
          ? (variant?.sellPrice || (item as any).sellPrice || 0) *
            (item.perCartonQty || 1)
          : variant?.sellPrice || (item as any).sellPrice || 0;

      const itemTotal = unitPrice * saleItem.qty;
      const itemTax = itemTotal * item.taxRate;

      saleItems.push({
        itemId: saleItem.itemId,
        variantId: saleItem.variantId,
        qty: saleItem.qty,
        unitType: saleItem.unitType,
        unitPrice,
        total: itemTotal,
      });

      subtotal += itemTotal;
      taxAmount += itemTax;
    }

    const total = subtotal + taxAmount;

    // Handle credit account if credit sale
    let creditAccountId;
    if (args.paymentType === "credit" && args.buyer) {
      // Find or create credit account
      let creditAccount = await ctx.db
        .query("creditAccounts")
        .withIndex("by_phone", (q) => q.eq("phone", args.buyer!.phone))
        .filter((q) => q.eq(q.field("storeId"), worker.storeId))
        .first();

      if (!creditAccount) {
        creditAccountId = await ctx.db.insert("creditAccounts", {
          customerName: args.buyer.name,
          phone: args.buyer.phone,
          address: args.buyer.address,
          totalDue: total,
          outstanding: total,
          advanceBalance: 0,
          storeId: worker.storeId,
          createdAt: Date.now(),
        });
      } else {
        creditAccountId = creditAccount._id;
        await ctx.db.patch(creditAccountId, {
          totalDue: creditAccount.totalDue + total,
          outstanding: creditAccount.outstanding + total,
        });
      }
    }

    // Create sale record
    const saleId = await ctx.db.insert("sales", {
      items: saleItems,
      subtotal,
      taxAmount,
      total,
      paymentType: args.paymentType,
      status: "complete",
      buyer: args.buyer,
      creditAccountId,
      storeId: worker.storeId,
      createdBy: userId,
      createdAt: Date.now(),
    });

    // Update stock for each item
    for (const saleItem of args.items) {
      const item = await ctx.db.get(saleItem.itemId);
      if (!item) continue;

      if (saleItem.unitType === "carton") {
        await ctx.runMutation(internal.items.updateItemStock, {
          itemId: saleItem.itemId,
          cartonChange: -saleItem.qty,
          looseChange: 0,
        });
      } else {
        // For piece sales, deduct from loose stock first, then cartons
        let remainingQty = saleItem.qty;
        let cartonChange = 0;
        let looseChange = 0;

        if (item.looseStock >= remainingQty) {
          looseChange = -remainingQty;
        } else {
          looseChange = -item.looseStock;
          remainingQty -= item.looseStock;

          const cartonsNeeded = Math.ceil(
            remainingQty / (item.perCartonQty || 1)
          );
          cartonChange = -cartonsNeeded;
          looseChange +=
            cartonsNeeded * (item.perCartonQty || 1) - remainingQty;
        }

        await ctx.runMutation(internal.items.updateItemStock, {
          itemId: saleItem.itemId,
          cartonChange,
          looseChange,
        });
      }
    }

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "sale_created",
      entityType: "sale",
      entityId: saleId,
      actorId: userId,
      details: {
        after: {
          total,
          paymentType: args.paymentType,
          itemCount: args.items.length,
          buyer: args.buyer?.name,
        },
      },
      storeId: worker.storeId,
      timestamp: Date.now(),
    });

    return saleId;
  },
});

// List sales
export const listSales = query({
  args: {
    limit: v.optional(v.number()),
    paymentType: v.optional(v.union(v.literal("cash"), v.literal("credit"))),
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
    let query =
      worker.role === "owner"
        ? ctx.db
            .query("sales")
            .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
        : ctx.db
            .query("sales")
            .withIndex("by_created_by", (q) => q.eq("createdBy", userId));

    if (args.paymentType) {
      query = ctx.db
        .query("sales")
        .withIndex("by_payment_type", (q) =>
          q.eq("paymentType", args.paymentType!)
        )
        .filter((q) => q.eq(q.field("storeId"), worker.storeId));
    }

    const sales = await query.order("desc").take(args.limit || 50);

    // Enrich with item details and worker info
    const enrichedSales = [];
    for (const sale of sales) {
      const enrichedItems = [];
      for (const item of sale.items) {
        const itemDetails = await ctx.db.get(item.itemId);
        enrichedItems.push({
          ...item,
          itemName: itemDetails?.name || "Unknown",
          itemSku: itemDetails?.sku || "Unknown",
        });
      }

      const createdByWorker = await ctx.db
        .query("workers")
        .withIndex("by_user", (q) => q.eq("userId", sale.createdBy))
        .first();

      enrichedSales.push({
        ...sale,
        items: enrichedItems,
        createdByName: createdByWorker?.name || "Unknown",
      });
    }

    return enrichedSales;
  },
});

// Get daily sales summary
export const getDailySalesSummary = query({
  args: {
    date: v.number(), // timestamp for the day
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

    const startOfDay = new Date(args.date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(args.date);
    endOfDay.setHours(23, 59, 59, 999);

    const sales = await ctx.db
      .query("sales")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .filter((q) =>
        q.and(
          q.gte(q.field("createdAt"), startOfDay.getTime()),
          q.lte(q.field("createdAt"), endOfDay.getTime())
        )
      )
      .collect();

    let cashSales = 0;
    let creditSales = 0;
    let totalSales = 0;

    for (const sale of sales) {
      totalSales += sale.total;
      if (sale.paymentType === "cash") {
        cashSales += sale.total;
      } else {
        creditSales += sale.total;
      }
    }

    return {
      date: args.date,
      totalSales,
      cashSales,
      creditSales,
      salesCount: sales.length,
    };
  },
});

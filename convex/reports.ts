import { query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

// Get dashboard KPIs
export const getDashboardKPIs = query({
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

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStart = today.getTime();
    const todayEnd = todayStart + 24 * 60 * 60 * 1000;

    // Today's sales
    const todaySales = await ctx.db
      .query("sales")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .filter((q) => 
        q.and(
          q.gte(q.field("createdAt"), todayStart),
          q.lt(q.field("createdAt"), todayEnd)
        )
      )
      .collect();

    let todayCashSales = 0;
    let todayCreditSales = 0;

    for (const sale of todaySales) {
      if (sale.paymentType === "cash") {
        todayCashSales += sale.total;
      } else {
        todayCreditSales += sale.total;
      }
    }

    // Outstanding receivables
    const creditAccounts = await ctx.db
      .query("creditAccounts")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .collect();

    let totalOutstanding = 0;
    for (const account of creditAccounts) {
      totalOutstanding += account.outstanding;
    }

    // Low stock items
    const items = await ctx.db
      .query("items")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .collect();

    const lowStockCount = items.filter(item => item.currentStock <= item.reorderLevel).length;

    // Total inventory value
    let inventoryValue = 0;
    for (const item of items) {
      inventoryValue += item.currentStock * ((item as any).costPrice || 0);
    }

    return {
      todayCashSales,
      todayCreditSales,
      totalOutstanding,
      lowStockCount,
      inventoryValue,
      totalItems: items.length,
    };
  },
});

// Get sales report
export const getSalesReport = query({
  args: {
    startDate: v.number(),
    endDate: v.number(),
    groupBy: v.optional(v.union(v.literal("day"), v.literal("week"), v.literal("month"))),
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
      throw new Error("Only owners can view detailed reports");
    }

    const sales = await ctx.db
      .query("sales")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .filter((q) => 
        q.and(
          q.gte(q.field("createdAt"), args.startDate),
          q.lte(q.field("createdAt"), args.endDate)
        )
      )
      .collect();

    // Group sales by date/period
    const groupedSales = new Map();
    
    for (const sale of sales) {
      let groupKey;
      const saleDate = new Date(sale.createdAt);
      
      if (args.groupBy === "day") {
        groupKey = saleDate.toISOString().split('T')[0];
      } else if (args.groupBy === "week") {
        const weekStart = new Date(saleDate);
        weekStart.setDate(saleDate.getDate() - saleDate.getDay());
        groupKey = weekStart.toISOString().split('T')[0];
      } else if (args.groupBy === "month") {
        groupKey = `${saleDate.getFullYear()}-${String(saleDate.getMonth() + 1).padStart(2, '0')}`;
      } else {
        groupKey = "total";
      }

      if (!groupedSales.has(groupKey)) {
        groupedSales.set(groupKey, {
          period: groupKey,
          cashSales: 0,
          creditSales: 0,
          totalSales: 0,
          salesCount: 0,
        });
      }

      const group = groupedSales.get(groupKey);
      group.totalSales += sale.total;
      group.salesCount += 1;
      
      if (sale.paymentType === "cash") {
        group.cashSales += sale.total;
      } else {
        group.creditSales += sale.total;
      }
    }

    return Array.from(groupedSales.values()).sort((a, b) => a.period.localeCompare(b.period));
  },
});

// Get top selling items
export const getTopSellingItems = query({
  args: {
    startDate: v.number(),
    endDate: v.number(),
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

    const sales = await ctx.db
      .query("sales")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .filter((q) => 
        q.and(
          q.gte(q.field("createdAt"), args.startDate),
          q.lte(q.field("createdAt"), args.endDate)
        )
      )
      .collect();

    // Aggregate by item
    const itemSales = new Map();
    
    for (const sale of sales) {
      for (const item of sale.items) {
        if (!itemSales.has(item.itemId)) {
          itemSales.set(item.itemId, {
            itemId: item.itemId,
            totalQty: 0,
            totalRevenue: 0,
            salesCount: 0,
          });
        }
        
        const itemData = itemSales.get(item.itemId);
        itemData.totalQty += item.qty;
        itemData.totalRevenue += item.total;
        itemData.salesCount += 1;
      }
    }

    // Enrich with item details and sort
    const enrichedItems = [];
    for (const [itemId, data] of itemSales) {
      const item = await ctx.db.get(itemId);
      if (item && "name" in item && "sku" in item) {
        enrichedItems.push({
          ...data,
          itemName: item.name,
          itemSku: item.sku,
          avgPrice: data.totalRevenue / data.totalQty,
        });
      }
    }

    return enrichedItems
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, args.limit || 10);
  },
});

// Get worker activity report
export const getWorkerActivityReport = query({
  args: {
    startDate: v.number(),
    endDate: v.number(),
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
      throw new Error("Only owners can view worker activity reports");
    }

    const sales = await ctx.db
      .query("sales")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .filter((q) => 
        q.and(
          q.gte(q.field("createdAt"), args.startDate),
          q.lte(q.field("createdAt"), args.endDate)
        )
      )
      .collect();

    const payments = await ctx.db
      .query("creditPayments")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .filter((q) => 
        q.and(
          q.gte(q.field("createdAt"), args.startDate),
          q.lte(q.field("createdAt"), args.endDate)
        )
      )
      .collect();

    // Aggregate by worker
    const workerActivity = new Map();
    
    // Process sales
    for (const sale of sales) {
      if (!workerActivity.has(sale.createdBy)) {
        workerActivity.set(sale.createdBy, {
          workerId: sale.createdBy,
          salesCount: 0,
          salesRevenue: 0,
          paymentsCount: 0,
          paymentsCollected: 0,
        });
      }
      
      const activity = workerActivity.get(sale.createdBy);
      activity.salesCount += 1;
      activity.salesRevenue += sale.total;
    }

    // Process payments
    for (const payment of payments) {
      if (!workerActivity.has(payment.collectorId)) {
        workerActivity.set(payment.collectorId, {
          workerId: payment.collectorId,
          salesCount: 0,
          salesRevenue: 0,
          paymentsCount: 0,
          paymentsCollected: 0,
        });
      }
      
      const activity = workerActivity.get(payment.collectorId);
      activity.paymentsCount += 1;
      activity.paymentsCollected += payment.amount;
    }

    // Enrich with worker details
    const enrichedActivity = [];
    for (const [workerId, data] of workerActivity) {
      const workerInfo = await ctx.db
        .query("workers")
        .withIndex("by_user", (q) => q.eq("userId", workerId))
        .first();
      
      if (workerInfo) {
        enrichedActivity.push({
          ...data,
          workerName: workerInfo.name,
          workerRole: workerInfo.role,
        });
      }
    }

    return enrichedActivity.sort((a, b) => b.salesRevenue - a.salesRevenue);
  },
});

import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

// List credit accounts
export const listCreditAccounts = query({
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
      .query("creditAccounts")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .filter((q) => q.gt(q.field("outstanding"), 0))
      .collect();
  },
});

// Get credit account details
export const getCreditAccount = query({
  args: {
    accountId: v.id("creditAccounts"),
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

    const account = await ctx.db.get(args.accountId);
    if (!account) throw new Error("Credit account not found");

    // Check if account belongs to same store
    if (account.storeId !== worker.storeId) {
      throw new Error("Credit account does not belong to your store");
    }

    // Get payment history
    const payments = await ctx.db
      .query("creditPayments")
      .withIndex("by_account", (q) => q.eq("creditAccountId", args.accountId))
      .order("desc")
      .collect();

    // Enrich payments with collector info
    const enrichedPayments = [];
    for (const payment of payments) {
      const collector = await ctx.db
        .query("workers")
        .withIndex("by_user", (q) => q.eq("userId", payment.collectorId))
        .first();
      
      enrichedPayments.push({
        ...payment,
        collectorName: collector?.name || "Unknown",
      });
    }

    // Get related sales
    const sales = await ctx.db
      .query("sales")
      .withIndex("by_store", (q) => q.eq("storeId", account.storeId))
      .filter((q) => q.eq(q.field("creditAccountId"), args.accountId))
      .collect();

    return {
      account,
      payments: enrichedPayments,
      sales,
    };
  },
});

// Record credit payment
export const recordCreditPayment = mutation({
  args: {
    creditAccountId: v.id("creditAccounts"),
    amount: v.number(),
    method: v.string(),
    signature: v.optional(v.string()),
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

    const account = await ctx.db.get(args.creditAccountId);
    if (!account) throw new Error("Credit account not found");

    // Check if account belongs to same store
    if (account.storeId !== worker.storeId) {
      throw new Error("Credit account does not belong to your store");
    }

    if (args.amount <= 0) {
      throw new Error("Payment amount must be positive");
    }

    // Calculate new balances
    let newOutstanding = account.outstanding - args.amount;
    let newAdvanceBalance = account.advanceBalance;

    if (newOutstanding < 0) {
      newAdvanceBalance += Math.abs(newOutstanding);
      newOutstanding = 0;
    }

    // Record payment
    const paymentId = await ctx.db.insert("creditPayments", {
      creditAccountId: args.creditAccountId,
      amount: args.amount,
      method: args.method,
      signature: args.signature,
      collectorId: userId,
      storeId: worker.storeId,
      createdAt: Date.now(),
    });

    // Update account balances
    await ctx.db.patch(args.creditAccountId, {
      outstanding: newOutstanding,
      advanceBalance: newAdvanceBalance,
    });

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "credit_payment_recorded",
      entityType: "creditPayment",
      entityId: paymentId,
      actorId: userId,
      details: {
        after: {
          amount: args.amount,
          method: args.method,
          customerName: account.customerName,
          newOutstanding,
          newAdvanceBalance,
        },
      },
      storeId: worker.storeId,
      timestamp: Date.now(),
    });

    return paymentId;
  },
});

// Get outstanding receivables summary
export const getReceivablesSummary = query({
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

    const accounts = await ctx.db
      .query("creditAccounts")
      .withIndex("by_store", (q) => q.eq("storeId", worker.storeId))
      .collect();

    let totalOutstanding = 0;
    let totalAdvance = 0;
    let activeAccounts = 0;

    for (const account of accounts) {
      totalOutstanding += account.outstanding;
      totalAdvance += account.advanceBalance;
      if (account.outstanding > 0) {
        activeAccounts++;
      }
    }

    return {
      totalOutstanding,
      totalAdvance,
      activeAccounts,
      totalAccounts: accounts.length,
    };
  },
});

import { mutation, query, action, internalQuery, internalMutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { signIn } from "./auth";

// Owner signup - creates store and owner account (for authenticated users only)
export const ownerSignUp = mutation({
  args: {
    storeName: v.string(),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if user already has a store
    const existingWorker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (existingWorker) {
      throw new Error("User already has a store account");
    }

    // Get user details from auth
    const user = await ctx.db.get(userId);
    if (!user) throw new Error("User not found");

    // Create store
    const storeId = await ctx.db.insert("stores", {
      name: args.storeName,
      address: args.address,
      phone: args.phone,
      taxRate: 0.18, // Default 18% GST
      currency: "INR",
      ownerId: userId,
    });

    // Create worker record for owner
    await ctx.db.insert("workers", {
      userId,
      name: user.name || "Store Owner",
      email: user.email || "",
      phone: args.phone || "",
      role: "owner",
      locked: false,
      storeId,
      createdBy: userId,
      createdAt: Date.now(),
    });

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "owner_signup",
      entityType: "store",
      entityId: storeId,
      actorId: userId,
      details: {
        after: { storeName: args.storeName, ownerName: user.name || "Store Owner" },
      },
      storeId,
      timestamp: Date.now(),
    });

    return { storeId };
  },
});

// Create worker account (owner only) - creates auth user and worker record
export const createWorkerAccount = action({
  args: {
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    password: v.string(),
  },
  handler: async (ctx, args): Promise<any> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if user is owner
    const worker: any = await ctx.runQuery(internal.users.getWorkerByUserId, { userId });
    
    if (!worker || worker.role !== "owner") {
      throw new Error("Only owners can create worker accounts");
    }

    // Check if email already exists
    const existingUser: any = await ctx.runQuery(internal.users.getUserByEmail, { email: args.email });
    if (existingUser) {
      throw new Error("Email already exists");
    }

    // Create worker record with temporary user ID
    const workerId: any = await ctx.runMutation(internal.users.createWorkerRecord, {
      name: args.name,
      email: args.email,
      phone: args.phone,
      password: args.password,
      storeId: worker.storeId,
      createdBy: userId,
    });

    return workerId;
  },
});

// Internal function to get worker by user ID
export const getWorkerByUserId = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
  },
});

// Internal function to get user by email
export const getUserByEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", args.email))
      .first();
  },
});

// Internal function to create worker record with credentials
export const createWorkerRecord = internalMutation({
  args: {
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    password: v.string(),
    storeId: v.id("stores"),
    createdBy: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Create worker record with credentials for manual sign-in
    const workerId = await ctx.db.insert("workers", {
      userId: undefined, // Will be set when they first sign in
      name: args.name,
      email: args.email,
      phone: args.phone,
      password: args.password, // Store temporarily for manual verification
      role: "worker",
      locked: false,
      storeId: args.storeId,
      createdBy: args.createdBy,
      createdAt: Date.now(),
    });

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "worker_created",
      entityType: "worker",
      entityId: workerId,
      actorId: args.createdBy,
      details: {
        after: { name: args.name, email: args.email, phone: args.phone },
      },
      storeId: args.storeId,
      timestamp: Date.now(),
    });

    return workerId;
  },
});

// Link worker account to authenticated user (called during sign-in)
export const linkWorkerAccount = mutation({
  args: {
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Find worker by email and password
    const worker = await ctx.db
      .query("workers")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .filter((q) => q.eq(q.field("password"), args.password))
      .first();

    if (!worker) {
      throw new Error("Invalid worker credentials");
    }

    if (worker.userId) {
      throw new Error("Worker account already linked");
    }

    // Link the worker to the authenticated user
    await ctx.db.patch(worker._id, {
      userId,
      password: undefined, // Remove password after linking
    });

    return worker;
  },
});

// Lock/unlock worker (owner only)
export const toggleWorkerLock = mutation({
  args: {
    workerId: v.id("workers"),
    locked: v.boolean(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if user is owner
    const currentWorker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!currentWorker || currentWorker.role !== "owner") {
      throw new Error("Only owners can lock/unlock workers");
    }

    const worker = await ctx.db.get(args.workerId);
    if (!worker) throw new Error("Worker not found");

    // Can't lock/unlock workers from different stores
    if (worker.storeId !== currentWorker.storeId) {
      throw new Error("Cannot modify workers from other stores");
    }

    // Can't lock/unlock owners
    if (worker.role === "owner") {
      throw new Error("Cannot lock/unlock store owners");
    }

    await ctx.db.patch(args.workerId, { locked: args.locked });

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: args.locked ? "worker_locked" : "worker_unlocked",
      entityType: "worker",
      entityId: args.workerId,
      actorId: userId,
      details: {
        before: { locked: !args.locked },
        after: { locked: args.locked },
      },
      storeId: currentWorker.storeId,
      timestamp: Date.now(),
    });

    return null;
  },
});

// Get current user with worker info
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const user = await ctx.db.get(userId);
    if (!user) return null;

    const worker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!worker) return null;

    // Check if worker is locked
    if (worker.locked && worker.role === "worker") {
      throw new Error("Account is locked. Contact store owner.");
    }

    const store = await ctx.db.get(worker.storeId);

    return {
      ...user,
      worker,
      store,
    };
  },
});

// List workers (owner only)
export const listWorkers = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentWorker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!currentWorker || currentWorker.role !== "owner") {
      throw new Error("Only owners can view workers");
    }

    return await ctx.db
      .query("workers")
      .withIndex("by_store", (q) => q.eq("storeId", currentWorker.storeId))
      .collect();
  },
});

// Update worker profile
export const updateWorkerProfile = mutation({
  args: {
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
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

    const updateData: any = {};
    if (args.name !== undefined) updateData.name = args.name;
    if (args.phone !== undefined) updateData.phone = args.phone;

    if (Object.keys(updateData).length > 0) {
      await ctx.db.patch(worker._id, updateData);
    }

    return null;
  },
});

// Delete worker account (owner only)
export const deleteWorkerAccount = mutation({
  args: {
    workerId: v.id("workers"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if user is owner
    const currentWorker = await ctx.db
      .query("workers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    
    if (!currentWorker || currentWorker.role !== "owner") {
      throw new Error("Only owners can delete worker accounts");
    }

    const worker = await ctx.db.get(args.workerId);
    if (!worker) throw new Error("Worker not found");

    // Can't delete workers from different stores
    if (worker.storeId !== currentWorker.storeId) {
      throw new Error("Cannot delete workers from other stores");
    }

    // Can't delete owners
    if (worker.role === "owner") {
      throw new Error("Cannot delete store owners");
    }

    // Delete worker record
    await ctx.db.delete(args.workerId);

    // Audit log
    await ctx.db.insert("auditLogs", {
      action: "worker_deleted",
      entityType: "worker",
      entityId: args.workerId,
      actorId: userId,
      details: {
        before: { name: worker.name, email: worker.email, phone: worker.phone },
      },
      storeId: currentWorker.storeId,
      timestamp: Date.now(),
    });

    return null;
  },
});

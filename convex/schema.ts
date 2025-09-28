import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  stores: defineTable({
    name: v.string(),
    address: v.optional(v.string()),
    phone: v.optional(v.string()),
    taxRate: v.number(),
    currency: v.string(),
    ownerId: v.id("users"),
  }).index("by_owner", ["ownerId"]),

  workers: defineTable({
    userId: v.optional(v.id("users")), // null for unlinked workers
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    password: v.optional(v.string()), // temporary for unlinked workers
    role: v.union(v.literal("owner"), v.literal("worker")),
    locked: v.boolean(),
    storeId: v.id("stores"),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_store", ["storeId"])
    .index("by_email", ["email"]),

  items: defineTable({
    sku: v.string(),
    name: v.string(),
    unit: v.string(),
    category: v.string(),
    variants: v.optional(v.array(v.object({
      id: v.string(),
      name: v.string(), // e.g., "5 Rs Pack", "10 Rs Pack"
      mrp: v.number(),
      costPrice: v.number(),
      sellPrice: v.number(),
      barcode: v.optional(v.string()),
    }))),
    // Default pricing (used when no variants) - made optional for backward compatibility
    costPrice: v.optional(v.number()),
    sellPrice: v.optional(v.number()),
    taxRate: v.number(),
    perCartonQty: v.optional(v.number()),
    reorderLevel: v.number(),
    currentStock: v.number(),
    cartonStock: v.number(),
    looseStock: v.number(),
    storeId: v.id("stores"),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_store", ["storeId"])
    .index("by_sku", ["sku"])
    .index("by_category", ["category"]),

  sales: defineTable({
    items: v.array(v.object({
      itemId: v.id("items"),
      variantId: v.optional(v.string()),
      qty: v.number(),
      unitType: v.union(v.literal("carton"), v.literal("piece")),
      unitPrice: v.number(),
      total: v.number(),
    })),
    subtotal: v.number(),
    taxAmount: v.number(),
    total: v.number(),
    paymentType: v.union(v.literal("cash"), v.literal("credit")),
    status: v.string(),
    buyer: v.optional(v.object({
      name: v.string(),
      phone: v.string(),
      address: v.optional(v.string()),
    })),
    creditAccountId: v.optional(v.id("creditAccounts")),
    storeId: v.id("stores"),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_store", ["storeId"])
    .index("by_payment_type", ["paymentType"])
    .index("by_created_by", ["createdBy"]),

  purchases: defineTable({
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
    totalAmount: v.number(),
    storeId: v.id("stores"),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_store", ["storeId"])
    .index("by_supplier", ["supplier"]),

  creditAccounts: defineTable({
    customerName: v.string(),
    phone: v.string(),
    address: v.optional(v.string()),
    totalDue: v.number(),
    outstanding: v.number(),
    advanceBalance: v.number(),
    storeId: v.id("stores"),
    createdAt: v.number(),
  })
    .index("by_store", ["storeId"])
    .index("by_phone", ["phone"]),

  creditPayments: defineTable({
    creditAccountId: v.id("creditAccounts"),
    amount: v.number(),
    method: v.string(),
    signature: v.optional(v.string()),
    collectorId: v.id("users"),
    storeId: v.id("stores"),
    createdAt: v.number(),
  })
    .index("by_account", ["creditAccountId"])
    .index("by_store", ["storeId"]),

  auditLogs: defineTable({
    action: v.string(),
    entityType: v.string(),
    entityId: v.string(),
    actorId: v.id("users"),
    details: v.object({
      before: v.optional(v.any()),
      after: v.optional(v.any()),
    }),
    storeId: v.id("stores"),
    timestamp: v.number(),
  })
    .index("by_store", ["storeId"])
    .index("by_actor", ["actorId"])
    .index("by_entity", ["entityType", "entityId"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});

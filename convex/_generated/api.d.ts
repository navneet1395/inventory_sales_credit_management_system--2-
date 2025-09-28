/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as auth from "../auth.js";
import type * as credit from "../credit.js";
import type * as http from "../http.js";
import type * as items from "../items.js";
import type * as purchases from "../purchases.js";
import type * as reports from "../reports.js";
import type * as router from "../router.js";
import type * as sales from "../sales.js";
import type * as users from "../users.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  credit: typeof credit;
  http: typeof http;
  items: typeof items;
  purchases: typeof purchases;
  reports: typeof reports;
  router: typeof router;
  sales: typeof sales;
  users: typeof users;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

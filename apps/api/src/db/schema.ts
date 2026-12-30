import {
  pgTable,
  text,
  timestamp,
  boolean,
  uuid,
  integer,
  numeric,
  date,
} from "drizzle-orm/pg-core";

// ============================================================
// Multi-Branch Table
// ============================================================

export const branches = pgTable("branches", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  code: text("code").notNull().unique(), // e.g. "PUSAT", "CB-01"
  address: text("address"),
  phone: text("phone"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

// ============================================================
// Better Auth tables (managed by better-auth, defined here for
// Drizzle schema awareness and relation queries)
// ============================================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  username: text("username").unique(),
  displayUsername: text("display_username"),
  phone: text("phone"),
  role: text("role").notNull().default("worker"), // worker | admin | super_admin
  branchId: uuid("branch_id").references(() => branches.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================================
// Application tables
// ============================================================

export const customers = pgTable("customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  address: text("address"),
  points: integer("points").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  branchId: uuid("branch_id").references(() => branches.id),
  name: text("name").notNull(),
  description: text("description"),
  icon: text("icon").notNull().default("styler"), // Material Symbol name
  pricePerUnit: integer("price_per_unit").notNull(), // in Rupiah (e.g. 7000 = Rp 7.000)
  unit: text("unit").notNull().default("kg"), // kg | pcs | unit
  minQuantity: numeric("min_quantity", { precision: 10, scale: 2 })
    .notNull()
    .default("0"), // 0 = no minimum; e.g. "2.50" kg
  estimatedDurationDays: integer("estimated_duration_days").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const promotions = pgTable("promotions", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(), // e.g. LEBARAN20
  description: text("description"),
  discountType: text("discount_type").notNull(), // PERCENTAGE | FIXED
  discountValue: integer("discount_value").notNull(),
  minOrderValue: integer("min_order_value").notNull().default(0),
  maxDiscount: integer("max_discount"), // Max discount amount for PERCENTAGE
  validFrom: timestamp("valid_from"),
  validUntil: timestamp("valid_until"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  invoiceNumber: text("invoice_number").notNull().unique(), // #L260510-001
  branchId: uuid("branch_id").references(() => branches.id),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id),
  createdById: text("created_by_id")
    .notNull()
    .references(() => user.id),
  totalPrice: integer("total_price").notNull(), // in Rupiah
  status: text("status").notNull().default("PROCESS"), // PROCESS | FINISHED | TAKEN
  paymentMethodId: uuid("payment_method_id")
    .references(() => paymentMethods.id),
  paymentStatus: text("payment_status").notNull().default("UNPAID"), // UNPAID | PAID
  notes: text("notes"),
  promotionId: uuid("promotion_id").references(() => promotions.id),
  discount: integer("discount").notNull().default(0), // Diskon dalam Rupiah
  pointsEarned: integer("points_earned").notNull().default(0),
  pointsUsed: integer("points_used").notNull().default(0),
  parfume: text("parfume"), // Pilihan parfum (opsional)
  finishedAt: timestamp("finished_at"),
  takenAt: timestamp("taken_at"),
  waNotificationSent: boolean("wa_notification_sent").notNull().default(false),
  rating: integer("rating"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => categories.id),
  quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull(),
  pricePerUnit: integer("price_per_unit").notNull(),
  subtotal: integer("subtotal").notNull(),
});

export const expenses = pgTable("expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  branchId: uuid("branch_id").references(() => branches.id),
  category: text("category").notNull(), // deterjen | listrik | air | gaji | transport | sewa | perlengkapan | lainnya
  description: text("description"),
  amount: integer("amount").notNull(), // in Rupiah
  expenseDate: date("expense_date").notNull(),
  recordedById: text("recorded_by_id")
    .notNull()
    .references(() => user.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const paymentMethods = pgTable("payment_methods", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

// ============================================================
// Type exports for use in services
// ============================================================

export type Branch = typeof branches.$inferSelect;
export type NewBranch = typeof branches.$inferInsert;
export type User = typeof user.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Promotion = typeof promotions.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type PaymentMethod = typeof paymentMethods.$inferSelect;

export const storeSettings = pgTable("store_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type StoreSetting = typeof storeSettings.$inferSelect;

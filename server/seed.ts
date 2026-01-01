import { db } from "./db";
import { profiles, userPreferences } from "@shared/schema";
import { createHash } from "crypto";
import { eq } from "drizzle-orm";

function hashPassword(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

export async function seedSuperAdmin() {
  const email = "admin@uae-portfolio.gov.ae";
  const password = "SuperAdmin2025!";
  
  // Check if super admin already exists
  const existing = await db.select().from(profiles).where(eq(profiles.email, email));
  
  if (existing.length > 0) {
    console.log("Super admin already exists, skipping seed.");
    return existing[0];
  }
  
  // Create super admin
  const [superAdmin] = await db.insert(profiles).values({
    email,
    password: hashPassword(password),
    fullName: "System Administrator",
    role: "SUPER_ADMIN",
    isActive: true,
  }).returning();
  
  console.log("Super admin created:", superAdmin.email);
  
  // Create default preferences
  await db.insert(userPreferences).values({
    userId: superAdmin.id,
    timezone: "Asia/Dubai",
    dateFormat: "DD/MM/YYYY",
    language: "en",
    defaultDashboardView: "org",
    notificationsEnabled: true,
  });
  
  console.log("User preferences created for super admin.");
  console.log("\n=================================");
  console.log("SUPER ADMIN CREDENTIALS:");
  console.log("Email:", email);
  console.log("Password:", password);
  console.log("=================================\n");
  
  return superAdmin;
}

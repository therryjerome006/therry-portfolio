"use server";

import { redirect } from "next/navigation";
import { adminAccountSignedIn } from "@/lib/auth/owner";
import { endSession, startSession } from "@/lib/auth/session";
import { clearAttempts, takeAttempt } from "@/lib/auth/throttle";
import { passwordsMatch, safeAdminNext } from "@/lib/auth/token";

// One counter for the whole site, not one per address: changing address gives no extra tries.
// Only the signed-in admin account reaches it, so a stranger cannot lock the admin out.
const attemptKey = "admin-password";

export async function login(_prev: { error?: string } | null, formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const expected = process.env.ADMIN_PASSWORD;

  if (!expected) {
    return {
      error: "Définissez ADMIN_PASSWORD dans .env.local avant de vous connecter.",
    };
  }

  if (!(await adminAccountSignedIn())) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return { error: "Seul le compte administrateur peut entrer. Le mot de passe ne suffit pas." };
  }

  if (!(await takeAttempt(attemptKey))) {
    return { error: "Trop de tentatives. Réessayez dans 15 minutes." };
  }

  if (!password || !passwordsMatch(password, expected)) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return { error: "Mot de passe incorrect." };
  }

  await clearAttempts(attemptKey);
  await startSession();
  redirect(safeAdminNext(String(formData.get("next") ?? "")));
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { adminAccountSignedIn } from "@/lib/auth/owner";
import { adminAccess } from "@/lib/auth/session";
import { safeAdminNext } from "@/lib/auth/token";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (await adminAccess()) redirect("/admin");
  const accountReady = await adminAccountSignedIn();
  const params = await searchParams;

  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4 py-12">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3">
          <span className="brand-tile is-large">TY</span>
          <span className="leading-tight">
            <span className="block text-lg font-bold">TY Space</span>
            <span className="block text-sm text-muted">Administration</span>
          </span>
        </div>
        <h1 className="mt-8 text-3xl font-bold">Connexion</h1>
        <p className="mt-2 leading-7 text-muted">
          Le mot de passe n&apos;ouvre l&apos;administration que si vous êtes connecté avec le compte administrateur.
        </p>
        <div className="mt-6">
          <LoginForm next={safeAdminNext(params.next)} configured={Boolean(process.env.ADMIN_PASSWORD)} accountReady={accountReady} />
        </div>
        <Link href="/" className="mt-6 inline-block text-sm font-semibold text-muted hover:text-ink">
          Retour au site
        </Link>
      </div>
    </div>
  );
}

import { notFound } from "next/navigation";
import { TalentProfileView } from "@/components/talents/TalentProfileView";
import { loadTalentByUsername } from "@/lib/talents/queries";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TalentProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const talent = await loadTalentByUsername(username);
  if (!talent) notFound();
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const mine = user?.id === talent.person.userId;
  const blocked = user && supabase
    ? Boolean((await supabase.from("blocks").select("blocker_id").eq("blocker_id", user.id).eq("blocked_id", talent.person.userId).maybeSingle()).data)
    : false;
  return <TalentProfileView talent={talent} mine={mine} signedIn={Boolean(user)} blocked={blocked} />;
}

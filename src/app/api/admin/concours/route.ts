import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Administration des packs concours : suivi des paiements Orange Money
// et validation en un clic (pending → active) ou rejet.

async function requireAdmin() {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { response: NextResponse.json({ error: "Connexion requise." }, { status: 401 }) };
  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (error || profile?.role !== "admin") return { response: NextResponse.json({ error: "Accès administrateur requis." }, { status: 403 }) };
  return { supabase, user };
}

export async function GET() {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const { data, error } = await access.supabase
      .from("pack_purchases")
      .select("id,status,transaction_ref,created_at,validated_at,pack:concours_packs(title,slug,price_fcfa),user:profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) return NextResponse.json({ error: "Chargement impossible." }, { status: 500 });
    return NextResponse.json({ purchases: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    const action = body.action === "validate" ? "validate" : body.action === "reject" ? "reject" : "";
    if (!id || !action) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });

    const { error } = await access.supabase
      .from("pack_purchases")
      .update({
        status: action === "validate" ? "active" : "rejected",
        validated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) return NextResponse.json({ error: "Mise à jour impossible." }, { status: 500 });
    return NextResponse.json({ message: action === "validate" ? "Accès activé ✅" : "Paiement rejeté." });
  } catch {
    return NextResponse.json({ error: "Requête invalide ou service indisponible." }, { status: 400 });
  }
}

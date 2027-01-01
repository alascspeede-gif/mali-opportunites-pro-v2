import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Liste publique des packs de préparation aux concours, avec le statut
// d'achat de l'utilisateur connecté (owned) le cas échéant.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: packs, error } = await supabase
      .from("concours_packs")
      .select("id,slug,title,concours_name,description,price_fcfa,question_count,duration_minutes")
      .eq("status", "active")
      .order("created_at", { ascending: true });
    if (error) return NextResponse.json({ error: "Impossible de charger les packs." }, { status: 500 });

    const { data: { user } } = await supabase.auth.getUser();
    let owned: string[] = [];
    if (user) {
      const { data: purchases } = await supabase
        .from("pack_purchases")
        .select("pack_id")
        .eq("user_id", user.id)
        .eq("status", "active");
      owned = (purchases ?? []).map((row) => row.pack_id);
    }
    return NextResponse.json({ packs: packs ?? [], owned });
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

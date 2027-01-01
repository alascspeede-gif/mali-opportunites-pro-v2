import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Détail d'un pack + questions via la fonction d'accès :
// 3 questions gratuites en aperçu, l'intégralité si le pack est acheté.
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const supabase = await createServerSupabaseClient();
    const { data: payload, error } = await supabase.rpc("get_quiz_questions", { p_slug: slug });
    if (error || !payload) return NextResponse.json({ error: "Pack introuvable." }, { status: 404 });

    // Numéro Orange Money affiché pour l'achat manuel (paiement direct).
    const { data: settings } = await supabase
      .from("payment_settings")
      .select("orange_money_number,instructions")
      .eq("id", 1)
      .maybeSingle();

    // Historique de l'utilisateur connecté : meilleur score et derniers essais.
    let attempts: Array<{ score: number; total: number; created_at: string }> = [];
    const { data: { user } } = await supabase.auth.getUser();
    if (user && payload?.pack?.id) {
      const { data: rows } = await supabase
        .from("quiz_attempts")
        .select("score,total,created_at")
        .eq("user_id", user.id)
        .eq("pack_id", payload.pack.id)
        .order("created_at", { ascending: false })
        .limit(10);
      attempts = rows ?? [];
    }

    return NextResponse.json({
      ...payload,
      payment: settings ?? null,
      attempts,
    });
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

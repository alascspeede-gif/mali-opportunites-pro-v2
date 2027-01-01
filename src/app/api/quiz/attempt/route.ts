import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Enregistre le résultat d'un entraînement (membres ayant acheté le pack).
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

    const body = await request.json();
    const packId = typeof body.pack_id === "string" ? body.pack_id : "";
    const score = Number(body.score);
    const total = Number(body.total);
    const duration = Number(body.duration_seconds);
    if (!packId || !Number.isInteger(score) || !Number.isInteger(total) || !Number.isInteger(duration) ||
        total <= 0 || total > 200 || score < 0 || score > total || duration <= 0 || duration > 3 * 3600) {
      return NextResponse.json({ error: "Résultat invalide." }, { status: 400 });
    }

    const { data: purchase } = await supabase
      .from("pack_purchases")
      .select("id")
      .eq("user_id", user.id)
      .eq("pack_id", packId)
      .eq("status", "active")
      .maybeSingle();
    if (!purchase) return NextResponse.json({ error: "Pack non acheté." }, { status: 403 });

    const { error } = await supabase.from("quiz_attempts").insert({
      user_id: user.id, pack_id: packId, score, total, duration_seconds: duration,
    });
    if (error) return NextResponse.json({ error: "Enregistrement impossible." }, { status: 500 });

    return NextResponse.json({ message: "Résultat enregistré." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requête invalide ou service indisponible." }, { status: 400 });
  }
}

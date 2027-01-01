import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Achat d'un pack par Orange Money : le membre déclare la référence de sa
// transaction ; l'administrateur la valide (paiement encaissé) en un clic.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Connectez-vous d'abord pour acheter un pack." }, { status: 401 });
    }

    const body = await request.json();
    const slug = typeof body.slug === "string" ? body.slug.trim() : "";
    const ref = typeof body.transaction_ref === "string" ? body.transaction_ref.trim() : "";
    if (!slug || !ref || ref.length < 4) {
      return NextResponse.json({ error: "Indiquez la référence de votre paiement Orange Money." }, { status: 400 });
    }

    const { data: pack } = await supabase
      .from("concours_packs")
      .select("id,title,price_fcfa")
      .eq("slug", slug)
      .eq("status", "active")
      .single();
    if (!pack) return NextResponse.json({ error: "Pack introuvable." }, { status: 404 });

    const { data: existing } = await supabase
      .from("pack_purchases")
      .select("id")
      .eq("user_id", user.id)
      .eq("pack_id", pack.id)
      .eq("status", "active")
      .maybeSingle();
    if (existing) return NextResponse.json({ error: "Vous avez déjà accès à ce pack." }, { status: 409 });

    const { data: pending } = await supabase
      .from("pack_purchases")
      .select("id")
      .eq("user_id", user.id)
      .eq("pack_id", pack.id)
      .eq("status", "pending")
      .maybeSingle();
    if (pending) {
      return NextResponse.json({ message: "Votre paiement est déjà en cours de vérification. Vous recevrez l'accès dès validation." });
    }

    const { error } = await supabase.from("pack_purchases").insert({
      user_id: user.id,
      pack_id: pack.id,
      transaction_ref: ref.slice(0, 80),
      status: "pending",
    });
    if (error) return NextResponse.json({ error: "Enregistrement impossible. Réessayez." }, { status: 500 });

    return NextResponse.json({
      message: "Paiement enregistré ✅ L'accès est activé dès que l'équipe vérifie la transaction (généralement en moins d'une heure).",
    });
  } catch {
    return NextResponse.json({ error: "Requête invalide ou service indisponible." }, { status: 400 });
  }
}

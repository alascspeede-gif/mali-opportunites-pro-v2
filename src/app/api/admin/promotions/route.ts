import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Sponsorisations d'annonces : mise en avant payante, positionnement
// prioritaire et badge « Sponsorisé » — clairement distinguée du contenu
// ordinaire, conformément au cahier des charges.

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
      .from("opportunity_promotions")
      .select("id,opportunity_id,starts_at,ends_at,price_fcfa,status,created_at,opportunities(title,organization)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) return NextResponse.json({ error: "Impossible de charger les sponsorisations." }, { status: 500 });
    return NextResponse.json({ promotions: data });
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const body = await request.json();

    const opportunityId = typeof body.opportunity_id === "string" ? body.opportunity_id : "";
    const days = Number(body.days);
    const priceFcfa = Number.isInteger(body.price_fcfa) && body.price_fcfa >= 0 ? body.price_fcfa : null;

    if (!opportunityId) return NextResponse.json({ error: "Annonce à sponsoriser manquante." }, { status: 400 });
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      return NextResponse.json({ error: "Durée invalide (1 à 90 jours)." }, { status: 400 });
    }

    // L'annonce doit exister et être publiée.
    const { data: opportunity } = await access.supabase
      .from("opportunities")
      .select("id,status")
      .eq("id", opportunityId)
      .single();
    if (!opportunity || opportunity.status !== "published") {
      return NextResponse.json({ error: "Annonce introuvable ou non publiée." }, { status: 400 });
    }

    const today = new Date();
    const ends = new Date(today.getTime() + days * 24 * 60 * 60 * 1000);
    const toDateOnly = (d: Date) => d.toISOString().slice(0, 10);

    const { data, error } = await access.supabase
      .from("opportunity_promotions")
      .insert({
        opportunity_id: opportunityId,
        starts_at: toDateOnly(today),
        ends_at: toDateOnly(ends),
        price_fcfa: priceFcfa,
        status: "active",
        created_by: access.user.id,
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: "Enregistrement impossible : la migration de monétisation doit d'abord être exécutée dans Supabase." }, { status: 500 });
    return NextResponse.json({ id: data.id, message: `Sponsorisation active pendant ${days} jour(s).` }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return NextResponse.json({ error: "Identifiant manquant." }, { status: 400 });

    const { error } = await access.supabase
      .from("opportunity_promotions")
      .update({ status: "cancelled" })
      .eq("id", id);
    if (error) return NextResponse.json({ error: "Annulation impossible." }, { status: 500 });
    return NextResponse.json({ message: "Sponsorisation annulée." });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

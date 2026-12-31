import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const PLACEMENTS = ["home_top", "home_mid", "category", "footer"];

function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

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
      .from("ad_campaigns")
      .select("id,title,advertiser_name,image_url,link_url,placement,starts_at,ends_at,price_fcfa,impressions,clicks,status,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) return NextResponse.json({ error: "Impossible de charger les campagnes." }, { status: 500 });
    return NextResponse.json({ campaigns: data });
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const body = await request.json();

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const advertiserName = typeof body.advertiser_name === "string" ? body.advertiser_name.trim() : "";
    const imageUrl = typeof body.image_url === "string" ? body.image_url.trim() : "";
    const linkUrl = typeof body.link_url === "string" ? body.link_url.trim() : "";
    const placement = typeof body.placement === "string" ? body.placement : "";
    const startsAt = typeof body.starts_at === "string" && body.starts_at ? body.starts_at : new Date().toISOString().slice(0, 10);
    const endsAt = typeof body.ends_at === "string" ? body.ends_at : "";
    const priceFcfa = Number.isInteger(body.price_fcfa) && body.price_fcfa >= 0 ? body.price_fcfa : null;

    let parsedUrl: URL;
    try { parsedUrl = new URL(linkUrl); } catch {
      return NextResponse.json({ error: "Lien de destination invalide." }, { status: 400 });
    }
    if (!title || !advertiserName || !PLACEMENTS.includes(placement) || !["https:", "http:"].includes(parsedUrl.protocol)) {
      return NextResponse.json({ error: "Titre, annonceur, emplacement et lien sont obligatoires." }, { status: 400 });
    }
    if (!isValidDateOnly(startsAt) || !isValidDateOnly(endsAt)) {
      return NextResponse.json({ error: "Dates invalides." }, { status: 400 });
    }
    if (imageUrl) {
      try {
        const parsedImage = new URL(imageUrl);
        if (!["https:", "http:"].includes(parsedImage.protocol)) throw new Error();
      } catch {
        return NextResponse.json({ error: "Adresse de l'image invalide." }, { status: 400 });
      }
    }
    if (endsAt < startsAt) {
      return NextResponse.json({ error: "La date de fin doit suivre la date de début." }, { status: 400 });
    }

    const { data, error } = await access.supabase
      .from("ad_campaigns")
      .insert({
        title,
        advertiser_name: advertiserName,
        image_url: imageUrl || null,
        link_url: linkUrl,
        placement,
        starts_at: startsAt,
        ends_at: endsAt,
        price_fcfa: priceFcfa,
        status: "active",
        created_by: access.user.id,
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: "Enregistrement impossible : la migration de monétisation doit d'abord être exécutée dans Supabase." }, { status: 500 });
    return NextResponse.json({ id: data.id, message: "Campagne créée et activée." }, { status: 201 });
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
    const action = typeof body.action === "string" ? body.action : "";
    if (!id) return NextResponse.json({ error: "Identifiant manquant." }, { status: 400 });
    if (!["activate", "cancel"].includes(action)) {
      return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
    }
    const { error } = await access.supabase
      .from("ad_campaigns")
      .update({ status: action === "activate" ? "active" : "cancelled" })
      .eq("id", id);
    if (error) return NextResponse.json({ error: "Mise à jour impossible." }, { status: 500 });
    return NextResponse.json({ message: action === "activate" ? "Campagne réactivée." : "Campagne annulée." });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

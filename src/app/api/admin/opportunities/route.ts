import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const categories = ["Emploi", "Stage", "Bourse", "Formation", "Concours"];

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
    const { data, error } = await access.supabase.from("opportunities").select("*").order("created_at", { ascending: false });
    if (error) return NextResponse.json({ error: "Impossible de charger les annonces." }, { status: 500 });
    return NextResponse.json({ opportunities: data });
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
    const organization = typeof body.organization === "string" ? body.organization.trim() : "";
    const category = typeof body.category === "string" ? body.category : "";
    const location = typeof body.location === "string" ? body.location.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const sourceUrl = typeof body.source_url === "string" ? body.source_url.trim() : "";
    const deadline = typeof body.deadline === "string" && body.deadline ? body.deadline : null;
    let parsedUrl: URL;
    try { parsedUrl = new URL(sourceUrl); } catch { return NextResponse.json({ error: "Lien officiel invalide." }, { status: 400 }); }
    if (!title || !organization || !location || !description || !categories.includes(category) || !["https:", "http:"].includes(parsedUrl.protocol)) {
      return NextResponse.json({ error: "Veuillez renseigner tous les champs obligatoires et un lien source valide." }, { status: 400 });
    }
    if (deadline && !isValidDateOnly(deadline)) return NextResponse.json({ error: "Date limite invalide." }, { status: 400 });

    const { data, error } = await access.supabase.from("opportunities").insert({
      title, organization, category, location, description, source_url: sourceUrl,
      deadline, country_code: "ML", status: "published", verified_at: new Date().toISOString(),
      created_by: access.user.id,
    }).select().single();
    if (error) return NextResponse.json({ error: "L'annonce n'a pas pu être publiée. Vérifiez le schéma de la base." }, { status: 500 });
    return NextResponse.json({ opportunity: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requête invalide ou service indisponible." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const body = await request.json();
    if (typeof body.id !== "string" || !body.id) return NextResponse.json({ error: "Identifiant d'annonce manquant." }, { status: 400 });

    if (body.action === "archive") {
      const { error } = await access.supabase.from("opportunities").update({ status: "archived" }).eq("id", body.id);
      if (error) return NextResponse.json({ error: "Archivage impossible." }, { status: 500 });
      return NextResponse.json({ message: "Annonce archivée." });
    }

    if (body.action === "publish") {
      // Valide un brouillon issu de la collecte automatique : l'administrateur
      // a lu l'offre et confirme sa publication.
      const { error } = await access.supabase.from("opportunities")
        .update({ status: "published", verified_at: new Date().toISOString() })
        .eq("id", body.id);
      if (error) return NextResponse.json({ error: "Publication impossible." }, { status: 500 });
      return NextResponse.json({ message: "Annonce publiée." });
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const organization = typeof body.organization === "string" ? body.organization.trim() : "";
    const category = typeof body.category === "string" ? body.category : "";
    const location = typeof body.location === "string" ? body.location.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const sourceUrl = typeof body.source_url === "string" ? body.source_url.trim() : "";
    const deadline = typeof body.deadline === "string" && body.deadline ? body.deadline : null;
    let parsedUrl: URL;
    try { parsedUrl = new URL(sourceUrl); } catch { return NextResponse.json({ error: "Lien officiel invalide." }, { status: 400 }); }
    if (!title || !organization || !location || !description || !categories.includes(category) || !["https:", "http:"].includes(parsedUrl.protocol)) {
      return NextResponse.json({ error: "Veuillez renseigner tous les champs obligatoires et un lien source valide." }, { status: 400 });
    }
    if (deadline && !isValidDateOnly(deadline)) return NextResponse.json({ error: "Date limite invalide." }, { status: 400 });
    const { error } = await access.supabase.from("opportunities").update({
      title, organization, category, location, description, source_url: sourceUrl,
      deadline, verified_at: new Date().toISOString(), status: "published",
    }).eq("id", body.id);
    if (error) return NextResponse.json({ error: "Mise à jour impossible." }, { status: 500 });
    return NextResponse.json({ message: "Annonce mise à jour." });
  } catch {
    return NextResponse.json({ error: "Requête invalide ou service indisponible." }, { status: 400 });
  }
}

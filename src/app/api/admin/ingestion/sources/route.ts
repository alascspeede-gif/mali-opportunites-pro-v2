import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";

async function adminAccess() {
  const auth = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return { response: NextResponse.json({ error: "Connexion requise." }, { status: 401 }) };
  const { data: profile } = await auth.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return { response: NextResponse.json({ error: "Accès administrateur requis." }, { status: 403 }) };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { response: NextResponse.json({ error: "Configuration serveur incomplète." }, { status: 503 }) };
  return { db: createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) };
}

function validHttpUrl(value: unknown, optional = false) {
  if (optional && (value === null || value === undefined || value === "")) return true;
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}

export async function GET() {
  try {
    const access = await adminAccess();
    if ("response" in access) return access.response;
    const { data, error } = await access.db.from("ingestion_sources")
      .select("id,name,source_url,feed_url,source_type,publication_mode,is_active,terms_reviewed_at,created_at")
      .order("created_at", { ascending: false });
    if (error) return NextResponse.json({ error: "Impossible de charger les sources." }, { status: 500 });
    return NextResponse.json({ sources: data ?? [] });
  } catch { return NextResponse.json({ error: "Service indisponible." }, { status: 503 }); }
}

export async function POST(request: Request) {
  try {
    const access = await adminAccess();
    if ("response" in access) return access.response;
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const sourceUrl = typeof body.source_url === "string" ? body.source_url.trim() : "";
    const feedUrl = typeof body.feed_url === "string" ? body.feed_url.trim() : null;
    const sourceType = body.source_type === "api" || body.source_type === "rss" ? body.source_type : "manual_review";
    if (!name || !validHttpUrl(sourceUrl) || !validHttpUrl(feedUrl, true) || (sourceType === "rss" && !feedUrl)) {
      return NextResponse.json({ error: "Indiquez un nom, un lien officiel HTTPS et, pour un flux RSS, son adresse HTTPS." }, { status: 400 });
    }
    const { data, error } = await access.db.from("ingestion_sources").insert({
      name, source_url: sourceUrl, feed_url: feedUrl, source_type: sourceType,
      publication_mode: "review", is_active: false, terms_reviewed_at: null,
    }).select("id,name,source_url,feed_url,source_type,publication_mode,is_active,terms_reviewed_at").single();
    if (error) return NextResponse.json({ error: error.code === "23505" ? "Cette source existe déjà." : "Impossible d'enregistrer la source." }, { status: 500 });
    return NextResponse.json({ source: data, message: "Source enregistrée en mode validation manuelle et inactive." }, { status: 201 });
  } catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }
}

export async function PATCH(request: Request) {
  try {
    const access = await adminAccess();
    if ("response" in access) return access.response;
    const body = await request.json();
    if (typeof body.id !== "string" || !body.id) return NextResponse.json({ error: "Identifiant de source manquant." }, { status: 400 });
    const { data: current, error: readError } = await access.db.from("ingestion_sources")
      .select("id,terms_reviewed_at").eq("id", body.id).single();
    if (readError || !current) return NextResponse.json({ error: "Source introuvable." }, { status: 404 });

    const update: Record<string, unknown> = {};
    if (body.action === "confirm_terms") update.terms_reviewed_at = new Date().toISOString();
    else if (body.action === "deactivate") update.is_active = false;
    else if (body.action === "activate_review") {
      update.is_active = true; update.publication_mode = "review";
    } else if (body.action === "activate_auto") {
      if (!current.terms_reviewed_at) return NextResponse.json({ error: "Confirmez d'abord que les conditions de réutilisation autorisent l'import." }, { status: 409 });
      update.is_active = true; update.publication_mode = "auto";
    } else return NextResponse.json({ error: "Action non reconnue." }, { status: 400 });

    const { error } = await access.db.from("ingestion_sources").update(update).eq("id", body.id);
    if (error) return NextResponse.json({ error: "Modification impossible." }, { status: 500 });
    return NextResponse.json({ message: "Source mise à jour." });
  } catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }
}

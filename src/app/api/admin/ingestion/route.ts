import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const categories = ["Emploi", "Stage", "Bourse", "Formation", "Concours"];

async function requireAdmin() {
  const authClient = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) {
    return { response: NextResponse.json({ error: "Connexion requise." }, { status: 401 }) };
  }
  const { data: profile, error } = await authClient.from("profiles").select("role").eq("id", user.id).single();
  if (error || profile?.role !== "admin") {
    return { response: NextResponse.json({ error: "Accès administrateur requis." }, { status: 403 }) };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return { response: NextResponse.json({ error: "Configuration serveur incomplète." }, { status: 503 }) };
  }
  const adminClient = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return { adminClient, user };
}

export async function GET() {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const { data, error } = await access.adminClient
      .from("ingestion_candidates")
      .select("id, title, organization, category, location, description, source_url, deadline, review_status, fetched_at, ingestion_sources(name, publication_mode)")
      .eq("review_status", "pending")
      .order("fetched_at", { ascending: false })
      .limit(100);
    if (error) return NextResponse.json({ error: "Impossible de charger les annonces à vérifier." }, { status: 500 });
    return NextResponse.json({ candidates: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const body = await request.json();
    if (typeof body.id !== "string" || !body.id) {
      return NextResponse.json({ error: "Identifiant de candidature manquant." }, { status: 400 });
    }

    const { data: candidate, error: candidateError } = await access.adminClient
      .from("ingestion_candidates").select("*").eq("id", body.id).single();
    if (candidateError || !candidate) {
      return NextResponse.json({ error: "Cette annonce importée est introuvable." }, { status: 404 });
    }
    if (candidate.review_status !== "pending") {
      return NextResponse.json({ error: "Cette annonce a déjà été traitée." }, { status: 409 });
    }

    if (body.action === "reject") {
      const { error } = await access.adminClient.from("ingestion_candidates").update({
        review_status: "rejected",
        rejection_reason: typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : "Rejetée par l'administrateur",
        reviewed_at: new Date().toISOString(),
      }).eq("id", candidate.id);
      if (error) return NextResponse.json({ error: "Impossible de rejeter cette annonce." }, { status: 500 });
      return NextResponse.json({ message: "Annonce écartée." });
    }

    if (body.action !== "approve") {
      return NextResponse.json({ error: "Action non reconnue." }, { status: 400 });
    }

    const title = typeof body.title === "string" ? body.title.trim() : candidate.title;
    const organization = typeof body.organization === "string" ? body.organization.trim() : (candidate.organization ?? "");
    const category = typeof body.category === "string" ? body.category : candidate.category;
    const location = typeof body.location === "string" ? body.location.trim() : (candidate.location ?? "");
    const description = typeof body.description === "string" ? body.description.trim() : (candidate.description ?? "");
    const sourceUrl = typeof body.source_url === "string" ? body.source_url.trim() : candidate.source_url;
    const deadline = typeof body.deadline === "string" && body.deadline ? body.deadline : candidate.deadline;
    let parsedUrl: URL;
    try { parsedUrl = new URL(sourceUrl); } catch {
      return NextResponse.json({ error: "Le lien source officiel est invalide." }, { status: 400 });
    }
    if (!title || !organization || !location || !description || !categories.includes(category) || !["https:", "http:"].includes(parsedUrl.protocol)) {
      return NextResponse.json({ error: "Complétez le titre, l'organisation, la catégorie, le lieu au Mali, la description et le lien officiel avant publication." }, { status: 400 });
    }
    if (deadline && !/^\\d{4}-\\d{2}-\\d{2}$/.test(String(deadline))) {
      return NextResponse.json({ error: "La date limite est invalide." }, { status: 400 });
    }

    const { data: opportunity, error: insertError } = await access.adminClient
      .from("opportunities")
      .insert({
        title, organization, category, location, description, source_url: sourceUrl,
        deadline: deadline || null, country_code: "ML", status: "published",
        verified_at: new Date().toISOString(), created_by: access.user.id,
      })
      .select("id").single();
    if (insertError || !opportunity) {
      return NextResponse.json({ error: "La publication a échoué. Vérifiez les informations de l'annonce." }, { status: 500 });
    }

    const { error: updateError } = await access.adminClient.from("ingestion_candidates").update({
      review_status: "imported", opportunity_id: opportunity.id, reviewed_at: new Date().toISOString(),
    }).eq("id", candidate.id);
    if (updateError) {
      return NextResponse.json({ error: "Annonce publiée, mais son statut d'import n'a pas pu être actualisé. Contactez le support avant de la republier." }, { status: 500 });
    }
    return NextResponse.json({ message: "Annonce vérifiée et publiée." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requête invalide ou service indisponible." }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const maxDuration = 30;

async function getAdmin() {
  const auth = await createServerSupabaseClient();
  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user) return { response: NextResponse.json({ error: "Connexion requise." }, { status: 401 }) };
  const { data: profile } = await auth.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return { response: NextResponse.json({ error: "Accès administrateur requis." }, { status: 403 }) };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { response: NextResponse.json({ error: "Configuration serveur incomplète." }, { status: 503 }) };
  return { db: createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) };
}

type ReliefWebJob = {
  id?: number;
  fields?: {
    title?: string;
    url?: string;
    body?: string;
    how_to_apply?: string;
    country?: Array<{ iso3?: string; name?: string }>;
    city?: Array<{ name?: string }>;
    source?: Array<{ name?: string }>;
    date?: { closing?: string | null };
    career_categories?: Array<{ name?: string }>;
  };
};

function categoryFor(job: ReliefWebJob): "Emploi" | "Stage" | "Bourse" | "Formation" | "Concours" {
  const labels = (job.fields?.career_categories ?? []).map(x => x.name?.toLowerCase() ?? "").join(" ");
  if (labels.includes("intern")) return "Stage";
  if (labels.includes("training")) return "Formation";
  return "Emploi";
}

export async function POST() {
  try {
    const access = await getAdmin();
    if ("response" in access) return access.response;

    const appname = process.env.RELIEFWEB_APPNAME?.trim();
    if (!appname) return NextResponse.json({ error: "Le nom d'application ReliefWeb approuvé manque. Ajoutez RELIEFWEB_APPNAME dans les variables serveur Vercel après validation par ReliefWeb." }, { status: 503 });

    const { data: source, error: sourceError } = await access.db.from("ingestion_sources")
      .select("id,is_active,source_type,feed_url,terms_reviewed_at")
      .eq("name", "ReliefWeb").single();
    if (sourceError || !source) return NextResponse.json({ error: "Ajoutez d'abord ReliefWeb dans /admin/sources avec l'API officielle." }, { status: 404 });
    if (!source.is_active || source.source_type !== "api" || !source.terms_reviewed_at || source.feed_url !== "https://api.reliefweb.int/v2/jobs") {
      return NextResponse.json({ error: "La source ReliefWeb doit être de type API, active, et ses conditions doivent être confirmées." }, { status: 409 });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let response: Response;
    try {
      response = await fetch(`https://api.reliefweb.int/v2/jobs?appname=${encodeURIComponent(appname)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          preset: "latest",
          profile: "list",
          limit: 50,
          filter: { field: "country.iso3", value: "MLI" },
          fields: { include: ["body", "how_to_apply", "city.name", "country.iso3", "date.closing", "career_categories.name"] },
        }),
        signal: controller.signal,
        cache: "no-store",
      });
    } finally { clearTimeout(timeout); }

    if (!response.ok) return NextResponse.json({ error: `ReliefWeb a répondu avec le statut ${response.status}. Vérifiez l'appname et les conditions d'accès.` }, { status: 502 });
    const payload = await response.json() as { data?: ReliefWebJob[] };
    const jobs = Array.isArray(payload.data) ? payload.data : [];
    let added = 0;
    let skipped = 0;

    for (const job of jobs) {
      const fields = job.fields;
      const countries = fields?.country ?? [];
      const isMali = countries.some(country => country.iso3?.toUpperCase() === "MLI" || country.name?.toLowerCase() === "mali");
      const title = fields?.title?.trim();
      const sourceUrl = fields?.url?.trim();
      const body = fields?.body?.trim() ?? "";
      if (!isMali || !title || !sourceUrl || !/^https:\/\//i.test(sourceUrl)) { skipped++; continue; }

      const organization = fields?.source?.map(x => x.name).filter(Boolean).join(", ") || "Organisation non précisée";
      const location = fields?.city?.map(x => x.name).filter(Boolean).join(", ") || "Mali";
      const howToApply = fields?.how_to_apply?.trim();
      const description = [body, howToApply ? `Modalités de candidature :\n${howToApply}` : ""].filter(Boolean).join("\n\n").slice(0, 20000);
      const closing = fields?.date?.closing;
      const deadline = closing && /^\d{4}-\d{2}-\d{2}/.test(closing) ? closing.slice(0, 10) : null;

      const { error } = await access.db.from("ingestion_candidates").upsert({
        source_id: source.id,
        source_item_id: String(job.id ?? sourceUrl),
        source_url: sourceUrl,
        title: title.slice(0, 250),
        organization: organization.slice(0, 250),
        category: categoryFor(job),
        location: location.slice(0, 250),
        description: description || "Consultez l'annonce originale pour le détail du poste.",
        country_code: "ML",
        deadline,
        raw_data: job,
      }, { onConflict: "source_url", ignoreDuplicates: true });
      if (error) skipped++; else added++;
    }

    return NextResponse.json({ message: "Collecte ReliefWeb terminée. Les annonces sont placées en validation manuelle.", received: jobs.length, added, skipped });
  } catch (error) {
    const message = error instanceof Error && error.name === "AbortError" ? "Délai dépassé lors de la connexion à ReliefWeb." : "Collecte impossible. Vérifiez la configuration serveur et réessayez.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

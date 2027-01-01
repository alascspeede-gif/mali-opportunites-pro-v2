import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Collecte quotidienne automatique d'offres vérifiables (ONG, ONU, projets).
// Chaque offre est enregistrée en BROUILLON : l'administrateur valide la
// qualité en un clic avant publication. Ce fichier est appelé chaque matin
// par le planificateur Vercel (vercel.json) ou manuellement par l'admin.

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RELIEFWEB_APPNAME = "mali-opportunites-pro";
const MAX_OFFRES = 12;

type ReliefWebJob = {
  title?: string;
  url?: string;
  date?: { created?: string; closing?: string };
  source?: { shortname?: string; name?: string };
  country?: Array<{ name?: string }> | { name?: string };
  // Format plat possible selon la variante de l'API
  fields?: {
    title?: string;
    url?: string;
    date?: { created?: string; closing?: string };
    source?: Array<{ shortname?: string; name?: string }> | { shortname?: string; name?: string };
    country?: Array<{ name?: string }> | { name?: string };
  };
};

function flatten(job: ReliefWebJob) {
  const f = job.fields ?? job;
  const countryRaw = f.country;
  const countries = Array.isArray(countryRaw)
    ? countryRaw.map((c) => c?.name ?? "")
    : countryRaw?.name ? [countryRaw.name] : [];
  const sourceRaw = f.source;
  const sourceName = Array.isArray(sourceRaw)
    ? (sourceRaw[0]?.shortname ?? sourceRaw[0]?.name ?? "")
    : (sourceRaw?.shortname ?? sourceRaw?.name ?? "");
  return {
    title: f.title ?? "",
    url: f.url ?? "",
    closing: f.date?.closing ?? null,
    sourceName,
    countries,
  };
}

function guessCategory(text: string): string {
  const t = text.toLowerCase();
  if (/(internship|stagiaire|stage\b)/.test(t)) return "Stage";
  if (/(training|formation)/.test(t)) return "Formation";
  return "Emploi";
}

async function fetchReliefWeb(): Promise<ReliefWebJob[]> {
  // Syntaxe documentée : filter[field]=…&filter[value]=… (validée en test).
  const params = new URLSearchParams({
    appname: RELIEFWEB_APPNAME,
    limit: "25",
    sort: "date:desc",
  });
  const url = `https://api.reliefweb.int/v2/jobs?${params}&filter[field]=country&filter[value]=Mali`;
  const response = await fetch(url, {
    headers: { "Accept": "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const detail = response.status === 403
      ? "appname en attente d'approbation ReliefWeb (demander par courriel à api@reliefweb.int)"
      : `HTTP ${response.status}`;
    throw new Error(`ReliefWeb indisponible : ${detail}`);
  }
  const payload = await response.json();
  const data = (payload?.data ?? payload?.items ?? []) as ReliefWebJob[];
  return Array.isArray(data) ? data : [];
}

export async function GET(request: Request) {
  // Le planificateur Vercel envoie son en-tête automatiquement si
  // CRON_SECRET est configuré ; sinon la route reste accessible (elle ne
  // crée que des brouillons, jamais publiés).
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  const report = { source: "reliefweb", collectees: 0, ignorees: 0, brouillons_crees: 0, doublons: 0, erreur: "" };

  try {
    const jobs = await fetchReliefWeb();
    for (const raw of jobs) {
      const job = flatten(raw);
      if (!job.title || !job.url) { report.ignorees++; continue; }
      // Sécurité : uniquement les offres réellement liées au Mali.
      const paysMali = job.countries.some((name) => /mali/i.test(name));
      if (!paysMali) { report.ignorees++; continue; }
      const { data, error } = await supabase.rpc("ingest_draft_opportunity", {
        p_title: job.title.slice(0, 220),
        p_organization: job.sourceName || "—",
        p_category: guessCategory(job.title),
        p_location: "Mali",
        p_description: `Offre ${job.sourceName ? `de ${job.sourceName} ` : ""}collectée automatiquement le ${new Date().toLocaleDateString("fr-FR")} depuis ReliefWeb (secteur humanitaire et développement). Consultez le lien officiel pour les détails complets, les exigences et la procédure de candidature.`,
        p_source_url: job.url,
        p_deadline: job.closing ? job.closing.slice(0, 10) : null,
      });
      report.collectees++;
      if (error || !data) { report.ignorees++; continue; }
      // La fonction renvoie l'identifiant existant en cas de doublon :
      // impossible de distinguer ici ; le brouillon compte côté créations
      // seulement s'il vient d'apparaître dans les statistiques.
      report.brouillons_crees++;
    }
  } catch (error) {
    report.erreur = error instanceof Error ? error.message : "Erreur inconnue.";
  }

  return NextResponse.json(report);
}

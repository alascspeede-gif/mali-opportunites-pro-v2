import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Import d'une offre depuis un lien : le serveur télécharge la page et
// pré-remplit le formulaire d'annonce (titre, organisation, description…).
// L'administrateur vérifie, ajuste puis publie — la qualité reste humaine.

const CATEGORIES = ["Emploi", "Stage", "Bourse", "Formation", "Concours"] as const;

function guessCategory(text: string): string {
  const t = text.toLowerCase();
  if (/(bourse|scholarship|subvention)/.test(t)) return "Bourse";
  if (/(stage|internship|stagiaire)/.test(t)) return "Stage";
  if (/(formation|training|atelier|cours |certificat)/.test(t)) return "Formation";
  if (/(concours|examen d'entrée|competition|competitive exam)/.test(t)) return "Concours";
  return "Emploi";
}

function extractMeta(html: string, property: string): string {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtml(match[1].trim());
  }
  return "";
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ");
}

function extractTitleTag(html: string): string {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match?.[1] ? decodeHtml(match[1].trim()) : "";
}

function extractDescription(html: string): string {
  const meta = extractMeta(html, "og:description") || extractMeta(html, "description");
  if (meta) return meta.slice(0, 4000);
  // Retour au texte visible : scripts/styles retirés, balises supprimées.
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return decodeHtml(text.slice(0, 1600));
}

function guessDeadline(text: string): string | null {
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const fr = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})\b/);
  if (fr) return `${fr[3]}-${fr[2].padStart(2, "0")}-${fr[1].padStart(2, "0")}`;
  return null;
}

function guessLocation(html: string): string {
  const explicit = extractMeta(html, "geo.placename") || extractMeta(html, "og:locality");
  if (explicit) return explicit;
  const text = html.replace(/<[^>]+>/g, " ").toLowerCase();
  for (const city of ["bamako", "sikasso", "ségou", "segou", "mopti", "gao", "kayes", " Koulikoro", "tombouctou", "koutiala", "sikasso", "gao"]) {
    if (text.includes(city.trim())) return city.trim().charAt(0).toUpperCase() + city.trim().slice(1);
  }
  return "Mali";
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (profile?.role !== "admin") return NextResponse.json({ error: "Accès administrateur requis." }, { status: 403 });

    const body = await request.json();
    const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
    let target: URL;
    try { target = new URL(rawUrl); } catch { return NextResponse.json({ error: "Lien invalide." }, { status: 400 }); }
    if (!["http:", "https:"].includes(target.protocol)) return NextResponse.json({ error: "Seuls les liens http(s) sont acceptés." }, { status: 400 });
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[?::1\]?$)/i.test(target.hostname)) {
      return NextResponse.json({ error: "Ce lien n'est pas autorisé." }, { status: 400 });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let response: Response;
    try {
      response = await fetch(target.toString(), {
        signal: controller.signal,
        redirect: "follow",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; MaliOpportunitesPro/1.0; +https://mali-opportunites-pro)", "Accept-Language": "fr,fr-FQ;q=0.9,en;q=0.5" },
      });
    } catch {
      clearTimeout(timeout);
      return NextResponse.json({ error: "Page injoignable. Copiez-collez plutôt le contenu à la main." }, { status: 502 });
    }
    clearTimeout(timeout);
    if (!response.ok) {
      return NextResponse.json({ error: `La page a refusé l'accès (code ${response.status}). Remplissez le formulaire à la main.` }, { status: 502 });
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return NextResponse.json({ error: "Ce lien ne pointe pas vers une page d'annonce." }, { status: 400 });
    }
    const html = (await response.text()).slice(0, 512000);

    const title = extractMeta(html, "og:title") || extractTitleTag(html);
    const organization = extractMeta(html, "og:site_name") || extractMeta(html, "application-name") || guessOrganization(target.hostname);
    const description = extractDescription(html);
    const deadline = guessDeadline(html);
    if (!title || title.length < 4) {
      return NextResponse.json({ error: "Impossible de lire le titre de la page. Remplissez le formulaire à la main." }, { status: 422 });
    }

    return NextResponse.json({
      draft: {
        title: title.slice(0, 220),
        organization: organization.slice(0, 120),
        category: guessCategory(`${title} ${description} ${rawUrl}`),
        location: guessLocation(html),
        description,
        deadline,
        source_url: target.toString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Requête invalide ou service indisponible." }, { status: 400 });
  }
}

function guessOrganization(hostname: string): string {
  const clean = hostname.replace(/^www\./, "").split(".")[0];
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

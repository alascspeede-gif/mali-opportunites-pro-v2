import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── Limitation de débit élémentaire (défense anti-spam de première ligne) ──
// Limite volontairement simple : fenêtre glissante en mémoire, par IP et par adresse.
// Sur Vercel (exécutions serverless), chaque instance garde son propre compteur :
// cette protection bloque les rafales naïves mais ne remplace pas une limitation
// persistante (à consolider en phase 2, côté base de données ou via un magasin partagé).
const WINDOW_MS = 60_000;
const MAX_PER_IP = 5;
const MAX_PER_EMAIL = 1;
const hitsByIp = new Map<string, number[]>();
const hitsByEmail = new Map<string, number[]>();

function tooManyHits(hits: number[]): number[] {
  const now = Date.now();
  return hits.filter((t) => now - t < WINDOW_MS);
}

function rateLimited(ip: string, email: string): boolean {
  const ipHits = tooManyHits(hitsByIp.get(ip) ?? []);
  const emailHits = tooManyHits(hitsByEmail.get(email) ?? []);
  const limited = ipHits.length >= MAX_PER_IP || emailHits.length >= MAX_PER_EMAIL;
  if (!limited) {
    hitsByIp.set(ip, [...ipHits, Date.now()]);
    hitsByEmail.set(email, [...emailHits, Date.now()]);
  }
  return limited;
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (body.consent !== true) {
      return NextResponse.json({ error: "Consentement requis." }, { status: 400 });
    }
    if (!emailPattern.test(email) || email.length > 254) {
      return NextResponse.json({ error: "Veuillez saisir une adresse e-mail valide." }, { status: 400 });
    }
    if (rateLimited(clientIp(request), email)) {
      return NextResponse.json({ error: "Trop de demandes. Patientez une minute avant de réessayer." }, { status: 429 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      return NextResponse.json({ error: "L'inscription n'est pas encore configurée. Réessayez plus tard." }, { status: 503 });
    }

    // The database function validates and stores the consented address without exposing service-role credentials.
    const supabase = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await supabase.rpc("subscribe_newsletter", { p_email: email });

    if (error) {
      return NextResponse.json({ error: "Impossible d'enregistrer votre adresse pour le moment." }, { status: 500 });
    }

    return NextResponse.json({
      message: "Votre adresse est enregistrée. Les envois automatiques seront activés après configuration du service e-mail.",
    });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

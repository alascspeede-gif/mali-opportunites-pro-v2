import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

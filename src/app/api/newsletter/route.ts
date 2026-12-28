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
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return NextResponse.json({ error: "L'inscription n'est pas encore configurée. Réessayez plus tard." }, { status: 503 });
    }

    const supabase = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await supabase
      .from("newsletter_subscribers")
      .upsert(
        { email, country_code: "ML", consent_at: new Date().toISOString(), unsubscribed_at: null },
        { onConflict: "email" }
      );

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

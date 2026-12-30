import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { rateLimit, clientIp } from "@/lib/rate-limit";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Désabonnement newsletter : 5 demandes par minute et par IP, 1 par adresse.
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!emailPattern.test(email) || email.length > 254) {
      return NextResponse.json({ error: "Veuillez saisir une adresse e-mail valide." }, { status: 400 });
    }
    if (rateLimit(`nl-ip:${clientIp(request)}`, 5) || rateLimit(`unsub-email:${email}`, 1)) {
      return NextResponse.json({ error: "Trop de demandes. Patientez une minute avant de réessayer." }, { status: 429 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      return NextResponse.json({ error: "Le service n'est pas encore configuré. Réessayez plus tard." }, { status: 503 });
    }

    const supabase = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await supabase.rpc("unsubscribe_newsletter", { p_email: email });

    if (error) {
      return NextResponse.json(
        { error: "Impossible d'enregistrer votre désabonnement : la fonction SQL n'est pas encore installée. Exécutez la migration de finalisation (supabase/migrations/phase2_finalisation.sql) dans Supabase." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: "Votre adresse a été retirée de la liste de diffusion. Vous ne recevrez plus les envois de Mali Opportunités Pro.",
    });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

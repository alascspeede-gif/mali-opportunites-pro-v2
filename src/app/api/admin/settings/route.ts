import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Paramètres du site : identifiant AdSense, blocs publicitaires, ads.txt,
// numéro Orange Money du paiement manuel. Renseignés par le propriétaire
// dans /admin/parametres — jamais versionnés dans le dépôt.

const ALLOWED_KEYS = ["adsense_client", "adsense_slot_top", "adsense_slot_mid", "ads_txt"];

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
    const { data: site } = await access.supabase.from("site_settings").select("key,value");
    const { data: payment } = await access.supabase
      .from("payment_settings")
      .select("orange_money_number,instructions")
      .eq("id", 1)
      .maybeSingle();
    const settings: Record<string, string> = {};
    for (const row of site ?? []) settings[row.key] = row.value ?? "";
    return NextResponse.json({
      settings: {
        adsense_client: settings.adsense_client ?? "",
        adsense_slot_top: settings.adsense_slot_top ?? "",
        adsense_slot_mid: settings.adsense_slot_mid ?? "",
        ads_txt: settings.ads_txt ?? "",
        orange_money_number: payment?.orange_money_number ?? "",
        payment_instructions: payment?.instructions ?? "",
      },
    });
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  try {
    const access = await requireAdmin();
    if ("response" in access) return access.response;
    const body = await request.json();

    const clean = (key: string): string =>
      typeof body[key] === "string" ? body[key].trim() : undefined as unknown as string;

    // 1) Paramètres du site (AdSense / ads.txt)
    for (const key of ALLOWED_KEYS) {
      if (typeof body[key] === "string") {
        const value = body[key].trim();
        if (key === "adsense_client" && value && !/^ca-pub-\d{10,}$/.test(value)) {
          return NextResponse.json({ error: "Identifiant AdSense invalide (format attendu : ca-pub-XXXXXXXXXXXXXXXX)." }, { status: 400 });
        }
        const { error } = await access.supabase
          .from("site_settings")
          .upsert({ key, value, updated_at: new Date().toISOString() });
        if (error) return NextResponse.json({ error: "Enregistrement impossible : la migration de monétisation doit d'abord être exécutée dans Supabase." }, { status: 500 });
      }
    }

    // 2) Numéro Orange Money du paiement manuel
    if (typeof body.orange_money_number === "string") {
      const number = body.orange_money_number.trim();
      if (number && !/^\+?[0-9\s-]{6,20}$/.test(number)) {
        return NextResponse.json({ error: "Numéro Orange Money invalide." }, { status: 400 });
      }
      const instructions = typeof body.payment_instructions === "string" ? body.payment_instructions.trim() : "";
      const { error } = await access.supabase
        .from("payment_settings")
        .upsert({
          id: 1,
          orange_money_number: number || null,
          instructions: instructions || null,
          updated_at: new Date().toISOString(),
        });
      if (error) return NextResponse.json({ error: "Enregistrement du numéro impossible." }, { status: 500 });
    }

    return NextResponse.json({ message: "Paramètres enregistrés." });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

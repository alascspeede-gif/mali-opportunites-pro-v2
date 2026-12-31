import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { rateLimit, clientIp } from "@/lib/rate-limit";

// Clic publicitaire : trace l'événement côté serveur puis redirige vers
// la destination de la campagne. Le compteur n'est incrémenté que pour une
// campagne active et non expirée.
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id") ?? "";
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(id)) {
      return NextResponse.redirect(new URL("/", url.origin));
    }
    if (rateLimit(`ad-click:${clientIp(request)}`, 30)) {
      return NextResponse.json({ error: "Trop de clics." }, { status: 429 });
    }

    const supabase = await createServerSupabaseClient();
    await supabase.rpc("track_ad_event", { p_campaign_id: id, p_type: "click" });

    const { data: campaign } = await supabase
      .from("ad_campaigns")
      .select("link_url")
      .eq("id", id)
      .maybeSingle();

    if (campaign?.link_url) {
      try {
        const target = new URL(campaign.link_url);
        if (["http:", "https:"].includes(target.protocol)) {
          return NextResponse.redirect(target);
        }
      } catch {
        // destination invalide : retour à l'accueil
      }
    }
    return NextResponse.redirect(new URL("/", url.origin));
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

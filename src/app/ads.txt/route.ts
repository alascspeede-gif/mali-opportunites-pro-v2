import { createServerSupabaseClient } from "@/lib/supabase/server";

// Fichier ads.txt exigé par Google AdSense. Le contenu est administrable
// depuis /admin/parametres ; en son absence, il est généré automatiquement
// à partir de l'identifiant AdSense renseigné.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from("site_settings")
      .select("key,value")
      .in("key", ["ads_txt", "adsense_client"]);

    const settings: Record<string, string> = {};
    for (const row of data ?? []) settings[row.key] = row.value ?? "";

    let content = (settings.ads_txt ?? "").trim();
    if (!content && settings.adsense_client) {
      content = `google.com, ${settings.adsense_client}, DIRECT, f08c47fec0942fa0`;
    }
    if (!content) {
      content = "# ads.txt — configurez votre identifiant AdSense dans l'administration du site.";
    }

    return new Response(content + "\n", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch {
    return new Response("# ads.txt indisponible pour le moment.\n", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

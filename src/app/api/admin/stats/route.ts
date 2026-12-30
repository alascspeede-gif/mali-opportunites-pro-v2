import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Statistiques de l'espace administrateur.
// Les comptes sont calculés par la fonction SQL security definer admin_stats()
// (migration supabase/migrations/phase2_finalisation.sql), qui vérifie le rôle
// administrateur côté base : aucune donnée n'est exposée sans profil admin.
export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
    }
    const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (error || profile?.role !== "admin") {
      return NextResponse.json({ error: "Accès administrateur requis." }, { status: 403 });
    }

    const { data, error: rpcError } = await supabase.rpc("admin_stats");
    if (rpcError || !data) {
      return NextResponse.json(
        { error: "Statistiques indisponibles : exécutez la migration de finalisation (supabase/migrations/phase2_finalisation.sql) dans Supabase > SQL Editor." },
        { status: 500 }
      );
    }
    return NextResponse.json({ stats: data });
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

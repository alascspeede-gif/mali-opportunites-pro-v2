import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { activatePaidSubscription } from "@/lib/subscriptions";

// Vérification au retour du membre (après redirection depuis CinetPay).
// Le retour navigateur n'est pas une preuve : la vérification interroge le
// prestataire côté serveur avant toute activation.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const transactionId = typeof body.transaction_id === "string" ? body.transaction_id.trim() : "";
    if (!transactionId || transactionId.length > 64) {
      return NextResponse.json({ error: "Transaction inconnue." }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
    }

    const result = await activatePaidSubscription(transactionId);
    return NextResponse.json({ message: result.message, activated: result.activated, status: result.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Vérification du paiement impossible.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

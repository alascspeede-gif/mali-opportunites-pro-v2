import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { cinetpayConfig, initiatePayment } from "@/lib/cinetpay";
import { rateLimit } from "@/lib/rate-limit";

const PLAN_AMOUNTS: Record<string, number> = { essentiel: 1500, premium: 2500 };

// Initiation d'un paiement d'abonnement (Mobile Money via CinetPay).
// Le bouton de retour du membre n'est PAS une preuve : l'activation passe
// exclusiquement par la vérification serveur auprès du prestataire.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const plan = typeof body.plan === "string" ? body.plan : "";
    const amount = PLAN_AMOUNTS[plan];
    if (!amount) {
      return NextResponse.json({ error: "Formule inconnue. Choisissez Essentiel ou Premium." }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Connexion requise pour souscrire un abonnement." }, { status: 401 });
    }
    if (rateLimit(`checkout:${user.id}`, 5)) {
      return NextResponse.json({ error: "Trop de demandes de paiement. Patientez une minute." }, { status: 429 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!cinetpayConfig() || !url || !serviceKey) {
      return NextResponse.json(
        { error: "Les paiements ne sont pas encore activés. Le compte marchand doit d'abord être configuré (voir docs/activation-paiement.md)." },
        { status: 503 }
      );
    }

    // Identifiant de transaction court et unique (limite prestataire : 20 caractères).
    const transactionId = `MOP${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.slice(0, 20);
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

    // 1) Enregistrer la commande en attente (service_role : les membres ne
    //    peuvent pas écrire dans subscriptions, par conception du schéma).
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error: insertError } = await admin.from("subscriptions").insert({
      user_id: user.id,
      plan,
      amount_xof: amount,
      status: "pending",
      provider: "cinetpay",
      provider_reference: transactionId,
    });
    if (insertError) {
      return NextResponse.json({ error: "Enregistrement de la commande impossible. Réessayez." }, { status: 500 });
    }

    // 2) Créer le paiement chez le prestataire.
    try {
      const paymentUrl = await initiatePayment({
        transactionId,
        amount,
        description: `Abonnement ${plan} — Mali Opportunités Pro`,
        notifyUrl: `${siteUrl}/api/subscriptions/webhook`,
        returnUrl: `${siteUrl}/profil?paiement=retour&transaction=${transactionId}`,
      });
      return NextResponse.json({ payment_url: paymentUrl, transaction_id: transactionId });
    } catch (paymentError) {
      // Échec de création : retirer la commande en attente pour ne rien laisser d'orphelin.
      await admin.from("subscriptions").delete().eq("provider_reference", transactionId);
      const message = paymentError instanceof Error ? paymentError.message : "Création du paiement impossible.";
      return NextResponse.json({ error: `Paiement impossible : ${message}` }, { status: 502 });
    }
  } catch {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
}

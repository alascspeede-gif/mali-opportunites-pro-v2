import { createClient } from "@supabase/supabase-js";
import { checkPayment } from "@/lib/cinetpay";

export type ActivationResult = {
  activated: boolean;
  status: string;
  message: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Active un abonnement après vérification DIRECTE auprès du prestataire.
// Sûr d'être appelé depuis la notification serveur ou le retour utilisateur :
// dans les deux cas, seul le résultat de checkPayment() (clé marchand côté
// serveur) décide — jamais les données envoyées par le navigateur.
export async function activatePaidSubscription(transactionId: string): Promise<ActivationResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return { activated: false, status: "unavailable", message: "Le paiement n'est pas encore activé sur ce serveur." };
  }

  const payment = await checkPayment(transactionId);
  const status = typeof payment.status === "string" ? payment.status.toUpperCase() : "";
  if (status !== "COMPLETED") {
    return { activated: false, status: status || "INCONNU", message: `Paiement non finalisé (statut : ${status || "inconnu"}).` };
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: pending } = await supabase
    .from("subscriptions")
    .select("id,user_id,plan,amount_xof")
    .eq("provider_reference", transactionId)
    .eq("status", "pending")
    .maybeSingle();

  if (!pending) {
    // Déjà traité (webhook et retour utilisateur peuvent se suivre) : idempotent.
    return { activated: true, status, message: "Ce paiement est déjà pris en compte." };
  }

  // Garde supplémentaire : le montant encaissé doit correspondre à la commande.
  const paidAmount = Number(payment.amount);
  if (paidAmount && pending.amount_xof && paidAmount !== pending.amount_xof) {
    return { activated: false, status, message: "Le montant encaissé ne correspond pas à la commande. Contactez l'administrateur." };
  }

  const now = new Date();
  const endsAt = new Date(now.getTime() + 30 * DAY_MS);

  // Un seul abonnement actif par utilisateur : les précédents passent en expiré.
  await supabase.from("subscriptions").update({ status: "expired" }).eq("user_id", pending.user_id).eq("status", "active");
  const { error } = await supabase
    .from("subscriptions")
    .update({
      status: "active",
      starts_at: now.toISOString(),
      ends_at: endsAt.toISOString(),
      provider: "cinetpay",
    })
    .eq("id", pending.id);

  if (error) {
    return { activated: false, status, message: "Confirmation enregistrée mais activation impossible pour le moment. Contactez l'administrateur." };
  }
  return { activated: true, status, message: "Paiement confirmé : votre abonnement est actif pour 30 jours." };
}

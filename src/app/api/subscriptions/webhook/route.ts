import { NextResponse } from "next/server";
import { activatePaidSubscription } from "@/lib/subscriptions";
import { rateLimit, clientIp } from "@/lib/rate-limit";

// Notification serveur du prestataire (notify_url). Le corps reçu n'est jamais
// cru sur parole : on extrait l'identifiant de transaction, puis l'activation
// repose exclusivement sur la vérification directe auprès de CinetPay avec la
// clé marchand. Sans paiement réellement complété chez le prestataire, rien
// ne s'active — une notification forgée ne sert à rien. Sans paiement réellement complété chez le prestataire, rien ne s'active.

function extractTransactionId(source: Record<string, unknown>): string | null {
  const candidates = ["transaction_id", "cip_transaction_id", "token_transaction_id"];
  for (const key of candidates) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 64);
  }
  return null;
}

async function handle(request: Request): Promise<NextResponse> {
  try {
    if (rateLimit(`webhook:${clientIp(request)}`, 60)) {
      return NextResponse.json({ error: "Trop de notifications." }, { status: 429 });
    }

    let transactionId: string | null = null;
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = await request.json().catch(() => ({}) as Record<string, unknown>);
      transactionId = extractTransactionId(body as Record<string, unknown>);
    } else {
      const form = await request.formData().catch(() => null);
      if (form) {
        const entries: Record<string, unknown> = {};
        for (const [key, value] of form.entries()) entries[key] = value.toString();
        transactionId = extractTransactionId(entries);
      }
    }

    if (!transactionId) {
      // Notification non exploitable : répondre 200 pour éviter les rejets
      // en boucle du prestataire, sans rien faire.
      return NextResponse.json({ received: true });
    }

    const result = await activatePaidSubscription(transactionId);
    // 200 dans tous les cas où le traitement est terminé (échec de paiement
    // inclus) : la notification a été traitée, inutile de la rejouer.
    return NextResponse.json({ received: true, status: result.status, activated: result.activated });
  } catch {
    return NextResponse.json({ received: true, error: "Traitement impossible pour le moment." }, { status: 200 });
  }
}

export const POST = handle;
export const GET = handle;

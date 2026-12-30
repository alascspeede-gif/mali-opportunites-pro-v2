// Client CinetPay (API Checkout v2) — paiement Mobile Money au Mali.
// Les clés restent strictement côté serveur (jamais NEXT_PUBLIC_, jamais dans le dépôt).
// Documentation : developers.cinetpay.com

const CHECKOUT_URL = "https://api-checkout.cinetpay.com/v2/payment";
const CHECK_URL = "https://api-checkout.cinetpay.com/v2/payment/check";

export function cinetpayConfig() {
  const apikey = process.env.CINETPAY_APIKEY;
  const siteId = process.env.CINETPAY_SITE_ID;
  if (!apikey || !siteId) return null;
  return { apikey, siteId };
}

export type CinetPayCheckResult = {
  status?: string;
  amount?: number | string;
  currency?: string;
  [key: string]: unknown;
};

// Crée un paiement et renvoie l'URL de paiement hébergée par CinetPay.
export async function initiatePayment(params: {
  transactionId: string;
  amount: number;
  description: string;
  notifyUrl: string;
  returnUrl: string;
}): Promise<string> {
  const config = cinetpayConfig();
  if (!config) throw new Error("Paiement non configuré.");

  const body = new URLSearchParams({
    apikey: config.apikey,
    site_id: config.siteId,
    transaction_id: params.transactionId,
    amount: String(params.amount),
    currency: "XOF",
    description: params.description,
    channels: "MOBILE_MONEY",
    notify_url: params.notifyUrl,
    return_url: params.returnUrl,
  });

  const response = await fetch(CHECKOUT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  });
  const result = (await response.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
    data?: { payment_url?: string };
  };
  const paymentUrl = result.data?.payment_url;
  if (!response.ok || !paymentUrl) {
    throw new Error(result.message || "Création du paiement refusée par le prestataire.");
  }
  return paymentUrl;
}

// Interroge le prestataire sur l'état réel d'une transaction.
// Seule cette réponse fait foi : ni le retour navigateur ni la notification
// entrante ne sont considérés comme une preuve de paiement.
export async function checkPayment(transactionId: string): Promise<CinetPayCheckResult> {
  const config = cinetpayConfig();
  if (!config) throw new Error("Paiement non configuré.");

  const body = new URLSearchParams({
    apikey: config.apikey,
    site_id: config.siteId,
    transaction_id: transactionId,
  });
  const response = await fetch(CHECK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  });
  const result = (await response.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
    data?: CinetPayCheckResult;
  };
  if (!response.ok || !result.data) {
    throw new Error(result.message || "Vérification du paiement impossible auprès du prestataire.");
  }
  return result.data;
}

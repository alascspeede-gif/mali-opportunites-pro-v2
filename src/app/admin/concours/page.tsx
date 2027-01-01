"use client";

import { useCallback, useEffect, useState } from "react";

type Purchase = {
  id: string; status: string; transaction_ref: string;
  created_at: string; validated_at: string | null;
  pack: { title: string; slug: string; price_fcfa: number } | null;
  user: { full_name: string | null } | null;
};

export default function AdminConcoursPage() {
  const [items, setItems] = useState<Purchase[]>([]);
  const [message, setMessage] = useState("Chargement des paiements…");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/concours", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error || "Accès refusé."); return; }
      setItems(result.purchases ?? []);
      setMessage("");
    } catch {
      setMessage("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function decide(id: string, action: "validate" | "reject") {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/concours", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) setMessage(result.error || "Action impossible.");
      else { setMessage(result.message || "Fait."); await load(); }
    } catch {
      setMessage("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    } finally { setBusy(false); }
  }

  const statusColor: Record<string, string> = { pending: "#7a5d00", active: "#176b3a", rejected: "#b3261e" };
  const statusLabel: Record<string, string> = { pending: "À vérifier", active: "Accès actif", rejected: "Rejeté" };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/admin" style={{ color: "#176b9a", textDecoration: "none" }}>← Administration</a>
      <h1 style={{ fontSize: 27, margin: "16px 0 4px" }}>Paiements des packs concours</h1>
      <p style={{ color: "#667788", marginTop: 0, marginBottom: 20 }}>
        Vérifiez chaque transaction dans votre application Orange Money, puis validez en un clic.
      </p>

      {message && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{message}</p>}

      <div style={{ display: "grid", gap: 12 }}>
        {items.map((item) => (
          <article key={item.id} style={{ border: item.status === "pending" ? "2px solid #f0b429" : "1px solid #e0e6eb", borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <b>{item.pack?.title ?? "Pack supprimé"}</b> — {item.pack?.price_fcfa?.toLocaleString("fr-FR") ?? "?"} FCFA
                <div style={{ color: "#687887", fontSize: 13.5, marginTop: 2 }}>
                  {item.user?.full_name || "Membre"} · réf. <code style={{ background: "#f1f5f8", padding: "2px 6px", borderRadius: 6 }}>{item.transaction_ref}</code>
                  {" "}· {new Date(item.created_at).toLocaleString("fr-FR")}
                </div>
                <span style={{ display: "inline-block", marginTop: 6, background: item.status === "pending" ? "#fff3cd" : item.status === "active" ? "#d9f0e2" : "#fdeceb", color: statusColor[item.status], fontWeight: 700, fontSize: 12.5, padding: "3px 10px", borderRadius: 999 }}>
                  {statusLabel[item.status]}
                </span>
              </div>
              {item.status === "pending" && (
                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <button disabled={busy} onClick={() => void decide(item.id, "validate")} style={{ background: "#1c7a3d", color: "white", border: 0, borderRadius: 8, padding: "10px 16px", fontWeight: 700, cursor: "pointer" }}>✓ Valider</button>
                  <button disabled={busy} onClick={() => void decide(item.id, "reject")} style={{ background: "white", color: "#b3261e", border: "1px solid #d8b4bb", borderRadius: 8, padding: "10px 16px", fontWeight: 700, cursor: "pointer" }}>Rejeter</button>
                </div>
              )}
            </div>
          </article>
        ))}
        {items.length === 0 && !message && (
          <div style={{ border: "1px dashed #ccd5dd", borderRadius: 12, padding: 22, color: "#667788" }}>
            Aucun paiement pour le moment. Les demandes d&apos;achat apparaîtront ici dès qu&apos;un membre paie par Orange Money.
          </div>
        )}
      </div>
    </main>
  );
}

"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Promotion = {
  id: string;
  opportunity_id: string;
  starts_at: string;
  ends_at: string;
  price_fcfa: number | null;
  status: string;
  opportunities: { title: string; organization: string } | null;
};

type OpportunityOption = { id: string; title: string; organization: string; status: string };

export default function SponsorisationsPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityOption[]>([]);
  const [form, setForm] = useState({ opportunity_id: "", days: "7", price_fcfa: "" });
  const [message, setMessage] = useState("Chargement des sponsorisations...");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [promosResponse, oppsResponse] = await Promise.all([
        fetch("/api/admin/promotions", { cache: "no-store" }),
        fetch("/api/admin/opportunities", { cache: "no-store" }),
      ]);
      const promos = await promosResponse.json();
      const opps = await oppsResponse.json();
      if (!promosResponse.ok) { setMessage(promos.error || "Accès refusé."); return; }
      setPromotions(promos.promotions ?? []);
      if (oppsResponse.ok) {
        setOpportunities((opps.opportunities ?? []).filter((o: OpportunityOption) => o.status === "published"));
      }
      setMessage("");
    } catch {
      setMessage("Impossible de joindre le serveur.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunity_id: form.opportunity_id,
          days: Number(form.days),
          price_fcfa: form.price_fcfa ? Number(form.price_fcfa) : null,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setMessage(result.error || "Enregistrement impossible."); return; }
      setMessage(result.message || "Sponsorisation créée.");
      setForm({ opportunity_id: "", days: "7", price_fcfa: "" });
      await load();
    } catch {
      setMessage("Impossible de joindre le serveur.");
    } finally { setBusy(false); }
  }

  async function cancel(id: string) {
    if (!window.confirm("Annuler cette sponsorisation ?")) return;
    try {
      const response = await fetch("/api/admin/promotions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) setMessage(result.error || "Annulation impossible.");
      else { setMessage(result.message || "Sponsorisation annulée."); await load(); }
    } catch {
      setMessage("Impossible de joindre le serveur.");
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const expired = (p: Promotion) => p.status === "active" && p.ends_at < today;

  const inputStyle = { width: "100%", padding: "12px", border: "1px solid #d8e0e7", borderRadius: "8px", font: "inherit", boxSizing: "border-box" as const };
  const labelStyle = { display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 as const, color: "#34495e" };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/admin" style={{ color: "#176b9a", textDecoration: "none" }}>← Annonces</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Annonces sponsorisées</h1>
      <p style={{ color: "#667788", marginTop: 0 }}>
        Les annonces sponsorisées apparaissent en tête des résultats avec un badge
        « Sponsorisé » bien visible, clairement distinguées des annonces ordinaires.
        Elles s'arrêtent automatiquement à leur date de fin.
      </p>
      {message && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{message}</p>}

      <form onSubmit={save} style={{ display: "grid", gap: 14, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "22px 0" }}>
        <h2 style={{ margin: 0, fontSize: 19 }}>Sponsoriser une annonce</h2>
        <label style={labelStyle}>Annonce à mettre en avant
          <select style={inputStyle} required value={form.opportunity_id} onChange={(e) => setForm((f) => ({ ...f, opportunity_id: e.target.value }))}>
            <option value="">— Choisir une annonce publiée —</option>
            {opportunities.map((o) => <option key={o.id} value={o.id}>{o.title} — {o.organization}</option>)}
          </select>
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label style={labelStyle}>Durée (jours, 1 à 90)<input style={inputStyle} required type="number" min="1" max="90" value={form.days} onChange={(e) => setForm((f) => ({ ...f, days: e.target.value }))} /></label>
          <label style={labelStyle}>Prix payé (FCFA, suivi)<input style={inputStyle} type="number" min="0" value={form.price_fcfa} onChange={(e) => setForm((f) => ({ ...f, price_fcfa: e.target.value }))} placeholder="Facultatif" /></label>
        </div>
        <div><button disabled={busy} style={{ padding: "12px 18px", background: "#123c5a", color: "white", border: 0, borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>{busy ? "Enregistrement..." : "Activer la sponsorisation"}</button></div>
      </form>

      <h2 style={{ fontSize: 20 }}>Sponsorisations ({promotions.length})</h2>
      <div style={{ display: "grid", gap: 10 }}>
        {promotions.map((p) => (
          <article key={p.id} style={{ border: "1px solid #e0e6eb", borderRadius: 10, padding: 15 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <b>{p.opportunities?.title ?? "Annonce supprimée"}</b>
                <div style={{ color: "#687887", fontSize: 13 }}>
                  {p.opportunities?.organization ?? ""} · {expired(p) ? "expirée (dates passées)" : p.status} · du {p.starts_at} au {p.ends_at}{p.price_fcfa ? ` · ${p.price_fcfa} FCFA` : ""}
                </div>
              </div>
              <div>
                {p.status === "active" && !expired(p) && <button onClick={() => void cancel(p.id)} style={{ padding: "8px 12px" }}>Annuler</button>}
              </div>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

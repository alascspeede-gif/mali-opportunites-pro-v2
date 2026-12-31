"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Campaign = {
  id: string;
  title: string;
  advertiser_name: string;
  image_url: string | null;
  link_url: string;
  placement: string;
  starts_at: string;
  ends_at: string;
  price_fcfa: number | null;
  impressions: number;
  clicks: number;
  status: string;
  created_at: string;
};

const PLACEMENT_LABELS: Record<string, string> = {
  home_top: "Accueil — haut de page",
  home_mid: "Accueil — milieu de page",
  category: "Catégories (réservé)",
  footer: "Pied de page (réservé)",
};

const emptyForm = { title: "", advertiser_name: "", image_url: "", link_url: "", placement: "home_top", starts_at: "", ends_at: "", price_fcfa: "" };

export default function CampagnesPage() {
  const [items, setItems] = useState<Campaign[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("Chargement des campagnes...");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/campaigns", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error || "Accès refusé."); return; }
      setItems(result.campaigns ?? []);
      setMessage("");
    } catch {
      setMessage("Impossible de joindre le serveur.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function change(field: keyof typeof emptyForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          price_fcfa: form.price_fcfa ? Number(form.price_fcfa) : null,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setMessage(result.error || "Enregistrement impossible."); return; }
      setMessage(result.message || "Campagne créée.");
      setForm(emptyForm);
      await load();
    } catch {
      setMessage("Impossible de joindre le serveur.");
    } finally { setBusy(false); }
  }

  async function decide(id: string, action: "activate" | "cancel") {
    if (action === "cancel" && !window.confirm("Annuler cette campagne publicitaire ?")) return;
    try {
      const response = await fetch("/api/admin/campaigns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) setMessage(result.error || "Action impossible.");
      else { setMessage(result.message || "Campagne mise à jour."); await load(); }
    } catch {
      setMessage("Impossible de joindre le serveur.");
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const expired = (c: Campaign) => c.status === "active" && c.ends_at < today;
  const displayStatus = (c: Campaign) =>
    expired(c) ? "expirée (dates passées)" : c.status;

  const inputStyle = { width: "100%", padding: "12px", border: "1px solid #d8e0e7", borderRadius: "8px", font: "inherit", boxSizing: "border-box" as const };
  const labelStyle = { display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 as const, color: "#34495e" };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/admin" style={{ color: "#176b9a", textDecoration: "none" }}>← Annonces</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Campagnes publicitaires</h1>
      <p style={{ color: "#667788", marginTop: 0 }}>
        Bannières des entreprises, ONG, écoles et partenaires. Les campagnes s'affichent
        automatiquement entre leurs dates d'activation — l'expiration est automatique.
      </p>
      {message && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{message}</p>}

      <form onSubmit={save} style={{ display: "grid", gap: 14, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "22px 0" }}>
        <h2 style={{ margin: 0, fontSize: 19 }}>Nouvelle campagne</h2>
        <label style={labelStyle}>Nom de la campagne<input style={inputStyle} required value={form.title} onChange={(e) => change("title", e.target.value)} placeholder="Recrutement XYZ 2027" /></label>
        <label style={labelStyle}>Annonceur (nom affiché)<input style={inputStyle} required value={form.advertiser_name} onChange={(e) => change("advertiser_name", e.target.value)} placeholder="Entreprise, ONG, école..." /></label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label style={labelStyle}>Lien de destination<input style={inputStyle} required type="url" value={form.link_url} onChange={(e) => change("link_url", e.target.value)} placeholder="https://..." /></label>
          <label style={labelStyle}>Emplacement<select style={inputStyle} value={form.placement} onChange={(e) => change("placement", e.target.value)}>{Object.entries(PLACEMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
        <label style={labelStyle}>Image de bannière (adresse web, facultative)<input style={inputStyle} type="url" value={form.image_url} onChange={(e) => change("image_url", e.target.value)} placeholder="https://.../banniere.png" /></label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
          <label style={labelStyle}>Début<input style={inputStyle} required type="date" value={form.starts_at} onChange={(e) => change("starts_at", e.target.value)} /></label>
          <label style={labelStyle}>Fin<input style={inputStyle} required type="date" value={form.ends_at} onChange={(e) => change("ends_at", e.target.value)} /></label>
          <label style={labelStyle}>Prix payé (FCFA, suivi)<input style={inputStyle} type="number" min="0" value={form.price_fcfa} onChange={(e) => change("price_fcfa", e.target.value)} placeholder="Facultatif" /></label>
        </div>
        <div><button disabled={busy} style={{ padding: "12px 18px", background: "#123c5a", color: "white", border: 0, borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>{busy ? "Enregistrement..." : "Créer la campagne"}</button></div>
      </form>

      <h2 style={{ fontSize: 20 }}>Campagnes ({items.length})</h2>
      <div style={{ display: "grid", gap: 10 }}>
        {items.map((c) => (
          <article key={c.id} style={{ border: "1px solid #e0e6eb", borderRadius: 10, padding: 15 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <b>{c.title}</b>
                <div style={{ color: "#687887", fontSize: 13 }}>
                  {c.advertiser_name} · {PLACEMENT_LABELS[c.placement] ?? c.placement} · {displayStatus(c)}
                </div>
                <div style={{ color: "#687887", fontSize: 13 }}>
                  Du {c.starts_at} au {c.ends_at}{c.price_fcfa ? ` · ${c.price_fcfa} FCFA` : ""} · {c.impressions} affichages · {c.clicks} clics
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {c.status !== "active" && <button onClick={() => void decide(c.id, "activate")} style={{ padding: "8px 12px" }}>Réactiver</button>}
                {c.status === "active" && !expired(c) && <button onClick={() => void decide(c.id, "cancel")} style={{ padding: "8px 12px" }}>Annuler</button>}
              </div>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

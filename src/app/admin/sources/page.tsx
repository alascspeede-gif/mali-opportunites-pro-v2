"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Source = {
  id: string; name: string; source_url: string; feed_url: string | null;
  source_type: "api" | "rss" | "manual_review";
  publication_mode: "auto" | "review"; is_active: boolean;
  terms_reviewed_at: string | null;
};

const initial = { name: "", source_url: "", feed_url: "", source_type: "manual_review" };

export default function AdminSourcesPage() {
  const [sources, setSources] = useState<Source[]>([]);
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState("Chargement des sources...");
  const [busy, setBusy] = useState(false);\n  const [collecting, setCollecting] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/ingestion/sources", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error || "Accès refusé."); return; }
      setSources(result.sources ?? []);
      setMessage(result.sources?.length ? "" : "Aucune source enregistrée pour le moment.");
    } catch { setMessage("Impossible de joindre le serveur."); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    const response = await fetch("/api/admin/ingestion/sources", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, feed_url: form.feed_url || null }),
    });
    const result = await response.json();
    setBusy(false);
    if (!response.ok) { setMessage(result.error || "Enregistrement impossible."); return; }
    setMessage(result.message || "Source enregistrée.");
    setForm(initial);
    await load();
  }

  async function addReliefWeb() {
    setBusy(true); setMessage("");
    const response = await fetch("/api/admin/ingestion/sources", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "ReliefWeb", source_url: "https://reliefweb.int", feed_url: "https://api.reliefweb.int/v2/jobs", source_type: "api" }),
    });
    const result = await response.json();
    setBusy(false);
    setMessage(result.message || result.error || "Opération terminée.");
    await load();
  }

  async function collectReliefWeb() {
    if (!window.confirm("Lancer une récupération des offres ReliefWeb portant explicitement le code pays Mali ? Elles seront ajoutées à la file de validation, sans publication automatique.")) return;
    setCollecting(true); setMessage("");
    const response = await fetch("/api/admin/ingestion/reliefweb", { method: "POST" });
    const result = await response.json();
    setCollecting(false);
    setMessage(result.message ? `${result.message} Reçues : ${result.received}, ajoutées : ${result.added}, ignorées : ${result.skipped}.` : result.error || "Collecte impossible.");
  }

  async function action(id: string, actionName: string) {
    const labels: Record<string, string> = {
      confirm_terms: "Confirmer que tu as vérifié les conditions officielles de réutilisation de cette source ?",
      activate_review: "Activer cette source en mode validation manuelle ?",
      activate_auto: "Activer la publication automatique ? Cette option exige une autorisation vérifiée.",
      deactivate: "Désactiver cette source ?",
    };
    if (!window.confirm(labels[actionName] || "Confirmer cette action ?")) return;
    setBusy(true);
    const response = await fetch("/api/admin/ingestion/sources", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: actionName }),
    });
    const result = await response.json();
    setBusy(false);
    setMessage(result.message || result.error || "Opération terminée.");
    await load();
  }

  const input = { width: "100%", padding: 12, border: "1px solid #d8e0e7", borderRadius: 8, font: "inherit", boxSizing: "border-box" as const };
  const label = { display: "grid", gap: 6, fontSize: 13, fontWeight: 600 as const };
  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/admin" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour à l'administration</a>
      <h1 style={{ fontSize: 27, margin: "18px 0 6px" }}>Sources d'annonces</h1>
      <p style={{ color: "#667788" }}>Enregistrez les sites officiels. Toute nouvelle source reste inactive jusqu'à vérification de ses droits d'utilisation.</p>
      {message && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{message}</p>}
      <form onSubmit={submit} style={{ display: "grid", gap: 12, background: "#f7f9fb", padding: 18, borderRadius: 12, margin: "20px 0" }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Ajouter une source</h2>\n        <button type="button" disabled={busy} onClick={() => void addReliefWeb()} style={{ justifySelf: "start", padding: "9px 12px" }}>Ajouter la source officielle ReliefWeb</button>
        <label style={label}>Nom du site ou de l'organisation<input required style={input} value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} placeholder="Ex. ReliefWeb" /></label>
        <label style={label}>Adresse du site officiel (HTTPS)<input required type="url" style={input} value={form.source_url} onChange={e => setForm(v => ({ ...v, source_url: e.target.value }))} placeholder="https://..." /></label>
        <label style={label}>Type de source<select style={input} value={form.source_type} onChange={e => setForm(v => ({ ...v, source_type: e.target.value }))}>
          <option value="manual_review">À vérifier manuellement</option><option value="rss">Flux RSS officiel</option><option value="api">API officielle</option>
        </select></label>
        {form.source_type !== "manual_review" && <label style={label}>Adresse du flux/API officiel HTTPS<input required type="url" style={input} value={form.feed_url} onChange={e => setForm(v => ({ ...v, feed_url: e.target.value }))} placeholder="https://..." /></label>}
        <button disabled={busy} style={{ background: "#123c5a", color: "white", border: 0, borderRadius: 8, padding: 12, fontWeight: 700 }}>{busy ? "Enregistrement..." : "Enregistrer la source"}</button>
        <small style={{ color: "#667788" }}>La source sera enregistrée inactive, en validation manuelle. Aucun contenu ne sera récupéré ni publié à ce stade.</small>
      </form>
      <h2 style={{ fontSize: 20 }}>Sources enregistrées ({sources.length})</h2>\n      <button disabled={collecting} onClick={() => void collectReliefWeb()} style={{ margin: "10px 0 16px", background: "#123c5a", color: "white", border: 0, borderRadius: 8, padding: "11px 15px", fontWeight: 700 }}>{collecting ? "Récupération en cours..." : "Récupérer les annonces ReliefWeb (validation manuelle)"}</button>
      <div style={{ display: "grid", gap: 12 }}>
        {sources.map(source => <article key={source.id} style={{ border: "1px solid #dce4ea", borderRadius: 12, padding: 15 }}>
          <b>{source.name}</b>
          <p style={{ color: "#667788", fontSize: 13, overflowWrap: "anywhere" }}>{source.source_url}</p>
          {source.feed_url && <p style={{ color: "#667788", fontSize: 13, overflowWrap: "anywhere" }}>Flux : {source.feed_url}</p>}
          <p style={{ fontSize: 13 }}>Type : {source.source_type === "manual_review" ? "Manuel" : source.source_type.toUpperCase()} · Mode : {source.publication_mode === "auto" ? "Automatique" : "Validation manuelle"} · État : {source.is_active ? "Active" : "Inactive"}</p>
          <p style={{ fontSize: 13, color: source.terms_reviewed_at ? "#176b45" : "#9a5b18" }}>{source.terms_reviewed_at ? "Conditions marquées comme vérifiées" : "Conditions de réutilisation non confirmées"}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {!source.terms_reviewed_at && <button disabled={busy} onClick={() => void action(source.id, "confirm_terms")} style={{ padding: "9px 11px" }}>Confirmer les conditions vérifiées</button>}
            {!source.is_active && <button disabled={busy} onClick={() => void action(source.id, "activate_review")} style={{ padding: "9px 11px" }}>Activer en validation manuelle</button>}
            {source.is_active && source.publication_mode !== "auto" && source.terms_reviewed_at && <button disabled={busy} onClick={() => void action(source.id, "activate_auto")} style={{ padding: "9px 11px" }}>Autoriser le mode automatique</button>}
            {source.is_active && <button disabled={busy} onClick={() => void action(source.id, "deactivate")} style={{ padding: "9px 11px", color: "#9b3030" }}>Désactiver</button>}
          </div>
        </article>)}
      </div>
      <p style={{ marginTop: 22 }}><a href="/admin/imports" style={{ color: "#176b9a" }}>Voir les annonces à vérifier →</a></p>
    </main>
  );
}

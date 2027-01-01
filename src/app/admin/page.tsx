"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Opportunity = {
  id: string; title: string; organization: string; category: string; location: string;
  description: string; source_url: string; deadline: string | null; status: string;
};

const emptyForm = { title: "", organization: "", category: "Emploi", location: "", deadline: "", description: "", source_url: "" };
const CATEGORIES = ["Emploi", "Stage", "Bourse", "Formation", "Concours"];

export default function AdminPage() {
  const [items, setItems] = useState<Opportunity[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("Chargement de l'espace administrateur...");
  const [busy, setBusy] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [importUrl, setImportUrl] = useState("");
  const [importBusy, setImportBusy] = useState(false);

  const STATS_LABELS: Record<string, string> = {
    opportunites_publiees: "Annonces publiées",
    opportunites_brouillons: "Brouillons",
    opportunites_archivees: "Annonces archivées",
    opportunites_expirees: "Expirées",
    profils: "Comptes utilisateurs",
    newsletter_actifs: "Abonnés newsletter (actifs)",
    newsletter_total: "Abonnés newsletter (total)",
    abonnements_actifs: "Abonnements actifs",
    abonnements_en_attente: "Abonnements en attente",
    campagnes_actives: "Campagnes pub actives",
    campagnes_en_attente: "Campagnes en attente",
    sponsorisations_actives: "Sponsorisations actives",
    revenu_abonnements_mois: "Revenus abonnements (mois, FCFA)",
    revenus_campagnes: "Revenus publicités (FCFA)",
    revenus_sponsorisations: "Revenus sponsorisés (FCFA)",
    pages_vues_jour: "Pages vues (aujourd'hui)",
    pages_vues_7j: "Pages vues (7 jours)",
    pages_vues_total: "Pages vues (total)",
  };

  const loadStats = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/stats", { cache: "no-store" });
      const result = await response.json();
      setStats(response.ok && result.stats ? result.stats : null);
    } catch {
      setStats(null);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/opportunities", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setAuthorized(false); setMessage(result.error || "Accès refusé."); return; }
      setAuthorized(true);
      setItems(result.opportunities ?? []);
      setMessage("");
      void loadStats();
    } catch {
      setAuthorized(false);
      setMessage("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    }
  }, [loadStats]);

  useEffect(() => { void load(); }, [load]);

  function change(field: keyof typeof emptyForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function edit(item: Opportunity) {
    setEditingId(item.id);
    setForm({ title: item.title, organization: item.organization, category: item.category, location: item.location, deadline: item.deadline ?? "", description: item.description, source_url: item.source_url });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Import rapide : collez le lien d'une offre officielle, le serveur lit la
  // page et pré-remplit le formulaire. Il ne reste qu'à vérifier et publier.
  async function importFromLink() {
    if (!importUrl.trim()) { setMessage("Collez d'abord le lien de l'offre."); return; }
    setImportBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/import-lien", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl.trim() }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.draft) {
        setMessage(result.error || "Import impossible. Remplissez le formulaire à la main.");
        return;
      }
      const draft = result.draft as Record<string, string | null>;
      setEditingId(null);
      setForm({
        title: draft.title ?? "",
        organization: draft.organization ?? "",
        category: CATEGORIES.includes(draft.category as string) ? (draft.category as string) : "Emploi",
        location: draft.location ?? "Mali",
        deadline: draft.deadline ?? "",
        description: draft.description ?? "",
        source_url: draft.source_url ?? importUrl.trim(),
      });
      setMessage("Informations extraites ✅ — vérifiez chaque champ, ajustez si besoin, puis appuyez sur Publier.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setMessage("Import impossible pour le moment. Remplissez le formulaire à la main.");
    } finally {
      setImportBusy(false);
    }
  }

  async function publishDraft(id: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/opportunities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "publish" }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) setMessage(result.error || "Publication impossible.");
      else { setMessage("Annonce publiée ✅"); await load(); }
    } catch {
      setMessage("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/opportunities", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, deadline: form.deadline || null, id: editingId }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(result.error || "Enregistrement impossible. Vérifiez votre connexion et réessayez.");
        return;
      }
      setMessage(editingId ? "Annonce mise à jour." : "Annonce publiée.");
      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch {
      setMessage("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function archive(id: string) {
    if (!window.confirm("Archiver cette annonce ? Elle ne sera plus visible du public.")) return;
    try {
      const response = await fetch("/api/admin/opportunities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "archive" }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) setMessage(result.error || "Archivage impossible.");
      else { setMessage("Annonce archivée."); await load(); }
    } catch {
      setMessage("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    }
  }

  const inputStyle = { width: "100%", padding: "12px", border: "1px solid #d8e0e7", borderRadius: "8px", font: "inherit", boxSizing: "border-box" as const };
  const labelStyle = { display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 as const, color: "#34495e" };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour au site</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Administration des annonces</h1>
      <p style={{ color: "#667788", marginTop: 0 }}>Publiez uniquement des opportunités vérifiées avec leur source officielle.</p>
      <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "10px 0 4px" }}>
        <span style={{ padding: "8px 12px", borderRadius: 8, background: "#123c5a", color: "white", fontWeight: 700, fontSize: 14 }}>Annonces</span>
        <a href="/admin/campagnes" style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #ccd5dd", textDecoration: "none", color: "#17324a", fontWeight: 600, fontSize: 14 }}>Campagnes pub</a>
        <a href="/admin/concours" style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #ccd5dd", textDecoration: "none", color: "#17324a", fontWeight: 600, fontSize: 14 }}>Paiements concours</a>
        <a href="/admin/sponsorisations" style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #ccd5dd", textDecoration: "none", color: "#17324a", fontWeight: 600, fontSize: 14 }}>Sponsorisations</a>
        <a href="/admin/parametres" style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #ccd5dd", textDecoration: "none", color: "#17324a", fontWeight: 600, fontSize: 14 }}>Paramètres</a>
      </nav>
      {message && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{message}</p>}
      {!authorized ? (
        <section style={{ border: "1px solid #d8e0e7", borderRadius: 12, padding: 20, marginTop: 20 }}>
          <h2 style={{ marginTop: 0, fontSize: 19 }}>Connexion administrateur nécessaire</h2>
          <p style={{ color: "#667788" }}>Connectez-vous d'abord sur la page d'accueil avec le compte administrateur, puis revenez sur cet espace.</p>
          <a href="/" style={{ display: "inline-block", background: "#123c5a", color: "white", borderRadius: 8, padding: "12px 18px", textDecoration: "none", fontWeight: 700 }}>Aller à la connexion</a>
        </section>
      ) : <>
      {stats && (
        <section style={{ border: "1px solid #d8e0e7", borderRadius: 12, padding: 18, marginTop: 18 }}>
          <h2 style={{ margin: "0 0 12px", fontSize: 19 }}>Vue d'ensemble</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            {Object.entries(STATS_LABELS).map(([key, label]) => (
              <div key={key} style={{ background: "#f7f9fb", borderRadius: 10, padding: "12px 14px" }}>
                <b style={{ fontSize: 22 }}>{typeof stats[key] === "number" ? stats[key] : 0}</b>
                <div style={{ color: "#667788", fontSize: 13 }}>{label}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      <form onSubmit={save} style={{ display: "grid", gap: 14, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "22px 0" }}>
        <h2 style={{ margin: 0, fontSize: 19 }}>{editingId ? "Modifier une annonce" : "Publier une annonce"}</h2>
        <div style={{ border: "1px dashed #9db8cd", borderRadius: 10, padding: 14, display: "grid", gap: 10 }}>
          <b style={{ fontSize: 14 }}>⚡ Import rapide depuis un lien</b>
          <p style={{ margin: 0, color: "#667788", fontSize: 13 }}>Collez le lien officiel de l'offre : le site lit la page et remplit le formulaire pour vous. Vérifiez, ajustez, publiez.</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input style={{ ...inputStyle, flex: "1 1 220px" }} type="url" value={importUrl} onChange={(e) => setImportUrl(e.target.value)} placeholder="https://lien-officiel-de-loffre..." />
            <button type="button" disabled={importBusy} onClick={() => void importFromLink()} style={{ background: "#176b9a", color: "white", border: 0, borderRadius: 8, padding: "12px 18px", fontWeight: 700, cursor: "pointer" }}>{importBusy ? "Lecture..." : "Extraire"}</button>
          </div>
        </div>
        <label style={labelStyle}>Intitulé<input style={inputStyle} required value={form.title} onChange={(e) => change("title", e.target.value)} /></label>
        <label style={labelStyle}>Organisation<input style={inputStyle} required value={form.organization} onChange={(e) => change("organization", e.target.value)} /></label>
        <label style={labelStyle}>Catégorie<select style={inputStyle} value={form.category} onChange={(e) => change("category", e.target.value)}>{["Emploi","Stage","Bourse","Formation","Concours"].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label style={labelStyle}>Lieu au Mali<input style={inputStyle} required value={form.location} onChange={(e) => change("location", e.target.value)} placeholder="Bamako, Sikasso, Gao..." /></label>
        <label style={labelStyle}>Date limite (facultative)<input style={inputStyle} type="date" value={form.deadline} onChange={(e) => change("deadline", e.target.value)} /></label>
        <label style={labelStyle}>Description<textarea style={{ ...inputStyle, minHeight: 110 }} required value={form.description} onChange={(e) => change("description", e.target.value)} /></label>
        <label style={labelStyle}>Lien officiel de l'annonce<input style={inputStyle} type="url" required value={form.source_url} onChange={(e) => change("source_url", e.target.value)} placeholder="https://..." /></label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button disabled={busy} style={{ background: "#123c5a", color: "white", border: 0, borderRadius: 8, padding: "12px 18px", fontWeight: 700 }}>{busy ? "Enregistrement..." : editingId ? "Enregistrer les modifications" : "Publier"}</button>
          {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} style={{ padding: "12px 18px", borderRadius: 8, border: "1px solid #ccd5dd", background: "white" }}>Annuler</button>}
        </div>
      </form>
      <h2 style={{ fontSize: 20 }}>Annonces ({items.length})</h2>
      <div style={{ display: "grid", gap: 10 }}>
        {items.map((item) => <article key={item.id} style={{ border: item.status === "draft" ? "2px solid #f0b429" : "1px solid #e0e6eb", borderRadius: 10, padding: 15 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <b>{item.title}</b>
              {item.status === "draft" && <span style={{ marginLeft: 8, background: "#fff3cd", color: "#7a5d00", fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 999 }}>À valider</span>}
              <div style={{ color: "#687887", fontSize: 13 }}>{item.organization} · {item.category} · {item.location} · {item.status}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {item.status === "draft" && <button disabled={busy} onClick={() => void publishDraft(item.id)} style={{ padding: "8px 12px", background: "#1c7a3d", color: "white", border: 0, borderRadius: 6, fontWeight: 700, cursor: "pointer" }}>Publier</button>}
              <button onClick={() => edit(item)} style={{ padding: "8px 12px" }}>Modifier</button>
              {item.status !== "archived" && <button onClick={() => void archive(item.id)} style={{ padding: "8px 12px" }}>Archiver</button>}
            </div>
          </div>
        </article>)}
      </div>
      </>}
    </main>
  );
}

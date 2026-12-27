"use client";

import { useCallback, useEffect, useState } from "react";

type Candidate = {
  id: string;
  title: string;
  organization: string | null;
  category: string | null;
  location: string | null;
  description: string | null;
  source_url: string;
  deadline: string | null;
  fetched_at: string;
  ingestion_sources?: { name?: string; publication_mode?: string } | null;
};

export default function AdminImportsPage() {
  const [items, setItems] = useState<Candidate[]>([]);
  const [message, setMessage] = useState("Chargement des annonces à vérifier...");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/ingestion", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error || "Accès refusé."); return; }
      setItems(result.candidates ?? []);
      setMessage(result.candidates?.length ? "" : "Aucune annonce en attente de vérification.");
    } catch {
      setMessage("Impossible de joindre le serveur. Réessayez.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function decide(id: string, action: "approve" | "reject") {
    const item = items.find((entry) => entry.id === id);
    if (!item) return;
    if (action === "reject" && !window.confirm("Écarter définitivement cette annonce importée ?")) return;
    if (action === "approve" && !window.confirm("Publier cette annonce sur le site après vérification des informations et du lien officiel ?")) return;
    setBusyId(id);
    setMessage("");
    const response = await fetch("/api/admin/ingestion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action === "approve" ? {
        id, action, title: item.title, organization: item.organization ?? "",
        category: item.category ?? "", location: item.location ?? "",
        description: item.description ?? "", source_url: item.source_url, deadline: item.deadline,
      } : { id, action }),
    });
    const result = await response.json();
    setBusyId(null);
    if (!response.ok) { setMessage(result.error || "Opération impossible."); return; }
    setMessage(result.message || "Opération terminée.");
    await load();
  }

  const field: React.CSSProperties = { color: "#667788", fontSize: 13, margin: "5px 0" };
  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/admin" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour à l'administration</a>
      <h1 style={{ fontSize: 27, margin: "18px 0 6px" }}>Annonces importées à vérifier</h1>
      <p style={{ color: "#667788", marginTop: 0 }}>Vérifiez chaque source, le lieu au Mali, la date limite et les informations avant toute publication.</p>
      {message && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{message}</p>}
      <div style={{ display: "grid", gap: 14 }}>
        {items.map((item) => (
          <article key={item.id} style={{ border: "1px solid #dce4ea", borderRadius: 12, padding: 16 }}>
            <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{item.title}</h2>
            <p style={field}>Source : {item.ingestion_sources?.name || "Source non précisée"} · Reçue le {new Date(item.fetched_at).toLocaleDateString("fr-FR")}</p>
            <p style={field}>Organisation : {item.organization || "À compléter"} · Catégorie : {item.category || "À vérifier"}</p>
            <p style={field}>Lieu : {item.location || "À vérifier"} · Date limite : {item.deadline || "Non précisée"}</p>
            <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{item.description || "Aucune description fournie."}</p>
            <p><a href={item.source_url} target="_blank" rel="noreferrer" style={{ color: "#176b9a", overflowWrap: "anywhere" }}>Ouvrir l'annonce originale ↗</a></p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button disabled={busyId === item.id} onClick={() => void decide(item.id, "approve")} style={{ background: "#176b45", color: "white", border: 0, borderRadius: 8, padding: "10px 14px", fontWeight: 700 }}>
                {busyId === item.id ? "Traitement..." : "Vérifiée : publier"}
              </button>
              <button disabled={busyId === item.id} onClick={() => void decide(item.id, "reject")} style={{ background: "white", color: "#9b3030", border: "1px solid #d7b8b8", borderRadius: 8, padding: "10px 14px" }}>Écarter</button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

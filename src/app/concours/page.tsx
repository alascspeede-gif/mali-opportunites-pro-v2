"use client";

import { useEffect, useState } from "react";

type Pack = {
  id: string; slug: string; title: string; concours_name: string;
  description: string; price_fcfa: number; question_count: number; duration_minutes: number;
};

export default function ConcoursPage() {
  const [packs, setPacks] = useState<Pack[]>([]);
  const [owned, setOwned] = useState<string[]>([]);
  const [status, setStatus] = useState("Chargement des packs de préparation…");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/concours", { cache: "no-store" });
        const result = await response.json();
        if (!active) return;
        if (!response.ok) { setStatus(result.error || "Chargement impossible."); return; }
        setPacks(result.packs ?? []);
        setOwned(result.owned ?? []);
        setStatus("");
      } catch {
        if (active) setStatus("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
      }
    })();
    return () => { active = false; };
  }, []);

  const cardStyle = { border: "1px solid #e0e6eb", borderRadius: 14, padding: 22, background: "#f7f9fb", display: "grid", gap: 10 } as const;

  return (
    <main style={{ maxWidth: 860, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour au site</a>
      <h1 style={{ fontSize: 30, margin: "18px 0 6px" }}>Préparation aux concours</h1>
      <p style={{ color: "#667788", marginTop: 0, marginBottom: 24 }}>
        Entraînez-vous avec des quiz chronométrés, répondez et apprenez : chaque réponse est expliquée.
        Testez gratuitement les premières questions avant d&apos;acheter.
      </p>

      {status && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{status}</p>}

      <div style={{ display: "grid", gap: 16 }}>
        {packs.map((pack) => (
          <article key={pack.id} style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>{pack.title}</h2>
              {owned.includes(pack.id)
                ? <span style={{ background: "#d9f0e2", color: "#176b3a", fontWeight: 700, fontSize: 13, padding: "4px 12px", borderRadius: 999 }}>✓ Déjà acheté</span>
                : <span style={{ background: "#fff3cd", color: "#7a5d00", fontWeight: 700, fontSize: 14, padding: "4px 12px", borderRadius: 999 }}>{pack.price_fcfa.toLocaleString("fr-FR")} FCFA</span>}
            </div>
            <div style={{ color: "#687887", fontSize: 14 }}>{pack.concours_name} · {pack.question_count} questions · {pack.duration_minutes} minutes</div>
            <p style={{ margin: 0, color: "#3c4c5c", fontSize: 14.5 }}>{pack.description}</p>
            <div>
              <a href={`/concours/${pack.slug}`} style={{ display: "inline-block", background: "#123c5a", color: "white", borderRadius: 8, padding: "11px 18px", textDecoration: "none", fontWeight: 700 }}>
                {owned.includes(pack.id) ? "Reprendre l'entraînement" : "Essayer gratuitement"}
              </a>
            </div>
          </article>
        ))}

        {packs.length === 0 && !status && (
          <div style={{ border: "1px dashed #ccd5dd", borderRadius: 12, padding: 22, color: "#667788" }}>
            Aucun pack n&apos;est encore disponible. D&apos;autres arrivent bientôt.
          </div>
        )}
      </div>

      <p style={{ color: "#667788", fontSize: 13, marginTop: 26 }}>
        Les questions d&apos;entraînement sont rédigées à partir des thèmes classiques des concours ; elles ne
        remplacent pas les programmes officiels publiés par les organisateurs.
      </p>
    </main>
  );
}

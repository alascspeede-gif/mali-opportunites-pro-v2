"use client";

import { useState, type FormEvent } from "react";

export default function DesabonnementNewsletterPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function unsubscribe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/newsletter/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json().catch(() => ({}));
      setMessage(result.error || result.message || "Une erreur est survenue. Réessayez.");
    } catch {
      setMessage("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const inputStyle = { width: "100%", padding: "12px", border: "1px solid #d8e0e7", borderRadius: "8px", font: "inherit", boxSizing: "border-box" as const };

  return (
    <main style={{ maxWidth: 560, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour au site</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Désabonnement de la newsletter</h1>
      <p style={{ color: "#667788", marginTop: 0 }}>
        Saisissez votre adresse e-mail : elle sera retirée de la liste de diffusion. L&apos;opération est immédiate et ne nécessite pas de connexion.
      </p>

      <form onSubmit={unsubscribe} style={{ display: "grid", gap: 14 }}>
        <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600, color: "#34495e" }}>
          Votre adresse e-mail
          <input style={inputStyle} type="email" required placeholder="vous@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button disabled={busy} style={{ padding: "12px 18px", background: "#123c5a", color: "white", border: 0, borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>
          {busy ? "Traitement…" : "Me désabonner"}
        </button>
      </form>

      {message && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8, marginTop: 16 }}>{message}</p>}
    </main>
  );
}

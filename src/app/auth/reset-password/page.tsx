"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "../../../../supabase";

export default function ResetPasswordPage() {
  const supabase = createClient();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) { setMessage("Supabase n'est pas configuré."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setMessage("Votre mot de passe a été modifié. Redirection...");
      window.setTimeout(() => { window.location.href = "/"; }, 1200);
    }
  }

  return (
    <main style={{ maxWidth: 440, margin: "12vh auto", padding: 24, fontFamily: "Arial, sans-serif", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a" }}>← Retour au site</a>
      <h1>Créer un nouveau mot de passe</h1>
      <form onSubmit={updatePassword} style={{ display: "grid", gap: 14 }}>
        <label style={{ display: "grid", gap: 8 }}>Nouveau mot de passe
          <input type="password" minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} style={{ padding: 12, border: "1px solid #ccd5dd", borderRadius: 8 }} />
        </label>
        <button disabled={busy} style={{ padding: 12, background: "#123c5a", color: "white", border: 0, borderRadius: 8 }}>{busy ? "Enregistrement..." : "Modifier le mot de passe"}</button>
      </form>
      {message && <p role="status">{message}</p>}
    </main>
  );
}

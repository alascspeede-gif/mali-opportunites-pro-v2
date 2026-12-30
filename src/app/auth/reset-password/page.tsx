"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { Eye, EyeOff } from "lucide-react";

export default function ResetPasswordPage() {
  const supabase = useMemo(() => createClient(), []);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("Vérification du lien de réinitialisation...");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function prepareRecoverySession() {
      if (!supabase) {
        if (active) setMessage("Supabase n'est pas configuré. Réessayez plus tard.");
        return;
      }

      try {
        const url = new URL(window.location.href);
        const tokenHash = url.searchParams.get("token_hash");
        const code = url.searchParams.get("code");
        const errorDescription = url.searchParams.get("error_description");

        if (errorDescription) {
          throw new Error(decodeURIComponent(errorDescription.replace(/\+/g, " ")));
        }

        // Support both Supabase email-link formats: token_hash and PKCE authorization code.
        if (tokenHash) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: "recovery",
          });
          if (error) throw error;
        } else if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }

        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (!active) return;
        if (data.session) {
          setReady(true);
          setMessage("Lien vérifié. Choisissez votre nouveau mot de passe.");
        } else {
          setReady(false);
          setMessage("Lien invalide ou expiré. Retournez à l'accueil et demandez un nouveau lien « Mot de passe oublié ? ».");
        }
      } catch (error) {
        if (!active) return;
        setReady(false);
        setMessage(error instanceof Error
          ? `Impossible de vérifier le lien : ${error.message}`
          : "Impossible de vérifier le lien. Demandez un nouveau lien de réinitialisation.");
      }
    }

    void prepareRecoverySession();
    return () => { active = false; };
  }, [supabase]);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !ready) {
      setMessage("Le lien de réinitialisation n'est pas valide. Demandez un nouveau lien.");
      return;
    }
    if (password.length < 8) {
      setMessage("Choisissez un mot de passe d'au moins 8 caractères.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMessage("Votre mot de passe a été modifié. Vous pouvez maintenant vous connecter.");
      setReady(false);
      window.setTimeout(() => { window.location.href = "/"; }, 1800);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La modification du mot de passe a échoué.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 440, margin: "12vh auto", padding: 24, fontFamily: "Arial, sans-serif", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a" }}>← Retour au site</a>
      <h1>Créer un nouveau mot de passe</h1>
      <p role="status">{message}</p>
      {ready && (
        <form onSubmit={updatePassword} style={{ display: "grid", gap: 14 }}>
          <label style={{ display: "grid", gap: 8 }}>Nouveau mot de passe
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}><input type={showPassword ? "text" : "password"} minLength={8} required autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} style={{ width: "100%", padding: 12, paddingRight: 46, border: "1px solid #ccd5dd", borderRadius: 8 }} /><button type="button" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} style={{ position: "absolute", right: 8, border: 0, background: "transparent", padding: 8, cursor: "pointer", color: "#17324a" }}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
          </label>
          <button disabled={busy} style={{ padding: 12, background: "#123c5a", color: "white", border: 0, borderRadius: 8 }}>{busy ? "Enregistrement..." : "Modifier le mot de passe"}</button>
        </form>
      )}
    </main>
  );
}

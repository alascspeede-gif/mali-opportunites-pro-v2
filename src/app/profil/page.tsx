"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { Eye, EyeOff } from "lucide-react";

const ALL_CATEGORIES = ["Emploi", "Stage", "Bourse", "Formation", "Concours"];

type SubscriptionRow = { plan: string; status: string; ends_at: string | null };

export default function ProfilePage() {
  const supabase = useMemo(() => createClient(), []);
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [status, setStatus] = useState("Chargement de votre espace…");
  const [userId, setUserId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [identityBusy, setIdentityBusy] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [prefsNote, setPrefsNote] = useState("");
  const [prefsBusy, setPrefsBusy] = useState(false);

  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);

  useEffect(() => {
    if (!supabase) { setStatus("La connexion Supabase n'est pas configurée. Réessayez plus tard."); setReady(true); return; }
    let active = true;
    const load = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (!active) return;
      if (error || !user) {
        setSignedIn(false);
        setStatus("Connectez-vous d'abord depuis la page d'accueil pour gérer votre profil.");
        setReady(true);
        return;
      }
      setSignedIn(true);
      setUserId(user.id);
      setStatus("");

      // Retour du prestataire de paiement : vérifier la transaction côté serveur.
      // (Le paramètre d'URL n'est jamais cru sur parole : seul le prestataire fait foi.)
      const params = new URLSearchParams(window.location.search);
      const transaction = params.get("transaction");
      if (params.get("paiement") === "retour" && transaction) {
        setStatus("Vérification de votre paiement en cours…");
        try {
          const response = await fetch("/api/subscriptions/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ transaction_id: transaction }),
          });
          const result = await response.json();
          setStatus(result.error || result.message || "Vérification terminée.");
        } catch {
          setStatus("Vérification du paiement impossible pour le moment. Réessayez depuis votre profil.");
        }
      }

      const { data: profile } = await supabase.from("profiles").select("full_name,phone").eq("id", user.id).single();
      if (active && profile) { setFullName(profile.full_name ?? ""); setPhone(profile.phone ?? ""); }

      const { data: prefs, error: prefsError } = await supabase
        .from("alert_preferences").select("categories,email_alerts").eq("user_id", user.id).maybeSingle();
      if (!active) return;
      if (!prefsError && prefs) {
        setSelectedCategories(prefs.categories ?? []);
        setEmailAlerts(prefs.email_alerts ?? true);
      } else if (prefsError) {
        setPrefsNote("Préférences d'alertes indisponibles pour le moment. Exécutez la migration de finalisation dans Supabase.");
      }

      const { data: subs } = await supabase
        .from("subscriptions").select("plan,status,ends_at").eq("user_id", user.id);
      if (active) setSubscriptions((subs ?? []) as SubscriptionRow[]);

      setReady(true);
    };
    void load();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) { setSignedIn(false); setUserId(null); }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [supabase]);

  async function saveIdentity(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !userId) return;
    setIdentityBusy(true);
    try {
      const { error } = await supabase.from("profiles").update({ full_name: fullName.trim(), phone: phone.trim() || null }).eq("id", userId);
      setStatus(error ? "Enregistrement impossible : " + error.message : "Vos informations ont été enregistrées.");
    } catch {
      setStatus("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    } finally { setIdentityBusy(false); }
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    if (newPassword.length < 8) { setStatus("Choisissez un mot de passe d'au moins 8 caractères."); return; }
    setPasswordBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      setStatus(error ? error.message : "Votre mot de passe a été modifié.");
      if (!error) setNewPassword("");
    } catch {
      setStatus("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    } finally { setPasswordBusy(false); }
  }

  async function savePreferences() {
    if (!supabase || !userId) return;
    setPrefsBusy(true);
    try {
      const { error } = await supabase.from("alert_preferences").upsert({
        user_id: userId,
        categories: selectedCategories,
        email_alerts: emailAlerts,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        setPrefsNote("Enregistrement impossible : " + error.message);
      } else {
        setPrefsNote("Vos préférences d'alertes sont enregistrées. Les envois commenceront avec l'activation du service e-mail.");
      }
    } catch {
      setPrefsNote("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    } finally { setPrefsBusy(false); }
  }

  function toggleCategory(category: string) {
    setSelectedCategories((current) =>
      current.includes(category) ? current.filter((item) => item !== category) : [...current, category]
    );
  }

  const inputStyle = { width: "100%", padding: "12px", border: "1px solid #d8e0e7", borderRadius: "8px", font: "inherit", boxSizing: "border-box" as const };
  const labelStyle = { display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 as const, color: "#34495e" };
  const primaryButton = { padding: "12px 18px", background: "#123c5a", color: "white", border: 0, borderRadius: 8, fontWeight: 700, cursor: "pointer" } as const;

  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour au site</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Mon profil</h1>
      <p style={{ color: "#667788", marginTop: 0 }}>Gérez vos informations, votre mot de passe et vos préférences d&apos;alertes.</p>

      {status && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{status}</p>}

      {ready && !signedIn && (
        <section style={{ border: "1px solid #d8e0e7", borderRadius: 12, padding: 20, marginTop: 20 }}>
          <h2 style={{ marginTop: 0, fontSize: 19 }}>Connexion nécessaire</h2>
          <p style={{ color: "#667788" }}>Revenez à la page d&apos;accueil, connectez-vous, puis rouvrez votre espace profil.</p>
          <a href="/" style={{ display: "inline-block", background: "#123c5a", color: "white", borderRadius: 8, padding: "12px 18px", textDecoration: "none", fontWeight: 700 }}>Aller à la connexion</a>
        </section>
      )}

      {signedIn && (
        <>
          <form onSubmit={saveIdentity} style={{ display: "grid", gap: 14, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "22px 0" }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Mes informations</h2>
            <label style={labelStyle}>Nom complet<input style={inputStyle} required value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
            <label style={labelStyle}>Téléphone<input style={inputStyle} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+223…" /></label>
            <div><button disabled={identityBusy} style={primaryButton}>{identityBusy ? "Enregistrement…" : "Enregistrer"}</button></div>
          </form>

          <form onSubmit={changePassword} style={{ display: "grid", gap: 14, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "22px 0" }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Changer mon mot de passe</h2>
            <label style={labelStyle}>Nouveau mot de passe
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input style={{ ...inputStyle, paddingRight: 46 }} type={showPassword ? "text" : "password"} minLength={8} required autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                <button type="button" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} style={{ position: "absolute", right: 8, border: 0, background: "transparent", padding: 8, cursor: "pointer", color: "#17324a" }}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
            </label>
            <div><button disabled={passwordBusy} style={primaryButton}>{passwordBusy ? "Modification…" : "Modifier le mot de passe"}</button></div>
          </form>

          <section style={{ display: "grid", gap: 14, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "22px 0" }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Mes préférences d&apos;alertes</h2>
            <p style={{ margin: 0, color: "#667788", fontSize: 14 }}>Choisissez les catégories pour lesquelles vous souhaitez être alerté par e-mail.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {ALL_CATEGORIES.map((category) => (
                <button type="button" key={category}
                  onClick={() => toggleCategory(category)}
                  style={{ padding: "8px 14px", borderRadius: 999, border: selectedCategories.includes(category) ? "1px solid #123c5a" : "1px solid #ccd5dd", background: selectedCategories.includes(category) ? "#123c5a" : "white", color: selectedCategories.includes(category) ? "white" : "#17324a", cursor: "pointer", fontWeight: 600 }}>
                  {category}
                </button>
              ))}
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
              <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} />
              Recevoir les alertes par e-mail
            </label>
            {prefsNote && <p style={{ margin: 0, color: "#667788", fontSize: 13 }}>{prefsNote}</p>}
            <div><button type="button" disabled={prefsBusy} onClick={() => void savePreferences()} style={primaryButton}>{prefsBusy ? "Enregistrement…" : "Enregistrer mes préférences"}</button></div>
          </section>

          <section style={{ display: "grid", gap: 10, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "22px 0" }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Mon abonnement</h2>
            {subscriptions.length === 0 ? (
              <p style={{ margin: 0, color: "#667788" }}>Aucun abonnement pour le moment. Les formules Essentiel (1 500 FCFA/mois) et Premium (2 500 FCFA/mois) seront activées avec l&apos;ouverture du paiement Mobile Money.</p>
            ) : (
              subscriptions.map((sub, index) => (
                <div key={index} style={{ border: "1px solid #e0e6eb", borderRadius: 10, padding: 15 }}>
                  <b>{sub.plan === "premium" ? "Premium" : "Essentiel"}</b>
                  <div style={{ color: "#687887", fontSize: 13 }}>Statut : {sub.status}{sub.ends_at ? " · jusqu'au " + new Date(sub.ends_at).toLocaleDateString("fr-FR") : ""}</div>
                </div>
              ))
            )}
          </section>

          <p style={{ color: "#667788", fontSize: 13 }}>
            Vous souhaitez supprimer votre compte et vos données ? Écrivez-nous depuis la <a href="/contact" style={{ color: "#176b9a" }}>page contact</a>.
          </p>
        </>
      )}
    </main>
  );
}

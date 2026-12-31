"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Settings = {
  adsense_client: string;
  adsense_slot_top: string;
  adsense_slot_mid: string;
  ads_txt: string;
  orange_money_number: string;
  payment_instructions: string;
};

const emptySettings: Settings = {
  adsense_client: "",
  adsense_slot_top: "",
  adsense_slot_mid: "",
  ads_txt: "",
  orange_money_number: "",
  payment_instructions: "",
};

export default function ParametresPage() {
  const [settings, setSettings] = useState<Settings>(emptySettings);
  const [message, setMessage] = useState("Chargement des paramètres...");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/settings", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error || "Accès refusé."); return; }
      setSettings({ ...emptySettings, ...result.settings });
      setMessage("");
    } catch {
      setMessage("Impossible de joindre le serveur.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function change<K extends keyof Settings>(key: K, value: string) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const result = await response.json().catch(() => ({}));
      setMessage(response.ok ? (result.message || "Paramètres enregistrés.") : (result.error || "Enregistrement impossible."));
    } catch {
      setMessage("Impossible de joindre le serveur.");
    } finally { setBusy(false); }
  }

  const inputStyle = { width: "100%", padding: "12px", border: "1px solid #d8e0e7", borderRadius: "8px", font: "inherit", boxSizing: "border-box" as const };
  const labelStyle = { display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 as const, color: "#34495e" };

  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/admin" style={{ color: "#176b9a", textDecoration: "none" }}>← Annonces</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Paramètres du site</h1>
      <p style={{ color: "#667788", marginTop: 0 }}>Revenus publicitaires et paiement — modifiables à tout moment, sans toucher au code.</p>
      {message && <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8 }}>{message}</p>}

      <form onSubmit={save} style={{ display: "grid", gap: 14 }}>
        <section style={{ display: "grid", gap: 14, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "18px 0" }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Google AdSense</h2>
          <p style={{ margin: 0, color: "#667788", fontSize: 13 }}>
            À renseigner après approbation de votre compte Google AdSense. Les publicités ne
            s'affichent qu'après validation du compte et le consentement du visiteur.
          </p>
          <label style={labelStyle}>Identifiant AdSense (ca-pub-...)<input style={inputStyle} value={settings.adsense_client} onChange={(e) => change("adsense_client", e.target.value)} placeholder="ca-pub-XXXXXXXXXXXXXXXX" /></label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <label style={labelStyle}>Bloc d'annonces — haut de page<input style={inputStyle} value={settings.adsense_slot_top} onChange={(e) => change("adsense_slot_top", e.target.value)} placeholder="1234567890" /></label>
            <label style={labelStyle}>Bloc d'annonces — milieu de page<input style={inputStyle} value={settings.adsense_slot_mid} onChange={(e) => change("adsense_slot_mid", e.target.value)} placeholder="1234567890" /></label>
          </div>
          <label style={labelStyle}>Contenu du fichier ads.txt (généré automatiquement si vide)<textarea style={{ ...inputStyle, minHeight: 80 }} value={settings.ads_txt} onChange={(e) => change("ads_txt", e.target.value)} placeholder="google.com, pub-XXXX, DIRECT, f08c47fec0942fa0" /></label>
        </section>

        <section style={{ display: "grid", gap: 14, background: "#f7f9fb", padding: 20, borderRadius: 14, margin: "18px 0" }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Paiement manuel Orange Money</h2>
          <p style={{ margin: 0, color: "#667788", fontSize: 13 }}>
            Numéro affiché aux abonnés tant que le paiement automatique n'est pas activé.
          </p>
          <label style={labelStyle}>Numéro Orange Money du service<input style={inputStyle} value={settings.orange_money_number} onChange={(e) => change("orange_money_number", e.target.value)} placeholder="+223 76 00 00 00" /></label>
          <label style={labelStyle}>Instructions personnalisées (facultatives)<textarea style={{ ...inputStyle, minHeight: 70 }} value={settings.payment_instructions} onChange={(e) => change("payment_instructions", e.target.value)} /></label>
        </section>

        <div><button disabled={busy} style={{ padding: "12px 18px", background: "#123c5a", color: "white", border: 0, borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>{busy ? "Enregistrement..." : "Enregistrer les paramètres"}</button></div>
      </form>
    </main>
  );
}

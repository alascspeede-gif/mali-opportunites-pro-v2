"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Question = {
  id: string; subject: string; question: string;
  choices: string[]; correct_index: number; explanation: string;
};
type PackInfo = {
  id?: string; slug: string; title: string; concours_name: string; description: string;
  price_fcfa: number; question_count: number; duration_minutes: number;
};
type Payload = {
  pack: PackInfo; purchased: boolean; questions: Question[];
  payment: { orange_money_number: string | null; instructions: string | null } | null;
  attempts: Array<{ score: number; total: number; created_at: string }>;
};

export default function PackPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [status, setStatus] = useState("Chargement du pack…");

  // Acheter (paiement Orange Money manuel)
  const [ref, setRef] = useState("");
  const [buyBusy, setBuyBusy] = useState(false);
  const [buyNote, setBuyNote] = useState("");

  // Quiz
  const [phase, setPhase] = useState<"intro" | "running" | "done">("intro");
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [saveNote, setSaveNote] = useState("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const slug = typeof window !== "undefined" ? window.location.pathname.split("/").pop() ?? "" : "";

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/concours/${slug}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setStatus(result.error || "Pack introuvable."); return; }
      setData(result);
      setStatus("");
    } catch {
      setStatus("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    }
  }, [slug]);

  useEffect(() => { if (slug) void load(); }, [slug, load]);

  const finish = useCallback((finalScore: number) => {
    setPhase("done");
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    const payload = data;
    if (!payload?.pack.id || !payload.purchased) return;
    const total = payload.questions.length;
    const duration = (payload.pack.duration_minutes * 60) - secondsLeftRef.current;
    void fetch("/api/quiz/attempt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pack_id: payload.pack.id, score: finalScore, total, duration_seconds: Math.max(5, duration) }),
    }).then(() => setSaveNote("Votre résultat est enregistré dans votre profil.")).catch(() => setSaveNote(""));
  }, [data]);

  // Minuteur du quiz
  const secondsLeftRef = useRef(0);
  useEffect(() => {
    if (phase !== "running" || !data) return;
    secondsLeftRef.current = data.pack.duration_minutes * 60;
    setSecondsLeft(secondsLeftRef.current);
    timerRef.current = setInterval(() => {
      secondsLeftRef.current -= 1;
      setSecondsLeft(secondsLeftRef.current);
      if (secondsLeftRef.current <= 0) {
        setScore((s) => { finish(s); return s; });
      }
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase, data, finish]);

  async function buy() {
    if (!ref.trim()) { setBuyNote("Collez la référence de votre paiement."); return; }
    setBuyBusy(true);
    try {
      const response = await fetch("/api/concours/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, transaction_ref: ref.trim() }),
      });
      const result = await response.json();
      setBuyNote(result.error || result.message || "Enregistré.");
    } catch {
      setBuyNote("Envoi impossible. Vérifiez votre connexion puis réessayez.");
    } finally { setBuyBusy(false); }
  }

  const inputStyle = { width: "100%", padding: 12, border: "1px solid #d8e0e7", borderRadius: 8, font: "inherit", boxSizing: "border-box" as const };

  if (status && !data) {
    return <main style={{ maxWidth: 760, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/concours" style={{ color: "#176b9a", textDecoration: "none" }}>← Tous les packs</a>
      <p role="status" style={{ background: "#f1f5f8", padding: 12, borderRadius: 8, marginTop: 16 }}>{status}</p>
    </main>;
  }
  if (!data) return null;

  const { pack, purchased, questions, payment, attempts } = data;
  const question = questions[current];
  const best = attempts.length ? Math.max(...attempts.map(a => a.score)) : null;
  const minutes = Math.floor(secondsLeft / 60), seconds = String(secondsLeft % 60).padStart(2, "0");

  return (
    <main style={{ maxWidth: 820, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/concours" style={{ color: "#176b9a", textDecoration: "none" }}>← Tous les packs</a>
      <h1 style={{ fontSize: 27, margin: "16px 0 4px" }}>{pack.title}</h1>
      <div style={{ color: "#687887", fontSize: 14, marginBottom: 18 }}>
        {pack.concours_name} · {pack.question_count} questions · {pack.duration_minutes} minutes
        {purchased && " · accès complet"}
        {!purchased && ` · aperçu gratuit : ${questions.length} question${questions.length > 1 ? "s" : ""}`}
      </div>

      {phase === "intro" && (
        <>
          <p style={{ color: "#3c4c5c" }}>{pack.description}</p>
          {purchased && attempts.length > 0 && (
            <p style={{ background: "#d9f0e2", padding: 12, borderRadius: 8, fontSize: 14 }}>
              🏆 Meilleur score : <b>{best}/{attempts[0].total}</b> sur vos {attempts.length} dernier{attempts.length > 1 ? "s" : ""} entraînement{attempts.length > 1 ? "s" : ""}.
            </p>
          )}
          <button
            onClick={() => { setCurrent(0); setSelected(null); setScore(0); setPhase("running"); window.scrollTo({ top: 0 }); }}
            style={{ background: "#123c5a", color: "white", border: 0, borderRadius: 10, padding: "14px 22px", fontWeight: 700, fontSize: 16, cursor: "pointer", marginTop: 8 }}
          >
            {purchased ? "Démarrer l'entraînement" : `Essayer les ${questions.length} questions gratuites`}
          </button>

          {!purchased && (
            <section style={{ border: "2px solid #f0b429", borderRadius: 14, padding: 20, marginTop: 26, background: "#fffbe9" }}>
              <h2 style={{ margin: "0 0 8px", fontSize: 19 }}>Débloquer les {pack.question_count} questions — {pack.price_fcfa.toLocaleString("fr-FR")} FCFA</h2>
              <ol style={{ margin: "0 0 14px 20px", fontSize: 14.5, lineHeight: 1.7 }}>
                <li>Envoyez <b>{pack.price_fcfa.toLocaleString("fr-FR")} FCFA</b> par Orange Money au <b>{payment?.orange_money_number || "[numéro à configurer dans l'administration]"}</b></li>
                <li>Copiez la <b>référence de la transaction</b> (message de confirmation Orange Money)</li>
                <li>Collez-la ci-dessous : l&apos;accès s&apos;active dès vérification</li>
              </ol>
              <div style={{ display: "grid", gap: 10 }}>
                <input style={inputStyle} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Référence de la transaction (ex. MP26011…)" />
                <button disabled={buyBusy} onClick={() => void buy()} style={{ background: "#1c7a3d", color: "white", border: 0, borderRadius: 8, padding: "13px 18px", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
                  {buyBusy ? "Envoi…" : "J'ai payé — activer mon accès"}
                </button>
                {buyNote && <p style={{ margin: 0, fontSize: 14, background: "#f1f5f8", padding: 10, borderRadius: 8 }}>{buyNote}</p>}
                <p style={{ margin: 0, fontSize: 13, color: "#7a5d00" }}>Pas encore de compte ? <a href="/" style={{ color: "#176b9a" }}>Connectez-vous ou créez-le sur la page d&apos;accueil</a> avant d&apos;activer l&apos;accès.</p>
              </div>
            </section>
          )}
        </>
      )}

      {phase === "running" && question && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, margin: "10px 0 18px", flexWrap: "wrap" }}>
            <span style={{ background: "#123c5a", color: "white", padding: "6px 14px", borderRadius: 999, fontWeight: 700, fontSize: 13 }}>
              Question {current + 1} / {questions.length}
            </span>
            <span style={{ fontSize: 18, fontWeight: 700, color: secondsLeft < 60 ? "#b3261e" : "#17324a" }}>
              ⏱ {minutes}:{seconds}
            </span>
          </div>

          <div style={{ background: "#f7f9fb", borderRadius: 14, padding: 20, border: "1px solid #e0e6eb" }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: "#176b9a", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>{question.subject}</div>
            <p style={{ fontSize: 17, margin: "0 0 14px", fontWeight: 600 }}>{question.question}</p>
            <div style={{ display: "grid", gap: 9 }}>
              {question.choices.map((choice, index) => {
                let style: React.CSSProperties = { padding: "13px 16px", borderRadius: 10, border: "1px solid #ccd5dd", background: "white", textAlign: "left", cursor: "pointer", font: "inherit", fontSize: 15 };
                if (selected !== null) {
                  if (index === question.correct_index) style = { ...style, border: "2px solid #1c7a3d", background: "#e7f6ec", cursor: "default", fontWeight: 700 };
                  else if (index === selected) style = { ...style, border: "2px solid #b3261e", background: "#fdeceb", cursor: "default" };
                  else style = { ...style, cursor: "default", opacity: 0.7 };
                }
                return (
                  <button key={index} style={style}
                    disabled={selected !== null}
                    onClick={() => {
                      setSelected(index);
                      if (index === question.correct_index) setScore((s) => s + 1);
                    }}
                  >{choice}</button>
                );
              })}
            </div>

            {selected !== null && (
              <div style={{ marginTop: 14, background: "white", borderRadius: 10, padding: 14, border: "1px solid #e0e6eb", fontSize: 14.5 }}>
                <b>{selected === question.correct_index ? "✅ Exact !" : "❌ La bonne réponse était : " + question.choices[question.correct_index]}</b>
                {question.explanation && <p style={{ margin: "6px 0 0", color: "#3c4c5c" }}>{question.explanation}</p>}
                {current < questions.length - 1 ? (
                  <button onClick={() => { setCurrent((c) => c + 1); setSelected(null); window.scrollTo({ top: 0 }); }}
                    style={{ marginTop: 12, background: "#123c5a", color: "white", border: 0, borderRadius: 8, padding: "12px 18px", fontWeight: 700, cursor: "pointer" }}>
                    Question suivante →
                  </button>
                ) : (
                  <button onClick={() => finish(score)}
                    style={{ marginTop: 12, background: "#123c5a", color: "white", border: 0, borderRadius: 8, padding: "12px 18px", fontWeight: 700, cursor: "pointer" }}>
                    Voir mon résultat →
                  </button>
                )}
              </div>
            )}
          </div>
          <p style={{ color: "#667788", fontSize: 12.5, marginTop: 10 }}>
            Score en cours : {score} / {questions.length}
          </p>
        </>
      )}

      {phase === "done" && (
        <section style={{ textAlign: "center", background: "#f7f9fb", borderRadius: 16, padding: 34, border: "1px solid #e0e6eb" }}>
          <div style={{ fontSize: 44 }}>🎓</div>
          <h2 style={{ margin: "8px 0 4px", fontSize: 24 }}>Votre score : {score} / {questions.length}</h2>
          <p style={{ color: "#3c4c5c", margin: "0 0 16px" }}>
            {score >= questions.length * 0.8 ? "Excellent niveau — continuez comme ça !"
              : score >= questions.length * 0.5 ? "Bon départ : relisez les explications et retentez l'entraînement."
              : "Ne lâchez pas : chaque entraînement fait progresser. Reprenez avec les explications."}
          </p>
          {saveNote && <p style={{ fontSize: 13.5, color: "#176b3a", margin: "0 0 12px" }}>{saveNote}</p>}
          <button onClick={() => { setPhase("intro"); setCurrent(0); setSelected(null); setScore(0); setSaveNote(""); void load(); }}
            style={{ background: "#123c5a", color: "white", border: 0, borderRadius: 8, padding: "13px 20px", fontWeight: 700, cursor: "pointer" }}>
            Recommencer
          </button>
          {!purchased && (
            <p style={{ fontSize: 14, marginTop: 16 }}>
              Vous avez fait le tour de l&apos;aperçu gratuit — <b>débloquez les {pack.question_count} questions pour {pack.price_fcfa.toLocaleString("fr-FR")} FCFA</b> en suivant les instructions ci-dessus.
            </p>
          )}
        </section>
      )}
    </main>
  );
}

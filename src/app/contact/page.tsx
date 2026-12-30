import type { Metadata } from "next";

export const metadata: Metadata = { title: "Contact — Mali Opportunités Pro" };

const h2 = { fontSize: 19, margin: "26px 0 8px" } as const;
const p = { margin: "8px 0", lineHeight: 1.6, color: "#17324a" } as const;

export default function ContactPage() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour au site</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Contact</h1>

      <section style={{ border: "1px solid #d8e0e7", borderRadius: 12, padding: 20, margin: "18px 0" }}>
        <h2 style={{ ...h2, marginTop: 0 }}>Nous écrire</h2>
        <p style={p}>
          Par e-mail : <a href="mailto:alascspeede@gmail.com" style={{ color: "#176b9a" }}>alascspeede@gmail.com</a>
        </p>
        <p style={p}>
          Pour signaler une annonce douteuse, demander la suppression de vos données ou une assistance sur votre compte, indiquez clairement l&apos;objet de votre demande. Réponse sous 48 heures ouvrées.
        </p>
      </section>

      <section style={{ border: "1px solid #d8e0e7", borderRadius: 12, padding: 20, margin: "18px 0" }}>
        <h2 style={{ ...h2, marginTop: 0 }}>Questions fréquentes</h2>
        <p style={p}>
          <b>Comment créer un compte ?</b> Depuis la page d&apos;accueil, bouton « Connexion », puis « Créer un compte ». Un e-mail de confirmation vous est envoyé (vérifiez vos indésirables).
        </p>
        <p style={p}>
          <b>Mot de passe oublié ?</b> Dans la fenêtre de connexion, utilisez « Mot de passe oublié ? » : un e-mail vous permet de définir un nouveau mot de passe.
        </p>
        <p style={p}>
          <b>Comment se désabonner de la newsletter ?</b> Depuis la <a href="/newsletter/desabonnement" style={{ color: "#176b9a" }}>page de désabonnement</a>, en un clic et sans connexion.
        </p>
        <p style={p}>
          <b>Comment publier une annonce en tant qu&apos;organisation ?</b> Écrivez-nous avec le lien officiel de votre annonce : une vérification est effectuée avant toute publication.
        </p>
      </section>
    </main>
  );
}

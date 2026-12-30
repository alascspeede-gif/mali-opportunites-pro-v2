import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mentions légales — Mali Opportunités Pro" };

const h2 = { fontSize: 19, margin: "26px 0 8px" } as const;
const p = { margin: "8px 0", lineHeight: 1.6, color: "#17324a" } as const;

export default function MentionsLegalesPage() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour au site</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Mentions légales</h1>
      <p style={{ ...p, color: "#667788" }}>Dernière mise à jour : 31 décembre 2026</p>

      <h2 style={h2}>Éditeur du site</h2>
      <p style={p}>
        Le site Mali Opportunités Pro est édité par [À compléter : raison sociale, forme juridique, adresse du siège, numéro RCCM et régime fiscal en cours d&apos;immatriculation].<br />
        Directeur de la publication : [À compléter : nom du responsable].<br />
        Contact : <a href="/contact" style={{ color: "#176b9a" }}>page contact</a>.
      </p>

      <h2 style={h2}>Hébergement</h2>
      <p style={p}>
        Application hébergée par Vercel Inc. (440 N Barranca Ave #4133, Covina, CA 91723, États-Unis — vercel.com).<br />
        Base de données et authentification fournies par Supabase (supabase.com), région Europe du Nord.
      </p>

      <h2 style={h2}>Propriété intellectuelle</h2>
      <p style={p}>
        Le nom, la structure et les contenus du site sont protégés. Les annonces publiées renvoient systématiquement vers leur source officielle, qui demeure la référence pour chaque opportunité. Toute reproduction des contenus du site à des fins commerciales sans autorisation écrite est interdite.
      </p>

      <h2 style={h2}>Limitation de responsabilité</h2>
      <p style={p}>
        Les informations publiées le sont à titre informatif : malgré la vérification de chaque annonce, l&apos;éditeur ne saurait garantir l&apos;exactitude permanente des informations externes ni l&apos;issue des candidatures. Chaque utilisateur est invité à vérifier les conditions sur la source officielle liée à chaque annonce.
      </p>

      <h2 style={h2}>Données personnelles</h2>
      <p style={p}>
        Le traitement des données personnelles est décrit dans la <a href="/legal/confidentialite" style={{ color: "#176b9a" }}>politique de confidentialité</a>. Les conditions d&apos;utilisation du service figurent dans les <a href="/legal/cgv" style={{ color: "#176b9a" }}>conditions générales</a>.
      </p>
    </main>
  );
}

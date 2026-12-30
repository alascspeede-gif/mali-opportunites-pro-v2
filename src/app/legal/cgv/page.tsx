import type { Metadata } from "next";

export const metadata: Metadata = { title: "Conditions générales — Mali Opportunités Pro" };

const h2 = { fontSize: 19, margin: "26px 0 8px" } as const;
const p = { margin: "8px 0", lineHeight: 1.6, color: "#17324a" } as const;

export default function ConditionsGeneralesPage() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour au site</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Conditions générales d&apos;utilisation</h1>
      <p style={{ ...p, color: "#667788" }}>Dernière mise à jour : 31 décembre 2026</p>

      <h2 style={h2}>1. Objet du service</h2>
      <p style={p}>
        Mali Opportunités Pro met en relation les chercheurs d&apos;emploi, étudiants et professionnels du Mali avec des opportunités vérifiées : emplois, stages, bourses, formations et concours. Le service publie des annonces accompagnées de leur source officielle.
      </p>

      <h2 style={h2}>2. Compte utilisateur</h2>
      <p style={p}>
        La création d&apos;un compte exige une adresse e-mail valide et un mot de passe. L&apos;utilisateur est responsable de la confidentialité de ses identifiants. Les informations fournies doivent être exactes.
      </p>

      <h2 style={h2}>3. Abonnements</h2>
      <p style={p}>
        Deux formules sont proposées : Essentiel (1 500 FCFA par mois) et Premium (2 500 FCFA par mois). Le paiement par Mobile Money est en cours d&apos;activation : aucun montant n&apos;est encaissé avant l&apos;ouverture officielle du paiement. Les abonnements sont sans engagement et résiliables à tout moment depuis l&apos;espace profil ou par contact ; en cas de paiement, la formule reste accessible jusqu&apos;à la fin de la période en cours.
      </p>

      <h2 style={h2}>4. Contenus et annonces</h2>
      <p style={p}>
        Les annonces sont vérifiées avant publication et renvoient vers leur source officielle. Le service ne participe pas aux processus de recrutement, d&apos;attribution de bourses ni d&apos;admission : chaque candidature s&apos;effectue auprès de l&apos;organisation concernée. Aucun résultat de candidature ne saurait être garanti.
      </p>

      <h2 style={h2}>5. Usages interdits</h2>
      <p style={p}>
        Sont interdits : la revente des contenus, l&apos;extraction automatisée du site, la création de comptes frauduleux et toute tentative de contourner les mesures de sécurité. Les contrevenants peuvent voir leurs accès suspendus.
      </p>

      <h2 style={h2}>6. Responsabilité</h2>
      <p style={p}>
        Le service est fourni en l&apos;état. L&apos;éditeur ne garantit pas la disponibilité ininterrompue du site et n&apos;est pas responsable des contenus externes. En cas de litige, une solution amiable sera recherchée en priorité via la page contact ; à défaut, le litige relève du droit malien et des tribunaux compétents de Bamako.
      </p>

      <h2 style={h2}>7. Modification des conditions</h2>
      <p style={p}>
        Les présentes conditions peuvent évoluer ; la version en ligne fait foi. Les utilisateurs sont informés des changements significatifs sur la page d&apos;accueil ou par e-mail.
      </p>
    </main>
  );
}

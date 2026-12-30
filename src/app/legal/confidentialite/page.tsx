import type { Metadata } from "next";

export const metadata: Metadata = { title: "Politique de confidentialité — Mali Opportunités Pro" };

const h2 = { fontSize: 19, margin: "26px 0 8px" } as const;
const p = { margin: "8px 0", lineHeight: 1.6, color: "#17324a" } as const;

export default function ConfidentialitePage() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "28px 18px", color: "#17324a" }}>
      <a href="/" style={{ color: "#176b9a", textDecoration: "none" }}>← Retour au site</a>
      <h1 style={{ fontSize: 28, margin: "18px 0 6px" }}>Politique de confidentialité</h1>
      <p style={{ ...p, color: "#667788" }}>Dernière mise à jour : 31 décembre 2026</p>

      <h2 style={h2}>Données collectées</h2>
      <p style={p}>
        Compte utilisateur : adresse e-mail, nom complet, numéro de téléphone (facultatif à l&apos;usage, collecté pour la gestion du compte).<br />
        Newsletter : adresse e-mail, avec date du consentement.<br />
        Préférences d&apos;alertes : catégories choisies et activation des alertes e-mail.<br />
        Abonnements : formule choisie et statut, le cas échéant.<br />
        Journaux techniques : adresse IP et horodatages à des fins de sécurité (limitation des envois abusifs).
      </p>

      <h2 style={h2}>Finalités</h2>
      <p style={p}>
        Les données servent exclusivement à : fournir le service (compte, favoris, alertes), informer les abonnés de la newsletter, sécuriser la plateforme et facturer les abonnements le cas échéant. Aucune donnée n&apos;est vendue ni transmise à des tiers à des fins commerciales.
      </p>

      <h2 style={h2}>Durées de conservation</h2>
      <p style={p}>
        Comptes : pendant la durée d&apos;utilisation, puis suppression effective à la demande. Newsletter : jusqu&apos;au désabonnement (le désabonnement est possible à tout moment depuis la page dédiée). Journaux techniques : durée courte nécessaire à la sécurité.
      </p>

      <h2 style={h2}>Vos droits</h2>
      <p style={p}>
        Vous disposez d&apos;un droit d&apos;accès, de rectification et de suppression de vos données. Les informations de compte se modifient directement depuis votre <a href="/profil" style={{ color: "#176b9a" }}>espace profil</a>. Pour toute autre demande (notamment la suppression complète du compte et des données), écrivez-nous via la <a href="/contact" style={{ color: "#176b9a" }}>page contact</a> ; la demande est traitée sans retard injustifié.
      </p>

      <h2 style={h2}>Sécurité</h2>
      <p style={p}>
        Les mots de passe sont stockés hachés par le service d&apos;authentification (jamais en clair). L&apos;accès aux données est cloisonné par des politiques de sécurité au niveau des lignes de la base : chaque utilisateur n&apos;accède qu&apos;à ses propres données, et les annonces publiées sont seules lisibles par le public.
      </p>

      <h2 style={h2}>Cookies</h2>
      <p style={p}>
        Le site utilise uniquement les cookies techniques nécessaires à la session de connexion. Aucun cookie publicitaire ni traceur tiers n&apos;est déposé.
      </p>
    </main>
  );
}

export type OpportunityCategory =
  | "Emploi" | "Stage" | "Bourse" | "Formation" | "Concours";

export type Opportunity = {
  id: string;
  title: string;
  organization: string;
  category: OpportunityCategory;
  location: string;
  deadline: string;
  description: string;
  source_url: string;
  is_featured?: boolean;
};

export const demoOpportunities: Opportunity[] = [
  {
    id: "demo-1", title: "Assistant(e) suivi-évaluation",
    organization: "Organisation humanitaire — exemple",
    category: "Emploi", location: "Bamako, Mali",
    deadline: "2027-01-20",
    description: "Exemple de fiche de démonstration. Remplacez-la par une annonce vérifiée avant publication.",
    source_url: "https://example.com", is_featured: true
  },
  {
    id: "demo-2", title: "Programme de bourse universitaire",
    organization: "Programme académique — exemple",
    category: "Bourse", location: "Mali / International",
    deadline: "2027-02-10",
    description: "Exemple de fiche de démonstration. Les conditions et dates doivent être vérifiées.",
    source_url: "https://example.com"
  },
  {
    id: "demo-3", title: "Formation pratique en collecte de données",
    organization: "Centre de formation — exemple",
    category: "Formation", location: "En ligne",
    deadline: "2027-01-31",
    description: "Exemple de fiche de démonstration, non assimilable à une offre réelle.",
    source_url: "https://example.com"
  }
];

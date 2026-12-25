export type Opportunity = {
  id: string;
  title: string;
  organization: string;
  category: string;
  location: string;
  deadline: string;
  description: string;
  source_url: string;
  is_featured: boolean;
};

export const demoOpportunities: Opportunity[] = [
  {
    id: "1",
    title: "Assistant suivi-évaluation",
    organization: "Organisation de développement",
    category: "Emploi",
    location: "Bamako",
    deadline: "2027-01-30",
    description: "Exemple d'annonce pour la démonstration du site.",
    source_url: "https://www.google.com",
    is_featured: true,
  },
  {
    id: "2",
    title: "Bourse d'études",
    organization: "Programme de formation",
    category: "Bourse",
    location: "Mali",
    deadline: "2027-02-15",
    description: "Exemple de bourse pour la démonstration du site.",
    source_url: "https://www.google.com",
    is_featured: false,
  },
];

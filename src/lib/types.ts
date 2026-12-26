export type Opportunity = {
  id: string;
  title: string;
  organization: string;
  category: string;
  location: string;
  deadline: string | null;
  description: string;
  source_url: string;
  is_featured: boolean;
};

export const demoOpportunities: Opportunity[] = [];

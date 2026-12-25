
"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Search,
  MapPin,
  CalendarDays,
  ArrowUpRight,
  Bell,
  ShieldCheck,
  Menu,
  X,
  BriefcaseBusiness,
  GraduationCap,
  BookOpen,
  Sparkles,
  Mail,
  CheckCircle2,
} from "lucide-react";

import { demoOpportunities, type Opportunity } from "@/lib/types";

const categories = [
  "Tout",
  "Emploi",
  "Stage",
  "Bourse",
  "Formation",
  "Concours",
] as const;

export default function Home() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Tout");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [showLogin, setShowLogin] = useState(false);

  const items = useMemo(
    () =>
      demoOpportunities.filter((item: Opportunity) => {
        const matchesCategory =
          category === "Tout" || item.category === category;

        const haystack =
          `${item.title} ${item.organization} ${item.location}`.toLowerCase();

        return matchesCategory && haystack.includes(query.toLowerCase());
      }),
    [query, category]
  );

  function subscribe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice(
      "Merci ! L'inscription par e-mail sera activée après la configuration du service."
    );
    setEmail("");
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-mark">M</span>
          <span>
            MALI OPPORTUNITÉS <b>PRO</b>
          </span>
        </a>

        <nav className={mobileOpen ? "nav open" : "nav"}>
          <a href="#opportunites" onClick={() => setMobileOpen(false)}>
            Opportunités
          </a>
          <a href="#fonctionnement" onClick={() => setMobileOpen(false)}>
            Comment ça marche
          </a>
          <a href="#abonnements" onClick={() => setMobileOpen(false)}>
            Abonnements
          </a>
          <button
            className="btn btn-outline nav-login"
            onClick={() => setShowLogin(true)}
          >
            Connexion
          </button>
        </nav>

        <button
          className="mobile-menu"
          aria-label="Ouvrir le menu"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X /> : <Menu />}
        </button>
      </header>

      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow">
            <Sparkles size={15} /> VOTRE AVENIR COMMENCE ICI
          </div>

          <h1>
            Les bonnes opportunités.
            <br />
            <em>Au bon moment.</em>
          </h1>

          <p>
            Retrouvez au même endroit les emplois, stages, bourses,
            formations et concours au Mali.
          </p>

          <div className="hero-actions">
            <a className="btn btn-primary" href="#opportunites">
              Explorer les opportunités <ArrowUpRight size={17} />
            </a>
            <a className="text-link" href="#abonnements">
              Découvrir les abonnements
            </a>
          </div>

          <div className="hero-trust">
            <ShieldCheck size={16} />
            Des annonces à vérifier avant publication · Accès simple ·
            Alertes e-mail
          </div>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="art-card card-one">
            <span className="art-icon blue">
              <BriefcaseBusiness />
            </span>
            <div>
              <b>Emplois</b>
              <small>De nouvelles pistes</small>
            </div>
            <span className="art-dot" />
          </div>

          <div className="art-card card-two">
            <span className="art-icon gold">
              <GraduationCap />
            </span>
            <div>
              <b>Bourses</b>
              <small>Ouvrez vos horizons</small>
            </div>
            <span className="art-dot" />
          </div>

          <div className="art-card card-three">
            <span className="art-icon green">
              <BookOpen />
            </span>
            <div>
              <b>Formations</b>
              <small>Développez vos compétences</small>
            </div>
            <span className="art-dot" />
          </div>

          <div className="art-circle">
            <span>MO</span>
            <small>
              LE MALI
              <br />
              EN MOUVEMENT
            </small>
          </div>
        </div>
      </section>

      <section className="stats">
        <div>
          <b>5</b>
          <span>Catégories d'opportunités</span>
        </div>
        <div>
          <b>1</b>
          <span>Point de départ : le Mali</span>
        </div>
        <div>
          <b>100%</b>
          <span>Accessible sur mobile</span>
        </div>
      </section>

      <section className="section opportunities" id="opportunites">
        <div className="section-heading">
          <div>
            <div className="eyebrow">
              TROUVEZ VOTRE PROCHAINE ÉTAPE
            </div>
            <h2>Opportunités récentes</h2>
            <p>
              Recherchez par mot-clé ou filtrez par catégorie.
            </p>
          </div>
          <span className="demo-label">
            APERÇU DE DÉMONSTRATION
          </span>
        </div>

        <div className="searchbar">
          <Search size={19} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Métier, organisation, ville…"
          />
          <button
            onClick={() => {
              setQuery("");
              setCategory("Tout");
            }}
          >
            Effacer
          </button>
        </div>

        <div className="filters">
          {categories.map((c) => (
            <button
              key={c}
              className={category === c ? "filter active" : "filter"}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="opportunity-grid">
          {items.map((item) => (
            <article className="op-card" key={item.id}>
              <div className="op-top">
                <span className="category-tag">{item.category}</span>
                {item.is_featured && (
                  <span className="featured">À la une</span>
                )}
              </div>

              <h3>{item.title}</h3>
              <p className="org">{item.organization}</p>

              <div className="op-meta">
                <span>
                  <MapPin size={15} />
                  {item.location}
                </span>
                <span>
                  <CalendarDays size={15} />
                  Limite :{" "}
                  {new Date(item.deadline).toLocaleDateString("fr-FR")}
                </span>
              </div>

              <p className="op-description">{item.description}</p>

              <a
                className="op-link"
                href={item.source_url}
                target="_blank"
                rel="noreferrer"
              >
                Consulter la source <ArrowUpRight size={16} />
              </a>
            </article>
          ))}

          {items.length === 0 && (
            <div className="empty">
              Aucun résultat. Essayez un autre mot-clé ou une autre catégorie.
            </div>
          )}
        </div>

        <p className="disclaimer">
          Les fiches affichées ici sont des exemples de démonstration,
          pas des offres actives. Les annonces réelles devront être
          contrôlées et sourcées par l'administration.
        </p>
      </section>

      <section className="how section" id="fonctionnement">
        <div className="section-heading centered">
          <div className="eyebrow">SIMPLE ET PRATIQUE</div>
          <h2>Votre recherche, mieux organisée.</h2>
          <p>
            Moins de temps à chercher, plus de temps pour candidater.
          </p>
        </div>

        <div className="steps">
          <div className="step">
            <span>01</span>
            <div className="step-icon">
              <Search />
            </div>
            <h3>Explorez</h3>
            <p>
              Parcourez les annonces classées par type et par localisation.
            </p>
          </div>

          <div className="step">
            <span>02</span>
            <div className="step-icon">
              <Bell />
            </div>
            <h3>Recevez des alertes</h3>
            <p>
              Choisissez vos centres d'intérêt pour recevoir une sélection
              par e-mail.
            </p>
          </div>

          <div className="step">
            <span>03</span>
            <div className="step-icon">
              <ArrowUpRight />
            </div>
            <h3>Candidatez</h3>
            <p>
              Consultez la source officielle et suivez les instructions
              de candidature.
            </p>
          </div>
        </div>
      </section>

      <section className="pricing section" id="abonnements">
        <div className="section-heading centered">
          <div className="eyebrow">
            DES SERVICES QUI VOUS FONT GAGNER DU TEMPS
          </div>
          <h2>Choisissez votre formule</h2>
          <p>Les tarifs proposés pour le lancement au Mali.</p>
        </div>

        <div className="price-grid">
          <article className="price-card">
            <div className="price-name">ESSENTIEL</div>
            <div className="price">
              1 500 <small>FCFA / mois</small>
            </div>
            <p>
              Pour rester informé et organiser sa recherche.
            </p>
            <ul>
              <li><CheckCircle2 /> Accès aux annonces</li>
              <li><CheckCircle2 /> Alertes e-mail</li>
              <li><CheckCircle2 /> Liste de favoris</li>
            </ul>
            <button
              className="btn btn-outline full"
              onClick={() =>
                setNotice(
                  "Les abonnements seront activés après configuration du paiement."
                )
              }
            >
              Choisir Essentiel
            </button>
          </article>

          <article className="price-card premium">
            <div className="popular">RECOMMANDÉ</div>
            <div className="price-name">PREMIUM</div>
            <div className="price">
              2 500 <small>FCFA / mois</small>
            </div>
            <p>
              Pour bénéficier d'une veille plus ciblée.
            </p>
            <ul>
              <li><CheckCircle2 /> Tous les avantages Essentiel</li>
              <li><CheckCircle2 /> Sélections prioritaires</li>
              <li><CheckCircle2 /> Alertes personnalisées</li>
              <li><CheckCircle2 /> Contenus pratiques exclusifs</li>
            </ul>
            <button
              className="btn btn-primary full"
              onClick={() =>
                setNotice(
                  "Les abonnements seront activés après configuration du paiement."
                )
              }
            >
              Choisir Premium
            </button>
          </article>
        </div>

        <p className="pricing-note">
          Aucun paiement n'est collecté dans cette version de démonstration.
          Les tarifs et avantages seront confirmés avant l'ouverture commerciale.
        </p>
      </section>

      <section className="newsletter">
        <div>
          <div className="eyebrow light">
            NE RATEZ PLUS LES BONNES OCCASIONS
          </div>
          <h2>
            Recevez les opportunités
            <br />
            dans votre boîte e-mail.
          </h2>
          <p>
            Inscrivez-vous pour recevoir les actualités et sélections
            de Mali Opportunités Pro.
          </p>
        </div>

        <form onSubmit={subscribe}>
          <label htmlFor="email">Votre adresse e-mail</label>
          <div className="email-row">
            <Mail size={18} />
            <input
              id="email"
              type="email"
              required
              placeholder="vous@exemple.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button className="btn btn-gold" type="submit">
              M'inscrire
            </button>
          </div>
          <small>
            En vous inscrivant, vous acceptez de recevoir nos e-mails.
            Désinscription possible à tout moment.
          </small>
        </form>
      </section>

      <footer>
        <a className="brand footer-brand" href="#">
          <span className="brand-mark">M</span>
          <span>
            MALI OPPORTUNITÉS <b>PRO</b>
          </span>
        </a>

        <span>
          © {new Date().getFullYear()} Mali Opportunités Pro.
          Tous droits réservés.
        </span>

        <a href="mailto:contact@maliopportunitespro.com">
          Nous contacter
        </a>
      </footer>

      {notice && (
        <div className="toast" role="status">
          {notice}
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {showLogin && (
        <div
          className="modal-backdrop"
          onClick={() => setShowLogin(false)}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setShowLogin(false)}
            >
              <X />
            </button>

            <div className="eyebrow">ESPACE MEMBRE</div>
            <h2>Connexion bientôt disponible</h2>
            <p>
              L'authentification sera activée après la configuration
              de Supabase. Cette version permet déjà de présenter
              l'interface et le parcours utilisateur.
            </p>
            <button
              className="btn btn-primary full"
              onClick={() => setShowLogin(false)}
            >
              J'ai compris
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

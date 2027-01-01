
"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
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
  Eye,
  EyeOff,
  Megaphone,
  MessageCircle,
} from "lucide-react";

import type { Opportunity } from "@/lib/types";

const categories = [
  "Tout",
  "Emploi",
  "Stage",
  "Bourse",
  "Formation",
  "Concours",
] as const;

type AdCampaign = {
  id: string;
  title: string;
  advertiser_name: string;
  image_url: string | null;
  placement: string;
};

type AdSenseConfig = { client: string; slotTop: string; slotMid: string };

export default function Home() {
  const supabase = useMemo(() => createClient(), []);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loadingOpportunities, setLoadingOpportunities] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Tout");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const [notice, setNotice] = useState("");
  const [showLogin, setShowLogin] = useState(false);

  // Publicité et sponsorisations (cahier des charges — monétisation hybride)
  const [ads, setAds] = useState<AdCampaign[]>([]);
  const [sponsoredIds, setSponsoredIds] = useState<string[]>([]);
  const [adsense, setAdsense] = useState<AdSenseConfig>({ client: "", slotTop: "", slotMid: "" });
  const [consent, setConsent] = useState<string | null>(null);
  const trackedImpressions = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!supabase) { setLoadingOpportunities(false); setNotice("La base de données Supabase doit être configurée pour afficher les annonces."); return; }
    let active = true;
    const load = async () => {
      const [{ data: authData }, { data, error }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("opportunities").select("id,title,organization,category,location,deadline,description,source_url,is_featured").eq("status","published").eq("country_code","ML").order("created_at",{ascending:false}),
      ]);
      if (!active) return;
      setUserEmail(authData.user?.email ?? null);
      if (error) { console.error("Supabase opportunities query failed:", error); setNotice(`Erreur Supabase (${error.code || "sans code"}) : ${error.message}`); }
      else setOpportunities((data ?? []) as Opportunity[]);
      setLoadingOpportunities(false);
      if (authData.user) {
        const { data: saved } = await supabase.from("favorites").select("opportunity_id");
        if (active) setFavorites((saved ?? []).map((item) => item.opportunity_id));
      }

      // Publicités directes actives, sponsorisations et paramètres AdSense.
      // Les erreurs sont silencieuses : sans la migration de monétisation,
      // le site reste pleinement fonctionnel (pas de publicité affichée).
      const [adsResult, promosResult, settingsResult] = await Promise.all([
        supabase.from("ad_campaigns").select("id,title,advertiser_name,image_url,placement").order("created_at", { ascending: false }),
        supabase.from("opportunity_promotions").select("opportunity_id"),
        supabase.from("site_settings").select("key,value").in("key", ["adsense_client", "adsense_slot_top", "adsense_slot_mid"]),
      ]);
      if (!active) return;
      if (adsResult.data) setAds(adsResult.data as AdCampaign[]);
      if (promosResult.data) setSponsoredIds(promosResult.data.map((row) => row.opportunity_id));
      if (settingsResult.data) {
        const map: Record<string, string> = {};
        for (const row of settingsResult.data) map[row.key] = row.value ?? "";
        setAdsense({ client: map.adsense_client ?? "", slotTop: map.adsense_slot_top ?? "", slotMid: map.adsense_slot_mid ?? "" });
      }
      void supabase.rpc("track_page_view").then(() => undefined, () => undefined);
    };
    void load();
    setConsent(window.localStorage.getItem("mop-consent"));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      if (!session) setFavorites([]);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [supabase]);

  // Annonces sponsorisées : positionnement prioritaire, badge visible,
  // clairement distinguées des annonces ordinaires.
  const items = useMemo(
    () => {
      const filtered = opportunities.filter((item: Opportunity) => {
        const matchesCategory =
          category === "Tout" || item.category === category;

        const haystack =
          `${item.title} ${item.organization} ${item.location}`.toLowerCase();

        return matchesCategory && haystack.includes(query.toLowerCase()) && (!favoritesOnly || favorites.includes(item.id));
      });
      return [
        ...filtered.filter((item) => sponsoredIds.includes(item.id)),
        ...filtered.filter((item) => !sponsoredIds.includes(item.id)),
      ];
    },
    [opportunities, query, category, favoritesOnly, favorites, sponsoredIds]
  );

  function saveConsent(choice: "accepted" | "refused") {
    window.localStorage.setItem("mop-consent", choice);
    setConsent(choice);
  }

  // Charge le script AdSense uniquement après consentement et si le
  // propriétaire a activé son compte (aucune publicité Google sinon).
  useEffect(() => {
    if (consent !== "accepted" || !adsense.client) return;
    if (document.querySelector("script[data-mop-adsense]")) return;
    const script = document.createElement("script");
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsense.client)}`;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.setAttribute("data-mop-adsense", "1");
    document.head.appendChild(script);
  }, [consent, adsense.client]);

  function trackImpression(ad: AdCampaign) {
    if (trackedImpressions.current.has(ad.id)) return;
    trackedImpressions.current.add(ad.id);
    if (!supabase) return;
    void supabase.rpc("track_ad_event", { p_campaign_id: ad.id, p_type: "impression" }).then(() => undefined, () => undefined);
  }

  function AdBanner({ placement }: { placement: "home_top" | "home_mid" }) {
    const campaign = ads.find((ad) => ad.placement === placement);
    if (campaign) {
      return (
        <div style={{ margin: "18px 0" }} onLoad={() => trackImpression(campaign)}>
          <a
            href={`/api/ads/click?id=${campaign.id}`}
            target="_blank"
            rel="noreferrer nofollow sponsored"
            aria-label={`Publicité : ${campaign.title}`}
            style={{ display: "block", borderRadius: 14, overflow: "hidden", border: "1px solid #e0e6eb", background: "#f7f9fb", textDecoration: "none" }}
          >
            {campaign.image_url ? (
              // Bannière image — respecte la largeur, s'adapte au mobile.
              <img src={campaign.image_url} alt={`Publicité : ${campaign.title}`} style={{ display: "block", width: "100%", height: "auto", maxHeight: 140, objectFit: "cover" }} />
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "16px 18px" }}>
                <span style={{ color: "#b8860b" }}><Megaphone size={22} /></span>
                <div>
                  <b style={{ color: "#17324a" }}>{campaign.title}</b>
                  <div style={{ color: "#687887", fontSize: 13 }}>{campaign.advertiser_name} · Publicité</div>
                </div>
              </div>
            )}
          </a>
        </div>
      );
    }
    if (consent === "accepted" && adsense.client) {
      const slot = placement === "home_top" ? adsense.slotTop : adsense.slotMid;
      if (!slot) return null;
      return (
        <div style={{ margin: "18px 0", minHeight: 90 }}>
          <ins
            className="adsbygoogle"
            style={{ display: "block" }}
            data-ad-client={adsense.client}
            data-ad-slot={slot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      );
    }
    return null;
  }

  async function subscribe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice("Enregistrement de votre adresse...");
    try {
      const response = await fetch("/api/newsletter",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email, consent:newsletterConsent})});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Inscription impossible.");
      setNotice(result.message);
      setEmail("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Une erreur est survenue."); }
  }

  async function submitAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthMessage("");
    if (!supabase) {
      setAuthMessage("La connexion Supabase n'est pas configurée.");
      return;
    }
    setAuthBusy(true);
    try {
      const result = authMode === "login"
        ? await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword })
        : await supabase.auth.signUp({
            email: authEmail.trim(),
            password: authPassword,
            options: { data: { full_name: fullName, phone } },
          });

      if (result.error) {
        const message = result.error.message || "Supabase a refusé la connexion.";
        setAuthMessage(
          message === "Invalid login credentials"
            ? "Adresse e-mail ou mot de passe incorrect. Utilisez « Mot de passe oublié ? » pour créer un nouveau mot de passe."
            : message
        );
        return;
      }
      if (!result.data.session || !result.data.user) {
        setAuthMessage(
          authMode === "signup"
            ? "Compte créé, mais aucune session n'a été ouverte. Vérifiez votre e-mail puis connectez-vous."
            : "Supabase n'a pas confirmé la session. Vérifiez l'adresse et le mot de passe, puis réessayez."
        );
        return;
      }

      window.location.assign("/");
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "La connexion a échoué. Vérifiez votre réseau puis réessayez.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function toggleFavorite(id: string) {
    if (!supabase || !userEmail) { setNotice("Connectez-vous pour enregistrer vos favoris."); setShowLogin(true); return; }
    if (favorites.includes(id)) {
      const {error}=await supabase.from("favorites").delete().eq("opportunity_id",id);
      if (!error) setFavorites((current)=>current.filter((item)=>item!==id)); else setNotice(error.message);
    } else {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) { setNotice("Votre session a expiré. Reconnectez-vous."); return; }
      const {error}=await supabase.from("favorites").insert({user_id:user.id,opportunity_id:id});
      if (!error) setFavorites((current)=>[...current,id]); else setNotice(error.message);
    }
  }

  async function choosePlan(plan: "essentiel" | "premium") {
    if (!supabase || !userEmail) {
      setNotice("Créez un compte ou connectez-vous pour souscrire un abonnement.");
      setAuthMode("login");
      setShowLogin(true);
      return;
    }
    setNotice("Préparation du paiement Mobile Money…");
    try {
      const response = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const result = await response.json();
      if (!response.ok || !result.payment_url) {
        setNotice(result.error || "Paiement impossible pour le moment. Réessayez plus tard.");
        return;
      }
      window.location.assign(result.payment_url as string);
    } catch {
      setNotice("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    }
  }

  async function signOut() {
    if (!supabase) return;
    const {error}=await supabase.auth.signOut();
    setNotice(error ? error.message : "Vous êtes déconnecté.");
  }

  async function requestPasswordReset() {
    const emailAddress = authEmail.trim();
    if (!supabase) {
      setAuthMessage("La connexion Supabase n'est pas configurée.");
      return;
    }
    if (!emailAddress) {
      setAuthMessage("Saisissez votre adresse e-mail dans le champ ci-dessus, puis réessayez.");
      return;
    }
    setAuthBusy(true);
    setAuthMessage("Envoi de la demande de réinitialisation...");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emailAddress, {
        redirectTo: window.location.origin + "/auth/reset-password",
      });
      setAuthMessage(error
        ? `Envoi impossible : ${error.message}`
        : "Demande envoyée. Vérifiez votre boîte de réception et vos courriers indésirables. Si aucun message n'arrive, l'envoi e-mail de Supabase doit être vérifié.");
    } catch (error) {
      setAuthMessage(error instanceof Error
        ? `Erreur réseau : ${error.message}`
        : "Impossible de contacter le service e-mail. Réessayez.");
    } finally {
      setAuthBusy(false);
    }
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
          <a href="/concours" onClick={() => setMobileOpen(false)}>
            Prépa Concours
          </a>
          <a href="#fonctionnement" onClick={() => setMobileOpen(false)}>
            Comment ça marche
          </a>
          <a href="#abonnements" onClick={() => setMobileOpen(false)}>
            Abonnements
          </a>
          {userEmail && <a href="/profil" onClick={() => setMobileOpen(false)}>Mon profil</a>}
          {userEmail ? <button className="btn btn-outline nav-login" onClick={signOut}>Déconnexion</button> : <button className="btn btn-outline nav-login" onClick={() => {setAuthMode("login");setShowLogin(true);}}>Connexion</button>}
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
            Inscription à la newsletter (envoi à venir)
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

      <AdBanner placement="home_top" />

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
          <b>Mobile</b>
          <span>Conçu pour une utilisation mobile</span>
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
            ANNONCES VÉRIFIÉES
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
          <button className={favoritesOnly ? "filter active" : "filter"} onClick={() => setFavoritesOnly((value) => !value)}>Mes favoris</button>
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
          {loadingOpportunities && <div className="empty">Chargement des annonces vérifiées...</div>}
          {items.map((item) => (
            <article className="op-card" key={item.id}>
              <div className="op-top">
                <span className="category-tag">{item.category}</span>
                <button type="button" className="favorite-button" onClick={() => void toggleFavorite(item.id)} aria-label="Ajouter aux favoris">{favorites.includes(item.id) ? "♥" : "♡"}</button>
                {sponsoredIds.includes(item.id) && (
                  <span className="featured" style={{ background: "#b8860b" }} title="Annonce mise en avant par son annonceur">Sponsorisé</span>
                )}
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
                  {item.deadline ? new Date(item.deadline).toLocaleDateString("fr-FR") : "Non précisée"}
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

              {/* Partage WhatsApp : canal de circulation n°1 des opportunités au Mali. */}
              <a
                className="op-link"
                style={{ marginTop: 8, color: "#128c4b", borderColor: "#bfe3cf", display: "inline-flex", alignItems: "center", gap: 6, borderWidth: 1, borderStyle: "solid", borderRadius: 8, padding: "8px 12px", width: "auto", textDecoration: "none", fontWeight: 600, fontSize: 14 }}
                href={`https://wa.me/?text=${encodeURIComponent(`📢 ${item.title} — ${item.organization} (${item.category})\n\nRetrouvez toutes les opportunités vérifiées au Mali sur Mali Opportunités Pro : ${typeof window !== "undefined" ? window.location.origin : "https://mali-opportunites-pro-v2-qk17.vercel.app"}`)}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={16} /> Partager sur WhatsApp
              </a>
            </article>
          ))}

          {!loadingOpportunities && items.length === 0 && (
            <div className="empty">Aucune opportunité vérifiée n’est publiée pour le moment. Revenez bientôt.</div>
          )}
        </div>

        <AdBanner placement="home_mid" />

        <p className="disclaimer">
          Chaque annonce publiée sur Mali Opportunités Pro devra être vérifiée et accompagnée de sa source officielle.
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
            <h3>Suivez les nouveautés</h3>
            <p>
              Consultez régulièrement les annonces publiées et inscrivez-vous
              à la newsletter. Les alertes automatiques seront activées plus tard.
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
              <li><CheckCircle2 /> Newsletter (envoi à activer)</li>
              <li><CheckCircle2 /> Liste de favoris</li>
            </ul>
            <button
              className="btn btn-outline full"
              onClick={() => void choosePlan("essentiel")}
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
              <li><CheckCircle2 /> Sélections prioritaires (à activer)</li>
              <li><CheckCircle2 /> Alertes personnalisées (à activer)</li>
              <li><CheckCircle2 /> Contenus pratiques exclusifs (à venir)</li>
            </ul>
            <button
              className="btn btn-primary full"
              onClick={() => void choosePlan("premium")}
            >
              Choisir Premium
            </button>
          </article>
        </div>

        <p className="pricing-note">
          Le paiement par Mobile Money (Orange Money et solutions maliennes) sera encaissé
          dès l'activation du compte marchand du projet. Chaque paiement est vérifié côté
          serveur auprès du prestataire avant activation ; aucun encaissement n'a lieu avant
          cette activation.
        </p>
      </section>

      <section className="newsletter">
        <div>
          <div className="eyebrow light">
            NE RATEZ PLUS LES BONNES OCCASIONS
          </div>
          <h2>
            Restez informé
            <br />
            des nouveautés du site.
          </h2>
          <p>
            Enregistrez votre adresse avec votre consentement. Les messages par e-mail
            seront envoyés lorsque le service de diffusion sera activé.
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
          <label className="newsletter-consent">
            <input type="checkbox" required checked={newsletterConsent} onChange={(e) => setNewsletterConsent(e.target.checked)} />
            J'accepte l'enregistrement de mon adresse pour recevoir les informations de Mali Opportunités Pro.
          </label>
          <small>Votre adresse est enregistrée de manière sécurisée. Les envois automatiques seront activés après configuration du service e-mail.</small>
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

        <span>
          <a href="/contact" style={{ color: "inherit" }}>Contact</a>
          {" · "}
          <a href="/legal/mentions-legales" style={{ color: "inherit" }}>Mentions légales</a>
          {" · "}
          <a href="/legal/confidentialite" style={{ color: "inherit" }}>Confidentialité</a>
          {" · "}
          <a href="/legal/cgv" style={{ color: "inherit" }}>Conditions générales</a>
          {" · "}
          <a href="/newsletter/desabonnement" style={{ color: "inherit" }}>Désabonnement newsletter</a>
        </span>
      </footer>

      {notice && (
        <div className="toast" role="status">
          {notice}
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {consent === null && (
        <div
          role="dialog"
          aria-label="Consentement aux cookies"
          style={{
            position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 60,
            background: "#123c5a", color: "white",
            padding: "14px 18px", display: "flex", gap: 14,
            alignItems: "center", justifyContent: "center", flexWrap: "wrap",
            fontSize: 14,
          }}
        >
          <span style={{ flex: "1 1 320px", textAlign: "center" }}>
            Autorisez-vous les cookies publicitaires ? Aucun choix n&apos;est obligatoire pour consulter les opportunités.{" "}
            <a href="/legal/confidentialite" style={{ color: "#ffd77a" }}>En savoir plus</a>
          </span>
          <button onClick={() => saveConsent("accepted")} style={{ background: "#ffd77a", color: "#123c5a", border: 0, borderRadius: 8, padding: "10px 18px", fontWeight: 700, cursor: "pointer" }}>
            Accepter
          </button>
          <button onClick={() => saveConsent("refused")} style={{ background: "transparent", color: "white", border: "1px solid #7ba3c4", borderRadius: 8, padding: "10px 18px", cursor: "pointer" }}>
            Refuser
          </button>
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
            <h2>{authMode === "login" ? "Bienvenue" : "Créer un compte"}</h2>
            {authMessage && <p className="auth-message" role="alert">{authMessage}</p>}
            <form onSubmit={submitAuth} className="auth-form">
              {authMode === "signup" && <><label>Nom complet<input required value={fullName} onChange={(e)=>setFullName(e.target.value)} /></label><label>Téléphone<input type="tel" required value={phone} onChange={(e)=>setPhone(e.target.value)} placeholder="+223..." /></label></>}
              <label>Adresse e-mail<input type="email" required value={authEmail} onChange={(e)=>setAuthEmail(e.target.value)} /></label>
              <label>Mot de passe<div className="password-field"><input type={showAuthPassword ? "text" : "password"} minLength={6} required autoComplete={authMode === "login" ? "current-password" : "new-password"} value={authPassword} onChange={(e)=>setAuthPassword(e.target.value)} /><button type="button" className="password-toggle" aria-label={showAuthPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={showAuthPassword} onClick={() => setShowAuthPassword((visible) => !visible)}>{showAuthPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
              <button className="btn btn-primary full" type="submit" disabled={authBusy || !supabase}>{authBusy ? "Patientez..." : authMode === "login" ? "Se connecter" : "Créer mon compte"}</button>
            </form>
            {authMode === "login" && <button type="button" className="text-link" onClick={() => void requestPasswordReset()}>Mot de passe oublié ?</button>}
            <p>{authMode === "login" ? "Pas encore de compte ?" : "Vous avez déjà un compte ?"}{" "}
              <button type="button" className="text-link" onClick={()=>setAuthMode(authMode === "login" ? "signup" : "login")}>{authMode === "login" ? "Créer un compte" : "Se connecter"}</button>
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

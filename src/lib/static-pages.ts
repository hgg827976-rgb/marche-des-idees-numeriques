/** Titre et description de chaque page fixe : une seule source pour l’affichage, le contrôle SEO et le plan du site. */
export const STATIC_PAGES = {
  "/": { title: "DigitalMarket : ebooks, templates, prompts et fichiers Excel", description: "Ebooks, prompts IA, templates, formations, fichiers Excel et ressources marketing réunis dans une boutique francophone." },
  "/catalogue": { title: "Catalogue de produits numériques", description: "Parcourez les produits numériques de DigitalMarket et filtrez-les par catégorie, format et prix." },
  "/categories": { title: "Catégories de produits numériques", description: "Ebooks et guides, prompts IA, templates, formations, fichiers Excel et ressources marketing : choisissez votre type de produit." },
  "/guides": { title: "Guides pratiques sur les outils numériques", description: "Conseils en français pour choisir et utiliser des ebooks, templates, prompts IA, tableurs et autres produits numériques." },
  "/generateur-cv": { title: "Générateur de CV gratuit avec IA", description: "Créez votre CV en français : remplissez vos informations, laissez l’IA rédiger les textes, puis téléchargez un PDF. Gratuit et sans filigrane." },
  "/vendre": { title: "Devenir vendeur", description: "Demandez un espace vendeur DigitalMarket et préparez vos fiches produits avant l’ouverture des ventes de créateurs." },
  "/faq": { title: "Questions fréquentes", description: "Commandes, téléchargements, rétractation et espace vendeur : les réponses aux questions sur DigitalMarket." },
  "/contact": { title: "Contact", description: "Posez une question à DigitalMarket sur une commande, vos données ou l’espace vendeur." },
  "/a-propos": { title: "À propos", description: "Le projet DigitalMarket : une boutique francophone de produits numériques, ouverte progressivement aux créateurs." },
  "/cgv": { title: "Conditions générales de vente", description: "Conditions de commande, de prix et de livraison des produits numériques DigitalMarket." },
  "/confidentialite": { title: "Politique de confidentialité", description: "Données utilisées par DigitalMarket, finalités, durées de conservation et droits des personnes." },
  "/cookies": { title: "Cookies et stockage local", description: "Ce que DigitalMarket enregistre dans votre navigateur et comment modifier vos choix." },
  "/remboursement": { title: "Politique de remboursement", description: "Droit de rétractation, contenus numériques et demandes de remboursement sur DigitalMarket." },
  "/mentions-legales": { title: "Mentions légales", description: "Identité de l’éditeur de DigitalMarket et informations légales du site." },
  "/actualite-ia-tech": { title: "Actualité IA & Tech en français", description: "L’actualité de l’intelligence artificielle et de la tech en français, avec les dates et les sources de chaque information." },
} as const;
export type StaticPath = keyof typeof STATIC_PAGES;

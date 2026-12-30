export const PROMPT_CATEGORIES = [
  "ChatGPT",
  "Marketing",
  "Business",
  "E-commerce",
  "Création de contenu",
  "TikTok",
  "YouTube",
  "Images IA",
  "Vidéos IA",
  "Productivité",
  "Programmation",
  "Études",
] as const;

export type PromptCategory = (typeof PROMPT_CATEGORIES)[number];

export interface PromptEntry {
  id: string;
  title: string;
  description: string;
  category: PromptCategory;
  content: string;
  keywords: string[];
}

export const PROMPTS: PromptEntry[] = [
  {
    id: "plan-editorial",
    title: "Construire un calendrier éditorial",
    description: "Préparez un calendrier de contenu adapté à votre audience et à votre rythme.",
    category: "Marketing",
    content:
      "Agis comme un conseiller éditorial. Aide-moi à préparer un calendrier de contenu pour [activité] destiné à [audience]. Mon objectif est [objectif], mes canaux sont [canaux] et je peux publier [fréquence]. Propose un plan sur [période] avec, pour chaque idée, le sujet, l'angle, le format et un appel à l'action. Signale les informations qui te manquent et n'invente pas de données sur mon audience.",
    keywords: ["réseaux sociaux", "planning", "contenu"],
  },
  {
    id: "fiche-produit",
    title: "Rédiger une fiche produit claire",
    description: "Structurez une description utile sans promesses commerciales non vérifiées.",
    category: "E-commerce",
    content:
      "Aide-moi à rédiger une fiche produit pour [produit]. Informations confirmées : [caractéristiques], [format], [public concerné] et [limites connues]. Rédige un titre, une description simple, les bénéfices directement liés aux caractéristiques et une liste de questions fréquentes. N'ajoute aucun chiffre, avis, résultat garanti ou caractéristique qui ne figure pas dans mes informations.",
    keywords: ["boutique", "description", "vente"],
  },
  {
    id: "idees-video",
    title: "Trouver des idées de vidéos courtes",
    description: "Générez des angles de vidéos à adapter à votre propre expérience.",
    category: "TikTok",
    content:
      "Propose [nombre] idées de vidéos courtes sur [thème] pour [audience]. Pour chaque idée, donne un angle, une accroche non trompeuse, trois étapes de déroulé et une suggestion de conclusion. Le ton doit être [ton]. Évite les tendances, statistiques et affirmations factuelles que tu ne peux pas vérifier.",
    keywords: ["vidéo", "format court", "idées"],
  },
  {
    id: "brief-image",
    title: "Préparer un brief d'image",
    description: "Transformez une intention visuelle en brief réutilisable dans un outil d'image.",
    category: "Images IA",
    content:
      "Aide-moi à préparer un brief d'image pour [usage]. Sujet : [sujet]. Composition : [composition]. Ambiance : [ambiance]. Palette : [couleurs]. Format souhaité : [format]. Présente le résultat en français sous forme de brief clair et sépare les éléments indispensables des options. Ne prétends pas avoir généré l'image.",
    keywords: ["visuel", "illustration", "brief"],
  },
  {
    id: "organiser-semaine",
    title: "Organiser une semaine de travail",
    description: "Priorisez vos tâches à partir de contraintes et d'échéances explicites.",
    category: "Productivité",
    content:
      "Aide-moi à organiser ma semaine. Voici mes tâches et échéances : [liste]. Mes créneaux disponibles sont [créneaux], mes contraintes sont [contraintes] et mes priorités sont [priorités]. Propose un planning réaliste, distingue les tâches urgentes des tâches importantes et indique les arbitrages nécessaires. Ne suppose pas que je dispose de plus de temps que celui indiqué.",
    keywords: ["organisation", "planning", "priorités"],
  },
  {
    id: "expliquer-notion",
    title: "Comprendre une notion de cours",
    description: "Demandez une explication progressive avec vérification de compréhension.",
    category: "Études",
    content:
      "Explique-moi [notion] pour un niveau [niveau]. Commence par une définition courte, puis donne une explication progressive et un exemple simple. Termine par trois questions pour vérifier ma compréhension, sans donner les réponses avant que j'essaie. Si l'énoncé est ambigu ou si une information te manque, demande une précision.",
    keywords: ["apprentissage", "explication", "révision"],
  },
];

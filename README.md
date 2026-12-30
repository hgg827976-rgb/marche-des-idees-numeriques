# Marche Des Idees Numeriques

Construis un nouveau projet nommé DigitalMarket : marketplace francophone de produits numériques, destinée d'abord à la Belgique puis à la France, au Luxembourg et à la Suisse. Budget de départ strict : 0 à 100 €. Catalogue initial : 10 produits de démonstration clairement marqués comme exemples, sans faux avis, faux vendeurs ni fausses ventes. Modèle : boutique propriétaire + architecture marketplace multi-vendeurs, mais le MVP doit permettre de vendre d'abord les produits du propriétaire et préparer l'espace vendeur sans activer de paiements vendeurs tant que les obligations et comptes ne sont pas configurés. Choisis la solution technique la plus économique et maintenable dans Lovable, en privilégiant son backend intégré par défaut plutôt que des services payants supplémentaires. Ne configure aucun abonnement payant et ne dépense aucun budget. 

Créer une interface premium, mobile-first, en français, identité bleu nuit #101827, bleu #2563EB, blanc et gris clair. Slogan : « Les meilleurs outils numériques, au même endroit. »

MVP à construire :
1) Pages publiques : accueil, catalogue, catégories, détail produit, recherche/filtres, panier, checkout prêt à connecter, FAQ, contact, à propos, CGV, confidentialité, cookies, politique de remboursement et informations légales.
2) Catégories : ebooks et guides, prompts IA, templates, formations, fichiers Excel, ressources marketing.
3) 10 fiches produits de démonstration avec titres, descriptions, prix en EUR, formats, visuels placeholders et indication explicite « Démo — à remplacer avant commercialisation ». Ne pas fabriquer de fichiers livrables ou promettre des téléchargements réels tant qu'ils ne sont pas chargés.
4) Espace client : inscription/connexion, commandes, bibliothèque de téléchargements, profil.
5) Espace vendeur préparatoire : demande d'inscription, profil vendeur, formulaire de soumission produit, statut en attente, tableau de bord limité. Prévoir validation manuelle par admin et ne pas permettre la vente de produits non approuvés.
6) Administration protégée par rôle : produits, catégories, commandes, utilisateurs, vendeurs, demandes d'approbation, coupons, paramètres, tableaux de bord. Pas de compte admin public ni d'identifiants codés en dur.
7) Base de données avec schéma cohérent : profiles, roles, products, categories, product_files, orders, order_items, download_entitlements, sellers, seller_applications, coupons, payment_events, audit_logs. Ajouter contraintes, relations, indexes, règles d'accès côté serveur et contrôle des rôles. Un client ne voit que ses commandes et droits de téléchargement ; un vendeur ne voit que ses propres produits et statistiques autorisées ; admin peut gérer la plateforme.
8) Paiement : préparer Stripe Checkout en mode test, webhook vérifié côté serveur, idempotence, statut pending/paid/failed/refunded. Ne pas prétendre que le paiement fonctionne avant ajout et validation des clés secrètes et tests. Ne jamais exposer de secret au navigateur. Prévoir une architecture Stripe Connect ultérieure, non activée au MVP.
9) Livraison numérique : fichiers privés, liens signés à durée limitée, vérification de propriété/commande payée, limite et journalisation des téléchargements.
10) Automatisations : email de confirmation après paiement vérifié, accès bibliothèque, notification admin nouvelle commande/demande vendeur, récupération de panier uniquement avec consentement adapté, gestion des erreurs et journaux. Prévoir les intégrations comme non configurées si secrets ou fournisseurs absents.
11) SEO : métadonnées uniques, URLs propres, sitemap, robots, données structurées produit seulement pour données réelles, pages catégories et blog/guide prêt à alimenter. Pas de contenu SEO généré mensonger.
12) Conformité : structure pour RGPD, consentement cookies, droit de rétractation et consentement exprès requis pour fourniture immédiate de contenu numérique lorsque applicable, TVA et facturation à valider selon pays. Ajouter des avertissements de configuration juridique, ne pas prétendre conformité certifiée.

Construis réellement les pages et parcours MVP, pas seulement une maquette. Priorité à la sécurité et à un fonctionnement sans frais fixes importants. À la fin, indique précisément ce qui est implémenté, ce qui reste à connecter (Stripe, email, domaine, fichiers réels), les éventuels coûts et les étapes de test. Ne publie pas le site en production et n'achète aucun service ou domaine sans confirmation.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://marche-des-idees-numeriques.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6620f052-bfbf-4d59-96a7-419ab0dd0286).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

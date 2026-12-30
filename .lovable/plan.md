# DIGITAL MARKET IA : audit et plan de réalisation

## En bref
- Le site actuel est une bonne base : boutique, guides, administration, Studio IA et générateur de CV. Il n'y a rien à reconstruire.
- Le réseau social n'existe pas encore : ni profils publics, ni publications, abonnements, likes, commentaires, notifications ou modération.
- Une faille de droits doit être corrigée avant d'ouvrir le site à des membres.
- Vos crédits ne suffisent pas pour tout faire : il en reste 32,73, dont environ 20 sous votre plafond de 90.
- **Approuver ce plan lance uniquement la phase 2 (sécurité, inscription, profils).** Je m'arrête ensuite, je présente les résultats et j'attends votre accord.

## 1. Résultats de l'audit

### Ce qui existe
| Domaine | État constaté |
|---|---|
| Pages publiques | 18 adresses testées, toutes répondent |
| Espaces connectés | Compte, vendeur, administration |
| Connexion | E-mail avec confirmation, Google, Lovable, mot de passe oublié |
| Contenus | 22 guides (2 publiés, 20 brouillons), 10 produits, tous de démonstration, 6 catégories |
| Comptes | 2 inscrits, dont 1 administrateur ; 1 vendeur ; aucune commande |
| Fichiers | Un seul espace, privé, réservé aux fichiers vendus |
| Base | 21 tables, toutes avec règles d'accès activées |
| Qualité | Dernière construction sans erreur, 40 tests sur 40 réussis |
| Site public | En ligne, mais dans une version antérieure : le générateur de CV n'y est pas |

### Écart avec le masterprompt
| Partie | État |
|---|---|
| Connexion, export des données, articles, administration, référencement | Partiel, à compléter |
| Pseudonyme, photo, bannière, page de profil | À créer |
| Publications, images, abonnements, likes, commentaires, partages | À créer |
| Fil, exploration, recherche de membres, contenus enregistrés | À créer |
| Notifications, tableau de bord créateur | À créer |
| Suspension, signalements, blocages, modération | À créer |

### Problèmes trouvés
| Gravité | Constat | Conséquence |
|---|---|---|
| **Critique** | Les droits réels en base sont plus larges que prévu | Un membre peut modifier l'e-mail de sa fiche. Un vendeur peut modifier ses réglages de versement. Des champs internes des vendeurs actifs sont lisibles publiquement |
| **Élevée** | Une dépendance (`ws`), arrivée avec le générateur de CV, a une faille connue | Risque de saturation du serveur ; correctif disponible |
| **Élevée** | Identité légale vide (8 champs) | Bloque l'ouverture d'une communauté au public |
| **Élevée** | Suppression de compte uniquement sur demande par le formulaire | Droit à l'effacement non automatisé |
| **Élevée** | Pas de limite contre les envois répétés | Risque de spam dès l'ouverture |
| Moyenne | Adresse canonique absente des 14 pages principales testées | Référencement |
| Moyenne | Le formulaire « Nouveau guide » n'a ni image, ni champs de référencement | Moins complet que le Studio IA |
| Moyenne | La page demandée est perdue après connexion | Navigation |
| Moyenne | Points de commande du précédent audit (double paiement possible, produit non revérifié) | Sans effet tant que le paiement est fermé ; à corriger avant de l'ouvrir |
| Faible | 15 alertes automatiques sur des fonctions, 1 index manquant | Fonctions voulues et contrôlées ; index à ajouter |

Les parcours vendeur et commande complets, ainsi que l'isolation entre deux comptes, n'ont pas été testés.

## 2. Risques
| Risque | Protection prévue |
|---|---|
| E-mails exposés par les profils publics | Fiche publique séparée de la fiche privée |
| Droit retiré à tort, formulaire bloqué | Tests des comptes membre, vendeur et administrateur avant de continuer |
| Perte de guides ou d'adresses | Ajouts uniquement ; mêmes adresses ; comptage avant et après |
| Contenus illégaux ou abusifs | Signalement, blocage et suspension prêts avant toute ouverture publique |
| Communauté vide au lancement | Aucun faux membre ni faux chiffre ; des écrans vides clairs et vos guides en premier |
| Coût des images et du temps réel | Images réduites avant l'envoi, limites de taille, temps réel réservé aux notifications |
| Données personnelles et mineurs | Conditions d'utilisation, âge minimum et durées de conservation à faire valider |

## 3. Choix retenus par défaut
Modifiez-les avant d'approuver si besoin :
1. **Nom :** le site devient DIGITAL MARKET IA. L'adresse actuelle ne change pas.
2. **Boutique :** elle reste en place avec le générateur de CV, mais la communauté passe au premier plan.
3. **Publications :** visibles immédiatement, puis modérées après signalement.
4. **Articles des membres :** relus par un modérateur avant publication. Les administrateurs publient directement.
5. **Prénom et nom :** privés. Seuls le pseudonyme et le nom affiché sont publics.
6. **Mise en ligne :** aucune publication sans votre accord.

## 4. Plan par phases
| Phase | Résultat pour vous | Plafond de crédits proposé |
|---|---|---|
| **2. Fondations** | Failles corrigées ; inscription complète ; `/profil/pseudonyme` ; photo, bannière, biographie, liens ; suppression du compte ; rôles et suspension | 8 |
| **3. Médias** | Éditeur riche, couverture recadrable, images dans le texte, référencement, aperçu, programmation, page auteur | 8 |
| **4. Réseau social** | Publications et galeries, hashtags, brouillons, abonnements, likes, commentaires, réponses, partages, signalement, blocage | 12 |
| **5. Communauté** | `/communaute`, `/explorer`, `/membres`, recherche, filtres, contenus enregistrés | 7 |
| **6. Notifications** | Centre, compteur, préférences, sans doublons | 4 |
| **7. Tableau de bord** | `/dashboard`, statistiques réelles, gestion de ses contenus | 5 |
| **8. Administration** | Membres, contenus, signalements, statistiques, journal | 5 |
| **9. Référencement** | Canonique, données structurées, plan du site, profils vides non indexés | 3 |
| **10. Tests finaux** | Les 17 critères de livraison, sécurité, téléphone, performance | 5 |

**Total des plafonds : 57 crédits.** Ce sont des seuils d'arrêt, pas des devis. Pour comparaison, l'administration, l'espace vendeur et le premier audit ont coûté 14,60 crédits, et la construction du Studio IA 10,81.

- Sous votre plafond de 90, seules les phases 2 et 3 tiennent, soit 16 crédits.
- Avec tout le solde actuel, les phases 2 à 4 tiennent, soit 28 crédits, avec peu de marge.
- La suite demandera de relever le plafond et d'attendre ou d'ajouter des crédits. Je n'achète rien.

### Phase 2 en détail
1. Corriger les droits en base et la dépendance vulnérable, puis tester chaque rôle.
2. Créer la fiche publique : pseudonyme unique, nom affiché, biographie, lieu, site, liens, photo, bannière.
3. Compléter l'inscription : prénom, nom, pseudonyme, double mot de passe, conditions. Après une connexion Google ou Lovable, et pour les 2 comptes existants, une étape demande les informations manquantes.
4. Créer le profil public et sa page de modification. Les compteurs et onglets apparaissent avec les phases qui les alimentent.
5. Ajouter la suppression du compte, en conservant sous forme anonyme ce que la loi impose de garder. Compléter l'export des données.
6. Ajouter les rôles créateur et modérateur, ainsi que la suspension.
7. Mettre à jour le nom et la navigation : menu du bas sur téléphone, barre latérale sur ordinateur. Chaque bouton apparaît seulement quand sa fonction existe.
8. Présenter les résultats, y compris ce qui n'a pas pu être testé.

## 5. Ce que vous devez fournir
- Avant l'ouverture au public : dénomination, forme juridique, adresse, numéros d'entreprise et de TVA, e-mail de contact, responsable de publication, médiateur.
- Conditions d'utilisation, âge minimum et politique de conservation validés par un professionnel.
- Un domaine, seulement si vous voulez des e-mails à votre nom.
- Pour les tests, votre accord afin de créer des comptes temporaires, ensuite supprimés.

## Détails techniques
- **Stack conservée :** React, TypeScript strict, TanStack Start, Tailwind, shadcn/ui et Lovable Cloud. Pas d'Appwrite ni de Next.js.
- **Droits :** `anon` et `authenticated` ont tous les privilèges de table sur 20 tables sur 21, ce qui annule les restrictions par colonne de la migration initiale. Migration : révoquer, puis réaccorder le minimum, dont `profiles(display_name, country)` et `sellers(display_name, bio, country)`.
- **Profils :** `profiles` contient l'e-mail et reste privée. Nouvelle table `member_profiles`, à lecture publique, avec pseudonyme unique insensible à la casse et noms réservés.
- **Articles :** `guides` est étendue (`created_by` existe déjà) au lieu de créer une table `articles` en double. Programmation par date de publication vérifiée dans la règle de lecture, sans tâche planifiée.
- **Rôles :** `customer` devient « Membre » à l'affichage ; ajout de `creator` et `moderator` dans `user_roles`.
- **Phase 4 :** `posts`, `post_images`, `follows`, `likes`, `comments`, `comment_likes`, `blocks`, `reports`. Unicité par couple, abonnement à soi-même interdit, compteurs tenus en base, limites de fréquence en base.
- **Phases suivantes :** `bookmarks`, `notifications` avec clé anti-doublon, `activity_events` pour les vues.
- **Images :** nouvel espace de stockage séparé des fichiers vendus ; JPG, PNG et WebP ; type et taille contrôlés ; réencodage pour réduire le poids et retirer la localisation.
- **Éditeur :** contenu structuré et nettoyé côté serveur ; les guides actuels restent lisibles tels quels ; vidéos limitées à une liste de sources autorisées.
- **Retour arrière :** migrations additives ; la révocation des droits a une migration inverse documentée.
- **Tests :** un test par règle sensible (droits, unicité, blocage, suspension) et parcours réels sur téléphone et ordinateur à chaque phase.

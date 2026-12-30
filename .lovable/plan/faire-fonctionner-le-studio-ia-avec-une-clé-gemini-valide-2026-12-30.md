# Faire fonctionner le Studio IA avec une clé Gemini valide

## Constat vérifié
- Le Studio IA est construit, mais aucun article n'a encore été généré avec succès : le seul essai a échoué.
- La clé enregistrée est refusée par Google, qui répond « clé API invalide ».
- Le Studio affiche à tort « modèle non disponible », ce qui oriente vers la mauvaise solution.

## Étapes
1. **Remplacer la clé (à faire par vous).** J'ouvre le champ sécurisé pour `GEMINI_API_KEY`. Vous y collez la clé complète, copiée depuis la page « API keys » de Google AI Studio : seulement la clé, sans espace, guillemet ni code Python autour. Jamais dans le chat.
2. **Contrôler la clé.** Je vérifie que Google l'accepte et quels modèles elle peut utiliser, sans générer de texte.
3. **Corriger le message d'erreur.** Une clé refusée affichera « Clé Gemini invalide : remplacez-la », et non plus une erreur de modèle. Si un modèle proposé dans le Studio n'est pas disponible pour votre clé, je corrige la liste.
4. **Faire un essai réel.** Je génère un article court, je vérifie son contenu et l'éditeur, puis je l'enregistre en brouillon.

## Ce qui ne change pas
- Aucune publication d'article ni du site.
- Les 22 articles existants restent intacts. L'essai ajoute un seul brouillon, que vous pourrez garder ou supprimer.
- Aucune facturation activée ni bascule vers un service payant. Avant l'essai, vérifiez dans Google AI Studio que le projet de la clé est au niveau gratuit : je ne peux pas le voir d'ici.

## Détails techniques
- Preuve : `GET /v1beta/models` renvoie HTTP 400, `INVALID_ARGUMENT`, raison `API_KEY_INVALID`. L'essai enregistré dans `ai_generations` porte aussi un HTTP 400 avec `gemini-2.5-flash`.
- `src/lib/ai-studio.server.ts` : lire uniquement `error.details[].reason` pour distinguer `API_KEY_INVALID` des autres erreurs 400 et 404, sans journaliser ni afficher le corps de la réponse.
- `src/lib/ai-studio.types.ts` : ajuster `GEMINI_MODELS` et le modèle par défaut seulement si la liste renvoyée par Google l'exige.
- `src/test/ai-studio.test.ts` : ajouter un test pour la clé invalide.
- Aucun changement de structure de la base de données.

## Vérification
Tests automatiques, puis génération, édition, enregistrement et aperçu dans l'administration sur téléphone et ordinateur. Si Google signale un quota épuisé, je m'arrête et je vous le dis.

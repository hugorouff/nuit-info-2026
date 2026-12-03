# Validation et journal Kaizen

| Contrôle | Résultat dans l’environnement de validation |
|---|---|
| Tests Vitest du moteur local | 13 cas réussis. 97,29 % des lignes et 92,30 % des branches de `moteur.js` couvertes. |
| Symfony sous PHP 8.4.28 | 7 gabarits Twig valides, onze réponses HTTP 200 vérifiées, une 404 thématisée et neuf cartels présents. |
| Chromium sur Linux | Visite de bout en bout avec jetons, passeport, recherche connectée, recherche et cartel après rechargement en mode hors connexion, refus d’une question hors sujet et contrôle du débordement à 390 px. |
| Charge du serveur PHP local | 220 requêtes réussies, 10 visiteurs concurrents, pic RSS PHP de 25,56 Mo (25 559 040 octets). Voir [le rapport brut](mesure-locale.json). |
| Conteneur Apache / cible Red Bull | Configuration de 280 Mo et trois workers. Mesure cgroup de production à réaliser sur l’hôte Docker. |

Le catalogue pèse environ 6 ko. Le téléchargement de la visite comprend aussi les pages et environ 0,51 Mo de fichiers statiques. Les temps de réponse du banc de charge concernent le PHP intégré et le sandbox Linux de validation. Ils dépendent du serveur et du volume de fichiers. Le temps et la mémoire du guide navigateur n’ont pas été isolés.

## Journal Kaizen initial

1. **Moteur de recommandation.** La validation du budget a été déplacée dans le moteur. Les tests couvrent les totaux invalides, les valeurs non entières et la découverte d’une nouvelle fiche.
2. **Guide.** Les synonymes couvrent les formulations alternatives du public et le seuil évite de répondre à une question hors du musée. Les tests vérifient les deux comportements.
3. **Service worker.** La préparation du hors connexion contrôle la présence des ressources et le navigateur vérifie la navigation après coupure.
4. **Routage.** Le contrôle HTTP a découvert une erreur sur l’affichage de la carte inconnue. La réponse 404 est maintenant testée automatiquement.
5. **Mémoire.** Le scénario de référence visite aussi les médias et le service worker. Les chiffres mesurés et l’environnement sont documentés.

Le journal peut être enrichi avec les liens GitHub des commits et des exécutions. Le workflow d’appel Toyota, l’empreinte de l’équipe, l’activation du Quality Gate et la trajectoire de 20 commits dépendent de l’inscription et du dépôt public de l’équipe.

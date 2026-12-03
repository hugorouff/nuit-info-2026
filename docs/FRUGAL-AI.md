# Frugal AI · Guide de poche

Le visiteur peut retrouver une invention à partir d’une question courte sur la collection. Le guide classe les fiches avec un algorithme lexical dans le navigateur. Il normalise les accents, ignore les mots grammaticaux fréquents, regroupe une série de synonymes et pondère les correspondances selon leur champ et leur rareté. Une réponse affiche des extraits du catalogue. En cas de score faible, le guide demande un autre sujet ou le nom d’un objet.

**Architecture.** Symfony 7.4 et Twig rendent les pages. Un module JavaScript construit l’index en mémoire à partir de neuf fiches JSON. Le service worker met en cache les pages, les scripts, le catalogue et les images. Il contrôle la présence des ressources avant d’afficher que la visite est prête. La réponse ne dépend d’aucune API externe ni d’un téléchargement de modèle. Le guide ne transmet pas les questions et ne les conserve pas. Le passeport peut être effacé depuis sa page.

**Vérification.** Ouvrir `/defis/frugal-ai`, choisir « Vaccin contre le paludisme », puis préparer le hors connexion. Après coupure réseau, recharger, choisir « Eau de l’air » et ouvrir la fiche proposée. Les réponses distinguent sources historiques et scénarios imaginés. Voir [Validation](VALIDATION.md) pour les résultats mesurés.

**Limites.** La recherche porte sur un petit catalogue en français. Elle ne répond pas à des questions générales. Le corpus doit être téléchargé lors d’une première visite connectée. Les liens sources externes demandent le réseau. Un catalogue élargi demanderait une évaluation sur davantage de formulations.

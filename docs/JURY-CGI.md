# CGI · Les Jetons du futur

Le lien **Préparer ma visite avec cinq jetons** ouvre le parcours depuis l’accueil. On y accède aussi depuis la collection ou directement à `/defis/cgi`.

1. Attribuez trois jetons à « Eau et milieux » et deux à « Énergie et climat ».
2. Distribuez les cartes. Le musée propose trois étapes, dont « Les Jardins de rosée » en premier lors d’une première visite.
3. Lisez l’explication de chaque étape et son compromis. Ouvrez la première fiche, revenez et rejouez les mêmes jetons. Le moteur privilégie une découverte dans la même salle.

Les cinq jetons matérialisent les priorités du visiteur. Le classement local ordonne les salles par nombre de jetons. Dans chaque salle, il privilégie un objet encore inconnu, puis utilise l’année comme critère de départage selon le poids exprimé. Une priorité d’au moins deux jetons privilégie le futur en cas d’égalité de découverte. Le parcours garde un objet de chaque salle. Les cartes indiquent le poids de la salle et le statut historique ou fictif de chaque objet.

Références casino supplémentaires à repérer dans le rendu.

- La main de trois cartes distribuées par le moteur.
- Les cinq symboles de jeton qui s’estompent au fil de l’attribution.
- La 404 « Hors du paquet » en ouvrant `/objet/inconnu`.

Les jetons n’ont aucune valeur monétaire. Pour lancer la démo, exécuter `composer install` puis `php -S 127.0.0.1:8080 -t public public/index.php`. Ouvrir ensuite [Les Jetons du futur](http://127.0.0.1:8080/defis/cgi).

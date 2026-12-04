# Musée 2046

Musée numérique créé pour la Nuit de l’Info 2026. La collection couvre trois thèmes et juxtapose des faits historiques sourcés et des scénarios prospectifs. Symfony rend les pages avec Twig. Le moteur de recherche, les jetons et le passeport s’exécutent dans le navigateur, sans base de données ni compte.

## Lancer le musée

Avec PHP 8.2 ou supérieur et Composer. La version utilisée pour la validation est PHP 8.4.

```sh
composer install
php -S 127.0.0.1:8080 -t public public/index.php
```

Ouvrir [http://127.0.0.1:8080](http://127.0.0.1:8080). Le serveur intégré sert au développement et à la démonstration locale.

Pour servir le musée avec Apache et PHP 8.4 dans Docker, utiliser le port interne 8080. Si le service Render fixe le port par variable d’environnement, régler `PORT=8080`.

```sh
docker compose up -d --build
```

Le musée est accessible sur [http://127.0.0.1:8080](http://127.0.0.1:8080). Sur Internet, placer un proxy TLS devant le service, préserver l’en-tête HTTP Host et fixer le DocumentRoot à `public/` en cas de déploiement sans Docker. Utiliser l’origine publique HTTPS pour les aperçus Open Graph en réglant `MUSEUM_PUBLIC_URL` sur l’URL complète du musée, sans barre finale. Le mode hors connexion requiert un contexte sécurisé, donc HTTPS ou un accès local via localhost ou 127.0.0.1.

## Découvrir les défis

| Défi | Page | Démonstration |
|---|---|---|
| CGI | `/defis/cgi` | Mettre trois jetons sur l’eau et deux sur l’énergie. Ouvrir la première carte et lire le compromis. |
| Brandak | `/defis/brandak` | Ouvrir une fiche, puis revenir au passeport pour constater son tampon. Depuis la fiche, télécharger ou partager le cartel. |
| Toyota | `/defis/toyota` | Consulter les parcours couverts et le journal Kaizen. Les tests de l’équipe vivent dans `tests/`. |
| Frugal AI | `/defis/frugal-ai` | Demander « Comment récupérer l’eau de l’air ? ». Le guide retrouve la fiche des Jardins de rosée et la signale comme fiction. |
| Red Bull | `/defis/red-bull` | Rejouer le parcours sous charge et mesurer le pic mémoire du conteneur. |

### Vérifier le hors connexion

1. Aller sur le Guide de poche. Choisir « Vaccin contre le paludisme ». Le guide renvoie une fiche historique avec une source OMS.
2. Cliquer sur **Préparer le hors connexion** et attendre **Visite disponible hors connexion**. Le navigateur met en cache la collection, les cinq défis, les fiches et les cartels.
3. Dans les DevTools de Chromium, choisir **Offline** dans l’onglet Network. Recharger le Guide de poche.
4. Choisir « Eau de l’air », puis ouvrir le premier résultat et vérifier que son cartel s’affiche. Essayer aussi une question hors sujet. Le guide demande de préciser la recherche.
5. Pour refaire un test de première visite, supprimer les données du site dans les DevTools ou utiliser un profil vierge.

Le guide utilise un classement lexical pondéré, une petite table de synonymes et un seuil de pertinence. Les réponses affichent des extraits de fiches. Le passeport garde uniquement les identifiants des objets consultés dans `localStorage`. Les questions et les jetons ne sont pas transmis à un serveur. Les sources externes requièrent une connexion pour être ouvertes.

## Tests et couverture

```sh
php bin/console lint:twig templates
php tests/http.php
npm ci
npm test -- --coverage
```

Utiliser Node.js 22 ou 24. Le rapport JavaScript est écrit dans `coverage/lcov.info`. La CI lance aussi les tests HTTP Symfony avec Xdebug pour produire `coverage-php.xml`, ainsi que les tests Python pour produire `coverage-python.xml`. Pour reproduire la couverture PHP avec Xdebug installé.

```sh
XDEBUG_MODE=coverage php tests/php-coverage.php
```

Le runner Toyota conserve le rapport PHP avec les rapports JavaScript et Python dans `coverage-artifacts/`. Les rapports sont générés à partir des tests exécutés et ne sont pas commités.

### Raccordement au défi Toyota

1. Publier ce projet dans le dépôt GitHub public de l’équipe et l’importer dans SonarCloud.
2. Le propriétaire crée le secret GitHub Actions `SONAR_TOKEN` et obtient le fichier d’appel officiel généré à l’inscription. Copier ce fichier tel quel dans `.github/workflows/`.
3. Exécuter un premier scan, puis protéger `main` en exigeant le statut du Quality Gate officiel.
4. Vérifier la présence du contrôle **Tests et contrôle qualité** dans une pull request vers `main`. Il attend le verdict SonarCloud pour cette pull request et échoue si le Quality Gate est rouge.
5. Mettre à jour le journal Kaizen à chaque amélioration mesurée avec le lien vers le commit et l’exécution CI. Le jury exige 20 commits durant la nuit.

Le [dépôt organisateur Toyota](https://github.com/Haingue/nuitdelinfo2026) décrit la procédure officielle. Le workflow `qualite.yml` du projet vérifie les parcours de l’équipe. Le workflow organisateur détecte la partie JavaScript/Vitest. Les tests PHP sont lancés par la CI de l’équipe. Le runner Toyota découvre également les tests Python dans `tests/` et transmet leur couverture Cobertura.

Pour reproduire localement la partie Python avec Python 3.9 ou supérieur.

```sh
python -m pip install -r requirements.txt
python -m pytest --cov=bin --cov-report=xml:coverage-python.xml
```

## Mesure Red Bull

Sur Linux avec Docker et cgroup v2, démarrer un conteneur neuf pour que son compteur de pic commence au moment du test.

```sh
docker compose up -d --build --force-recreate
python3 bin/mesurer.py --url http://localhost:8080 --visiteurs 10 --tours 2 \
  --conteneur "$(docker compose ps -q musee)" --rapport rapport-memoire.json
```

Le fichier de rapport doit se trouver dans le dossier de travail ou l’un de ses sous-dossiers. Le rapport contient le nombre de requêtes, la médiane, le p95 et le pic mémoire du conteneur. Sous PowerShell, exécuter la commande sur une seule ligne et utiliser `$(docker compose ps -q musee)`. Le conteneur est limité à 280 Mo décimaux, avec trois workers Apache et 32 Mio par script PHP. Vérifier également l’absence d’erreur HTTP pendant le test. Le mode `--pid` mesure uniquement le processus du serveur intégré sous Linux.

## Documents de restitution

- [Guide du jury CGI](docs/JURY-CGI.md)
- [Note d’intégration Brandak](docs/BRANDAK.md)
- [Fiche technique Frugal AI](docs/FRUGAL-AI.md)
- [Journal et mesures](docs/VALIDATION.md)

Les fiches historiques lient l’ESA, l’OMS et ONU Climat. Le passeport et le visuel utilisé dans les cartels sont issus du pack Brandak de la Nuit de l’Info.

La photographie du delta de l’Èbre sur l’accueil contient des données Copernicus Sentinel modifiées (2024), traitées par l’ESA. Elle a été redimensionnée et convertie en WebP, sous [CC BY-SA 3.0 IGO](https://creativecommons.org/licenses/by-sa/3.0/igo/). [Source ESA](https://www.esa.int/ESA_Multimedia/Images/2024/04/Earth_from_Space_The_Ebro_Delta).

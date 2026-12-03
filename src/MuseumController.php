<?php

declare(strict_types=1);

namespace App;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class MuseumController extends AbstractController
{
    public const CHALLENGES = [
        'cgi' => ['CGI', 'Les Jetons du futur', 'Répartissez cinq jetons entre vos priorités et composez votre visite.'],
        'brandak' => ['Brandak', 'Passeport et cartels', 'Retrouvez vos découvertes et partagez les objets du musée.'],
        'toyota' => ['Toyota', 'L’atelier qualité', 'Consultez les tests du parcours et le journal Kaizen.'],
        'frugal-ai' => ['Frugal AI', 'Le Guide de poche', 'Interrogez les archives avec ou sans connexion.'],
        'red-bull' => ['Red Bull', 'Sous la barre des 300 Mo', 'Explorez le profil mémoire et le scénario de charge.'],
    ];

    public function __construct(private readonly string $projectDir)
    {
    }

    #[Route('/', name: 'home', methods: ['GET'])]
    public function home(): Response
    {
        return $this->render('home.html.twig', $this->catalogue() + ['challenges' => self::CHALLENGES]);
    }

    #[Route('/collection', name: 'collection', methods: ['GET'])]
    public function collection(): Response
    {
        return $this->render('collection.html.twig', $this->catalogue());
    }

    #[Route('/objet/{id}', name: 'item', requirements: ['id' => '[a-z0-9-]+'], methods: ['GET'])]
    public function item(string $id): Response
    {
        $catalogue = $this->catalogue();
        foreach ($catalogue['items'] as $item) {
            if ($item['id'] === $id) {
                return $this->render('item.html.twig', [
                    'item' => $item,
                    'theme' => $catalogue['themes'][$item['theme']],
                    'publicUrl' => rtrim(getenv('MUSEUM_PUBLIC_URL') ?: '', '/'),
                ]);
            }
        }

        return $this->render('missing.html.twig', response: new Response(status: Response::HTTP_NOT_FOUND));
    }

    #[Route('/defis', name: 'challenges', methods: ['GET'])]
    public function challenges(): Response
    {
        return $this->render('challenges.html.twig', ['challenges' => self::CHALLENGES]);
    }

    #[Route('/defis/{slug}', name: 'challenge', requirements: ['slug' => 'cgi|brandak|toyota|frugal-ai|red-bull'], methods: ['GET'])]
    public function challenge(string $slug): Response
    {
        return $this->render('challenge.html.twig', $this->catalogue() + [
            'slug' => $slug,
            'challenge' => self::CHALLENGES[$slug],
            'mesure' => $slug === 'red-bull' ? $this->localBenchmark() : null,
        ]);
    }

    #[Route('/sw.js', name: 'worker', methods: ['GET'])]
    public function worker(Request $request): Response
    {
        $urls = ['/', '/collection', '/defis', '/assets/catalogue.json'];
        foreach (array_keys(self::CHALLENGES) as $slug) {
            $urls[] = '/defis/' . $slug;
        }
        foreach ($this->catalogue()['items'] as $item) {
            $urls[] = '/objet/' . $item['id'];
            $urls[] = '/assets/cartels/' . $item['id'] . '.jpg';
        }

        $hash = hash_init('sha256');
        foreach (['/public/assets/*', '/public/assets/cartels/*', '/templates/*.twig', '/src/*.php', '/docs/mesure-locale.json'] as $pattern) {
            foreach (glob($this->projectDir . $pattern) as $file) {
                if (is_file($file)) {
                    hash_update_file($hash, $file);
                }
            }
        }
        foreach (['app.css', 'app.js', 'moteur.js', 'delta-ebre.webp', 'brandak-og.webp', 'brandak-passeport.webp'] as $asset) {
            $urls[] = '/assets/' . $asset;
        }

        $scope = json_encode($request->getBasePath() . '/', JSON_THROW_ON_ERROR);
        $config = 'const scope = new URL(' . $scope . ', self.location.origin);' . "\n"
            . 'const cacheName = "musee-2046:" + scope.pathname + ":' . substr(hash_final($hash), 0, 16) . '";' . "\n"
            . 'const files = ' . json_encode($urls, JSON_THROW_ON_ERROR) . ';' . "\n";

        return new Response($config . file_get_contents($this->projectDir . '/public/assets/worker.js'), headers: [
            'Content-Type' => 'application/javascript; charset=utf-8',
            'Cache-Control' => 'no-cache',
        ]);
    }

    private function localBenchmark(): ?array
    {
        $path = $this->projectDir . '/docs/mesure-locale.json';

        return is_file($path) ? json_decode(file_get_contents($path), true, flags: JSON_THROW_ON_ERROR) : null;
    }

    private function catalogue(): array
    {
        return json_decode(file_get_contents($this->projectDir . '/public/assets/catalogue.json'), true, flags: JSON_THROW_ON_ERROR);
    }
}

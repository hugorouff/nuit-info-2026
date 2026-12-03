<?php

declare(strict_types=1);

use App\Kernel;
use Symfony\Component\HttpFoundation\Request;

require dirname(__DIR__) . '/vendor/autoload.php';

$kernel = new Kernel('test', false);
$expectedPages = [
    '/' => 'Catalogue d’exposition',
    '/collection' => 'La collection',
    '/defis' => 'Les cinq défis',
    '/defis/cgi' => 'Vos cinq jetons',
    '/defis/brandak' => 'Vos tampons',
    '/defis/toyota' => 'Journal Kaizen',
    '/defis/frugal-ai' => 'Réponse du guide',
    '/defis/red-bull' => '300 Mo',
    '/objet/rosee' => '/assets/cartels/rosee.jpg',
    '/objet/vaccin-rts' => 'Fait historique',
    '/sw.js' => 'cache.addAll',
];

foreach ($expectedPages as $path => $text) {
    $request = Request::create($path);
    $response = $kernel->handle($request);
    if ($response->getStatusCode() !== 200 || !str_contains($response->getContent(), $text)) {
        throw new RuntimeException(sprintf('%s · HTTP %d ou contenu manquant', $path, $response->getStatusCode()));
    }
    $kernel->terminate($request, $response);
    echo "OK $path\n";
}

$response = $kernel->handle(Request::create('/objet/inconnu'));
if ($response->getStatusCode() !== 404 || !str_contains($response->getContent(), 'HORS DU PAQUET')) {
    throw new RuntimeException('La carte inconnue doit rendre une 404 thématisée.');
}
echo "OK /objet/inconnu (404)\n";

$catalogue = json_decode(file_get_contents(__DIR__ . '/../public/assets/catalogue.json'), true, flags: JSON_THROW_ON_ERROR);
foreach ($catalogue['items'] as $item) {
    if (!is_file(__DIR__ . '/../public/assets/cartels/' . $item['id'] . '.jpg')) {
        throw new RuntimeException('Cartel manquant : ' . $item['id']);
    }
}
echo "OK cartels du catalogue\n";

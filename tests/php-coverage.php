<?php

declare(strict_types=1);

use SebastianBergmann\CodeCoverage\CodeCoverage;
use SebastianBergmann\CodeCoverage\Driver\Selector;
use SebastianBergmann\CodeCoverage\Filter;
use SebastianBergmann\CodeCoverage\Report\Clover;
use Symfony\Component\Finder\Finder;

$root = dirname(__DIR__);
require_once $root . '/vendor/autoload.php';

$filter = new Filter();
foreach ((new Finder())->files()->in([$root . '/src', $root . '/config'])->name('*.php') as $file) {
    $filter->includeFile($file->getPathname());
}
$filter->includeFile($root . '/public/index.php');
$coverage = new CodeCoverage((new Selector())->forLineCoverage($filter), $filter);

$coverage->start('Routes du musée');
require __DIR__ . '/http.php';
$coverage->stop();

$coverage->start('Démarrage du point d’entrée Symfony');
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = '/collection';
putenv('APP_ENV=test');
putenv('APP_DEBUG=0');
ob_start();
require $root . '/public/index.php';
$body = ob_get_clean();
if (!str_contains($body, 'La collection')) {
    throw new RuntimeException('Le point d’entrée doit rendre la collection.');
}
$coverage->stop();

$report = $argv[1] ?? $root . '/coverage-php.xml';
(new Clover())->process($coverage, $report);

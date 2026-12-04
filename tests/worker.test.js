import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('état du service worker hors connexion', () => {
  const origine = 'https://musee.example';
  const page = origine + '/collection';
  let ecouter;
  let cache;

  beforeEach(async () => {
    vi.resetModules();
    ecouter = vi.fn();
    cache = {
      keys: vi.fn().mockResolvedValue([{ url: page }]),
      addAll: vi.fn().mockResolvedValue(undefined),
      match: vi.fn(),
    };
    vi.stubGlobal('self', {
      location: { origin: origine },
      addEventListener: ecouter,
      skipWaiting: vi.fn().mockResolvedValue(undefined),
      clients: { claim: vi.fn().mockResolvedValue(undefined) },
    });
    vi.stubGlobal('files', ['/collection']);
    vi.stubGlobal('scope', new URL(origine));
    vi.stubGlobal('cacheName', 'musee-2046:/:actuel');
    vi.stubGlobal('caches', {
      open: vi.fn().mockResolvedValue(cache),
      keys: vi.fn().mockResolvedValue(['musee-2046:/:ancien', 'musee-2046:/:actuel', 'autre-app']),
      delete: vi.fn().mockResolvedValue(true),
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue('réseau'));
    await import('../public/assets/worker.js');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function handler(event) {
    return ecouter.mock.calls.find(([type]) => type === event)[1];
  }

  function demanderEtat(origin) {
    const postMessage = vi.fn();
    const waitUntil = vi.fn();
    const recevoir = handler('message');
    recevoir({ origin, data: 'offline-status', ports: [{ postMessage }], waitUntil });
    return { postMessage, waitUntil };
  }

  it('ignore une origine étrangère', () => {
    const { postMessage, waitUntil } = demanderEtat('https://autre.example');
    expect(waitUntil).not.toHaveBeenCalled();
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('confirme que la page est disponible depuis sa propre origine', async () => {
    const { postMessage, waitUntil } = demanderEtat(origine);
    await waitUntil.mock.calls[0][0];
    expect(postMessage).toHaveBeenCalledWith(true);
  });

  it('détecte une ressource manquante', async () => {
    cache.keys.mockResolvedValue([]);
    const { postMessage, waitUntil } = demanderEtat(origine);
    await waitUntil.mock.calls[0][0];
    expect(postMessage).toHaveBeenCalledWith(false);
  });

  it('installe le cache avant d’activer la nouvelle version du service worker', async () => {
    const waitUntil = vi.fn();
    handler('install')({ waitUntil });
    await waitUntil.mock.calls[0][0];
    const [request] = cache.addAll.mock.calls[0][0];
    expect(request.url).toBe(page);
    expect(request.cache).toBe('reload');
    expect(self.skipWaiting).toHaveBeenCalledOnce();
  });

  it('ne supprime que les anciens caches de cette application', async () => {
    const waitUntil = vi.fn();
    handler('activate')({ waitUntil });
    await waitUntil.mock.calls[0][0];
    expect(caches.delete.mock.calls).toEqual([['musee-2046:/:ancien']]);
    expect(self.clients.claim).toHaveBeenCalledOnce();
  });

  it('ignore les messages hors protocole et les messages sans canal de réponse', () => {
    const waitUntil = vi.fn();
    const port = { postMessage: vi.fn() };
    handler('message')({ origin: origine, data: 'autre', ports: [port], waitUntil });
    handler('message')({ origin: origine, data: 'offline-status', ports: [], waitUntil });
    expect(waitUntil).not.toHaveBeenCalled();
    expect(port.postMessage).not.toHaveBeenCalled();
  });

  it('sert une navigation depuis le cache sans tenir compte de sa query string', async () => {
    const respondWith = vi.fn();
    cache.match.mockResolvedValue('cache');
    handler('fetch')({ request: { url: page + '?source=visite', method: 'GET', mode: 'navigate' }, respondWith });
    expect(await respondWith.mock.calls[0][0]).toBe('cache');
    expect(cache.match).toHaveBeenCalledWith(page);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('utilise le réseau si une ressource connue manque dans le cache', async () => {
    const respondWith = vi.fn();
    const request = new Request(page);
    cache.match.mockResolvedValue(undefined);
    handler('fetch')({ request, respondWith });
    expect(await respondWith.mock.calls[0][0]).toBe('réseau');
    expect(fetch).toHaveBeenCalledWith(request);
  });

  it('ignore les requêtes inconnues et les écritures', () => {
    const respondWith = vi.fn();
    handler('fetch')({ request: new Request(origine + '/inconnue'), respondWith });
    handler('fetch')({ request: new Request(page, { method: 'POST' }), respondWith });
    expect(respondWith).not.toHaveBeenCalled();
  });
});

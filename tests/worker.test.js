import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('état du service worker hors connexion', () => {
  const origine = 'https://musee.example';
  const page = origine + '/collection';
  let ecouter;
  let cache;

  beforeEach(async () => {
    vi.resetModules();
    ecouter = vi.fn();
    cache = { keys: vi.fn().mockResolvedValue([{ url: page }]) };
    vi.stubGlobal('self', { location: { origin: origine }, addEventListener: ecouter });
    vi.stubGlobal('files', ['/collection']);
    vi.stubGlobal('scope', new URL(origine));
    vi.stubGlobal('cacheName', 'musee-2046:test');
    vi.stubGlobal('caches', { open: vi.fn().mockResolvedValue(cache) });
    await import('../public/assets/worker.js');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function demanderEtat(origin) {
    const postMessage = vi.fn();
    const waitUntil = vi.fn();
    const recevoir = ecouter.mock.calls.find(([type]) => type === 'message')[1];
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
});

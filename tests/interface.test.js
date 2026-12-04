// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import catalogue from '../public/assets/catalogue.json';

const passportKey = 'musee-2046:passport';
const select = selector => document.querySelector(selector);
const importInterface = () => import('../public/assets/app.js');

function setPage(content) {
  document.body.innerHTML = content + '<small id="offline-state"></small>';
}

function setNavigator(name, value) {
  Object.defineProperty(navigator, name, { configurable: true, value });
}

beforeEach(() => {
  vi.resetModules();
  window.history.replaceState(null, '', '/');
  localStorage.clear();
  document.body.dataset.itemBase = '/objet/item-placeholder';
  document.body.dataset.worker = '/sw.js';
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => catalogue,
  }));
});

afterEach(() => {
  for (const name of ['clipboard', 'share', 'serviceWorker']) {
    delete navigator[name];
  }
  vi.unstubAllGlobals();
});

describe('visite par jetons', () => {
  function prepareTokens() {
    const controls = Object.keys(catalogue.themes).map(id => `
      <button type="button" data-theme="${id}" data-delta="-1">Retirer</button>
      <output id="count-${id}"></output>
      <button type="button" data-theme="${id}" data-delta="1">Ajouter</button>
    `).join('');
    setPage(`<form id="tokens">
      <div class="chip-display">${'<span></span>'.repeat(5)}</div>
      <p id="remaining"></p>${controls}
      <button type="submit">Distribuer</button><button type="reset">Réinitialiser</button>
    </form><p id="token-state"></p><ol id="recommendations"></ol>`);
  }

  it('impose cinq jetons, affiche leur répartition et permet de les réinitialiser', async () => {
    prepareTokens();
    await importInterface();
    const ajouter = id => select(`[data-theme="${id}"][data-delta="1"]`).click();

    const distribuer = select('#tokens [type=submit]');
    expect(distribuer.disabled).toBe(true);
    for (let i = 0; i < 3; i++) ajouter('eau');
    ajouter('sante');
    expect(select('#remaining').textContent).toBe('1 jeton à placer');
    ajouter('energie');
    expect(document.activeElement).toBe(distribuer);
    expect(select('#count-eau').value).toBe('3');
    distribuer.click();

    await vi.waitFor(() => {
      expect(document.querySelectorAll('#recommendations li')).toHaveLength(3);
    });
    expect(select('#recommendations a').getAttribute('href')).toBe('/objet/rosee');

    select('#tokens [type=reset]').click();
    expect(distribuer.disabled).toBe(true);
    expect(select('#recommendations').children).toHaveLength(0);
    expect(select('#remaining').textContent).toBe('5 jetons à placer');
  });

  it('ignore une soumission incomplète et un résultat reçu après la remise à zéro', async () => {
    let livrer;
    fetch.mockReturnValue(new Promise(resolve => { livrer = resolve; }));
    prepareTokens();
    await importInterface();
    select('#tokens').requestSubmit();
    expect(fetch).not.toHaveBeenCalled();
    const plus = select('[data-theme=eau][data-delta="1"]');
    plus.click();
    select('[data-theme=eau][data-delta="-1"]').click();
    expect(document.activeElement).toBe(plus);
    for (let i = 0; i < 5; i++) plus.click();
    select('#tokens').requestSubmit();
    select('#tokens').requestSubmit();
    expect(fetch).toHaveBeenCalledOnce();
    select('#tokens').reset();
    livrer({ ok: true, json: async () => catalogue });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(select('#recommendations').children).toHaveLength(0);
    expect(select('#remaining').textContent).toBe('5 jetons à placer');
  });

  it('signale un objet déjà connu et les salles sans jeton', async () => {
    const toutesLesFiches = catalogue.items.map(item => item.id);
    localStorage.setItem(passportKey, JSON.stringify(toutesLesFiches));
    prepareTokens();
    await importInterface();
    for (let i = 0; i < 5; i++) select('[data-theme=eau][data-delta="1"]').click();
    select('#tokens').requestSubmit();
    await vi.waitFor(() => expect(select('#recommendations').textContent).toContain('Salle complémentaire.'));
    expect(select('#recommendations').textContent).toContain('Déjà consulté.');
  });

  it('annonce un échec du catalogue et autorise un nouvel essai', async () => {
    fetch.mockResolvedValueOnce({ ok: false });
    prepareTokens();
    await importInterface();
    for (let i = 0; i < 5; i++) select('[data-theme=eau][data-delta="1"]').click();
    const distribuer = select('#tokens [type=submit]');
    distribuer.click();
    await vi.waitFor(() => expect(select('#token-state').textContent).toContain('Catalogue indisponible'));
    expect(distribuer.disabled).toBe(false);
    distribuer.click();
    await vi.waitFor(() => expect(select('#recommendations').children).toHaveLength(3));
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('passeport et partage', () => {
  it('enregistre une fiche sans doublon et copie son adresse canonique', async () => {
    window.history.replaceState(null, '', '/objet/rosee?suivi=1#fiche');
    localStorage.setItem(passportKey, JSON.stringify(['sentinel', 'rosee', false]));
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator('clipboard', { writeText });
    setPage('<article data-visited="rosee"></article><button data-share hidden>Partager</button><p id="share-state"></p>');
    await importInterface();
    expect(JSON.parse(localStorage.getItem(passportKey))).toEqual(['sentinel', 'rosee']);
    expect(select('[data-share]').hidden).toBe(false);
    select('[data-share]').click();
    await vi.waitFor(() => expect(select('#share-state').textContent).toBe('Lien copié.'));
    expect(writeText).toHaveBeenCalledWith(location.origin + '/objet/rosee');
  });

  it('traite le partage natif annulé et fournit un recours en cas d’erreur', async () => {
    const share = vi.fn()
      .mockRejectedValueOnce(new DOMException('Annulé', 'AbortError'))
      .mockRejectedValueOnce(new Error('Partage indisponible'));
    setNavigator('share', share);
    setPage('<button data-share hidden>Partager</button><p id="share-state"></p>');
    await importInterface();
    select('[data-share]').click();
    expect(share).toHaveBeenCalledOnce();
    expect(select('#share-state').textContent).toBe('');
    select('[data-share]').click();
    await vi.waitFor(() => expect(select('#share-state').textContent).toContain('barre du navigateur'));
  });

  it('continue avec un passeport vide si le stockage local est corrompu', async () => {
    localStorage.setItem(passportKey, '{');
    setPage('<article data-visited="rosee"></article>');
    await importInterface();
    expect(JSON.parse(localStorage.getItem(passportKey))).toEqual(['rosee']);
  });

  it('annonce un échec de la suppression des visites', async () => {
    localStorage.setItem(passportKey, JSON.stringify(['rosee', 'vaccin-rts']));
    setPage('<p id="passport-status"></p><ul id="visited-items"></ul><button id="reset-passport" hidden>Effacer</button>');
    await importInterface();
    await vi.waitFor(() => expect(select('#passport-status').textContent).toContain('2 salles explorées'));
    const ecrire = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Stockage bloqué'); });
    try {
      select('#reset-passport').click();
      expect(select('#passport-status').textContent).toContain('stockage local est indisponible');
      expect(select('#visited-items').children).toHaveLength(2);
    } finally {
      ecrire.mockRestore();
    }
  });

  it('annonce un catalogue de passeport indisponible', async () => {
    fetch.mockRejectedValueOnce(new Error('Pas de réseau'));
    setPage('<p id="passport-status"></p><ul id="visited-items"></ul><button id="reset-passport" hidden>Effacer</button>');
    await importInterface();
    await vi.waitFor(() => expect(select('#passport-status').textContent).toContain('Impossible de charger'));
  });

  it('affiche le tampon acquis et efface les visites à la demande', async () => {
    localStorage.setItem(passportKey, JSON.stringify(['rosee']));
    setPage(`<div class="interactive-split"><a class="button" href="/collection">Collection</a>
      <p id="passport-status"></p><ul id="visited-items"></ul>
      <div data-stamp="eau"><small></small></div>
      <div data-stamp="sante"><small></small></div>
      <button id="reset-passport" hidden>Effacer</button></div>`);
    await importInterface();
    await vi.waitFor(() => expect(select('#visited-items a').textContent).toBe('Les Jardins de rosée'));
    expect(select('[data-stamp=eau]').hasAttribute('data-complete')).toBe(true);
    expect(select('[data-stamp=sante] small').textContent).toBe('À explorer');

    select('#reset-passport').click();
    expect(JSON.parse(localStorage.getItem(passportKey))).toEqual([]);
    expect(select('#visited-items').children).toHaveLength(0);
    expect(select('#reset-passport').hidden).toBe(true);
    expect(document.activeElement).toBe(select('.interactive-split a'));
  });
});

describe('guide de poche', () => {
  it('ouvre une recherche liée, propose des exemples et refuse une question hors corpus', async () => {
    window.history.replaceState(null, '', '/defis/frugal-ai#q=paludisme');
    setPage(`<form id="guide-form"><input><button>Rechercher</button></form>
      <button data-question="Comment récupérer l’eau de l’air ?">Eau de l’air</button>
      <p id="guide-state"></p><ol id="guide-results"></ol>`);
    await importInterface();
    await vi.waitFor(() => expect(select('#guide-results').textContent).toContain('Fait historique'));
    expect(select('#guide-results').textContent).toContain('OMS');

    select('[data-question]').click();
    await vi.waitFor(() => expect(select('#guide-results').textContent).toContain('Les Jardins de rosée'));
    expect(select('#guide-results').textContent).toContain('Fiction prospective');

    select('#guide-form input').value = 'Qui a gagné la Coupe du monde de football ?';
    select('#guide-form').requestSubmit();
    await vi.waitFor(() => expect(select('#guide-state').textContent).toContain('pas trouvé de source suffisante'));
    expect(select('#guide-results').children).toHaveLength(0);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

it('le guide privilégie la dernière recherche envoyée pendant le chargement', async () => {
  let livrer;
  fetch.mockReturnValue(new Promise(resolve => { livrer = resolve; }));
  setPage('<form id="guide-form"><input><button>Rechercher</button></form><p id="guide-state"></p><ol id="guide-results"></ol>');
  await importInterface();
  select('#guide-form input').value = 'paludisme';
  select('#guide-form').requestSubmit();
  select('#guide-form input').value = 'Jardins de rosée';
  select('#guide-form').requestSubmit();
  livrer({ ok: true, json: async () => catalogue });
  await vi.waitFor(() => expect(select('#guide-results').textContent).toContain('Les Jardins de rosée'));
  expect(select('#guide-results').textContent).not.toContain('OMS');
});

it('le guide indique comment préparer une recherche si le catalogue manque', async () => {
  fetch.mockRejectedValueOnce(new Error('Pas de réseau'));
  setPage('<form id="guide-form"><input><button>Rechercher</button></form><p id="guide-state"></p><ol id="guide-results"></ol>');
  await importInterface();
  select('#guide-form input').value = 'paludisme';
  select('#guide-form').requestSubmit();
  await vi.waitFor(() => expect(select('#guide-state').textContent).toContain('Catalogue indisponible'));
});

describe('préparation hors connexion', () => {
  it('vérifie la présence des ressources avant d’annoncer que la visite est prête', async () => {
    const worker = {
      state: 'activated',
      postMessage: vi.fn((message, [port]) => { port.repondre(false); }),
    };
    vi.stubGlobal('MessageChannel', class {
      constructor() {
        this.port1 = { close: vi.fn() };
        this.port2 = { repondre: data => this.port1.onmessage({ data }) };
      }
    });
    const register = vi.fn().mockResolvedValue({ active: worker });
    setNavigator('serviceWorker', { register });
    setPage('<button data-offline hidden>Préparer le hors connexion</button>');
    await importInterface();

    select('[data-offline]').click();
    await vi.waitFor(() => expect(select('#offline-state').textContent).toContain('Préparation incomplète'));
    expect(select('[data-offline]').disabled).toBe(false);

    worker.postMessage.mockImplementation((message, [port]) => { port.repondre(true); });
    select('[data-offline]').click();
    await vi.waitFor(() => expect(select('#offline-state').textContent).toBe('Visite disponible hors connexion.'));
    expect(register).toHaveBeenCalledWith('/sw.js');
    expect(worker.postMessage).toHaveBeenCalledWith('offline-status', expect.any(Array));
  });

  it('attend l’activation après l’installation et vérifie aussi un contrôleur déjà prêt', async () => {
    vi.stubGlobal('MessageChannel', class {
      constructor() {
        this.port1 = { close: vi.fn() };
        this.port2 = { repondre: data => this.port1.onmessage({ data }) };
      }
    });
    const worker = new EventTarget();
    worker.state = 'installing';
    worker.postMessage = vi.fn((message, [port]) => { port.repondre(true); });
    const register = vi.fn().mockResolvedValue({ installing: worker });
    setNavigator('serviceWorker', { register });
    setPage('<button data-offline hidden>Préparer le hors connexion</button>');
    await importInterface();
    select('[data-offline]').click();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(worker.postMessage).not.toHaveBeenCalled();
    worker.state = 'activated';
    worker.dispatchEvent(new Event('statechange'));
    await vi.waitFor(() => expect(select('#offline-state').textContent).toBe('Visite disponible hors connexion.'));

    vi.resetModules();
    setNavigator('serviceWorker', { controller: worker });
    setPage('<button data-offline hidden>Préparer le hors connexion</button>');
    await importInterface();
    await vi.waitFor(() => expect(select('[data-offline]').textContent).toBe('Hors connexion prêt'));
  });

  it('annonce une préparation interrompue lorsque le navigateur ne fournit aucun worker', async () => {
    setNavigator('serviceWorker', { register: vi.fn().mockResolvedValue({}) });
    setPage('<button data-offline hidden>Préparer le hors connexion</button>');
    await importInterface();
    select('[data-offline]').click();
    await vi.waitFor(() => expect(select('#offline-state').textContent).toContain('Préparation incomplète'));
  });
});

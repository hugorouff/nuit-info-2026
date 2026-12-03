import {JETONS, recommend, search, searchIndex} from './moteur.js';

const page = document.body.dataset;
const passportKey = 'musee-2046:passport';
const itemUrl = id => page.itemBase.replace(/item-placeholder$/, encodeURIComponent(id));
let pendingCatalogue;

function catalogue() {
  pendingCatalogue ??= fetch(new URL('./catalogue.json', import.meta.url)).then(response => {
    if (!response.ok) throw new Error('Catalogue indisponible');
    return response.json();
  }).catch(error => {
    pendingCatalogue = undefined;
    throw error;
  });
  return pendingCatalogue;
}

function visitedItems() {
  try {
    const saved = JSON.parse(localStorage.getItem(passportKey) ?? '[]');
    return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function updatePassport(ids) {
  try {
    localStorage.setItem(passportKey, JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}

function itemLink(item) {
  const link = document.createElement('a');
  link.href = itemUrl(item.id);
  link.textContent = item.title;
  return link;
}

function itemResult(item, description, detail) {
  const row = document.createElement('li');
  const label = document.createElement('small');
  label.textContent = item.year + ' · ' + (item.status === 'historique' ? 'Fait historique' : 'Fiction prospective');
  const paragraph = document.createElement('p');
  paragraph.textContent = description;
  row.append(label, itemLink(item), paragraph);
  if (detail) {
    const more = document.createElement('small');
    more.textContent = detail;
    row.append(more);
  }
  return row;
}

const tokens = document.querySelector('#tokens');
if (tokens) {
  const controls = [...tokens.querySelectorAll('[data-delta]')];
  const allocation = Object.fromEntries(controls.map(control => [control.dataset.theme, 0]));
  const results = document.querySelector('#recommendations');
  const message = document.querySelector('#token-state');
  const submit = tokens.querySelector('[type=submit]');
  const total = () => Object.values(allocation).reduce((sum, value) => sum + value, 0);
  let request = 0;
  let busy = false;

  function renderTokens() {
    const remaining = JETONS - total();
    controls.forEach(control => {
      const current = allocation[control.dataset.theme];
      control.disabled = Number(control.dataset.delta) < 0 ? current === 0 : remaining === 0;
      document.querySelector('#count-' + control.dataset.theme).value = current;
    });
    tokens.querySelectorAll('.chip-display span').forEach((chip, i) => chip.classList.toggle('used', i >= remaining));
    document.querySelector('#remaining').textContent = remaining === 0 ? 'Vos cinq jetons sont placés' :
      remaining + (remaining === 1 ? ' jeton à placer' : ' jetons à placer');
    submit.disabled = remaining !== 0 || busy;
  }

  function clearRecommendations() {
    request++;
    busy = false;
    results.replaceChildren();
    message.textContent = 'Placez vos cinq jetons pour révéler trois cartes.';
    renderTokens();
  }

  controls.forEach(control => control.addEventListener('click', () => {
    const theme = control.dataset.theme;
    const value = Number(control.dataset.delta);
    allocation[theme] += value;
    clearRecommendations();
    if (control.disabled) {
      const usable = controls.find(other => other.dataset.theme === theme && !other.disabled);
      (value > 0 && total() === JETONS ? submit : usable)?.focus();
    }
  }));
  tokens.addEventListener('reset', () => {
    for (const id of Object.keys(allocation)) allocation[id] = 0;
    clearRecommendations();
  });
  tokens.addEventListener('submit', async event => {
    event.preventDefault();
    if (total() !== JETONS || busy) return;
    const run = ++request;
    const selected = {...allocation};
    busy = true;
    renderTokens();
    message.textContent = 'Préparation du circuit…';
    try {
      const cards = recommend(await catalogue(), selected, visitedItems());
      if (run !== request) return;
      results.replaceChildren(...cards.map(({item, priority, discovery}) => itemResult(item, item.intro,
        (priority ? priority + ' jeton' + (priority === 1 ? '' : 's') + ' sur cette salle.' : 'Salle complémentaire.') +
        (discovery ? ' Première découverte. ' : ' Déjà consulté. ') + 'Compromis · ' + item.tradeoff)));
      message.textContent = cards.length + ' cartes tirées. Ouvrez la première pour commencer la visite.';
    } catch {
      if (run === request) message.textContent = 'Catalogue indisponible. Réessayez après avoir préparé le hors connexion.';
    } finally {
      if (run === request) {
        busy = false;
        renderTokens();
      }
    }
  });
  renderTokens();
}

const visited = document.querySelector('[data-visited]');
if (visited) updatePassport([...new Set([...visitedItems(), visited.dataset.visited])]);

const passport = document.querySelector('#passport-status');
if (passport) {
  const reset = document.querySelector('#reset-passport');
  const list = document.querySelector('#visited-items');
  function renderPassport(data) {
    const seen = new Set(visitedItems());
    const items = data.items.filter(item => seen.has(item.id));
    const rooms = new Set(items.map(item => item.theme));
    passport.textContent = items.length ? rooms.size + (rooms.size === 1 ? ' salle explorée sur ' : ' salles explorées sur ') + Object.keys(data.themes).length :
      'Ouvrez un objet pour enregistrer votre première visite.';
    document.querySelectorAll('[data-stamp]').forEach(stamp => {
      const complete = rooms.has(stamp.dataset.stamp);
      stamp.toggleAttribute('data-complete', complete);
      stamp.querySelector('small').textContent = complete ? 'Visitée' : 'À explorer';
    });
    list.replaceChildren(...items.map(item => {
      const row = document.createElement('li');
      row.append(itemLink(item));
      return row;
    }));
    reset.hidden = items.length === 0;
  }
  catalogue().then(data => {
    renderPassport(data);
    reset.addEventListener('click', () => {
      if (!updatePassport([])) {
        passport.textContent = 'Le stockage local est indisponible.';
        return;
      }
      renderPassport(data);
      document.querySelector('.interactive-split a.button').focus();
    });
  }).catch(() => { passport.textContent = 'Impossible de charger le catalogue.'; });
}

const guide = document.querySelector('#guide-form');
if (guide) {
  const input = guide.querySelector('input');
  const state = document.querySelector('#guide-state');
  const results = document.querySelector('#guide-results');
  let index;
  let run = 0;
  async function ask() {
    const current = ++run;
    const question = input.value.trim().slice(0, 180);
    results.replaceChildren();
    state.textContent = 'Recherche en cours…';
    try {
      index ??= searchIndex(await catalogue());
      if (current !== run) return;
      const matches = search(index, question);
      results.replaceChildren(...matches.map(item => itemResult(item, item.body, item.sourceLabel ?? 'Scénario original du musée')));
      state.textContent = matches.length ? matches.length + (matches.length === 1 ? ' fiche trouvée.' : ' fiches trouvées.') :
        'Je n’ai pas trouvé de source suffisante. Précisez le nom d’un objet ou le sujet de votre question.';
    } catch {
      if (current === run) state.textContent = 'Catalogue indisponible. Préparez le hors connexion lors d’une visite connectée.';
    }
  }
  guide.addEventListener('submit', event => { event.preventDefault(); void ask(); });
  document.querySelectorAll('[data-question]').forEach(button => button.addEventListener('click', () => {
    input.value = button.dataset.question;
    guide.requestSubmit();
  }));
  const initial = new URLSearchParams(location.hash.slice(1)).get('q');
  if (initial) {
    input.value = initial.slice(0, 180);
    void ask();
  }
}

const share = document.querySelector('[data-share]');
if (share && (navigator.clipboard || navigator.share)) {
  share.hidden = false;
  share.addEventListener('click', async () => {
    const state = document.querySelector('#share-state');
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({title: document.title, url});
      else {
        await navigator.clipboard.writeText(url);
        state.textContent = 'Lien copié.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') state.textContent = 'Vous pouvez copier l’adresse de cette fiche dans la barre du navigateur.';
    }
  });
}

const offline = [...document.querySelectorAll('[data-offline]')];
const offlineState = document.querySelector('#offline-state');

function workerStatus(worker) {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => { channel.port1.close(); resolve(false); }, 2500);
    channel.port1.onmessage = event => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(event.data === true);
    };
    worker.postMessage('offline-status', [channel.port2]);
  });
}

function waitForWorker(registration) {
  const worker = registration.installing || registration.waiting || registration.active;
  if (!worker) return Promise.reject(new Error('Service worker indisponible'));
  if (worker.state === 'activated') return Promise.resolve(worker);

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(null), 30000);
    function finish(active) {
      clearTimeout(timeout);
      worker.removeEventListener('statechange', onState);
      if (active) resolve(active);
      else reject(new Error('Installation incomplète'));
    }
    function onState() {
      if (worker.state === 'activated') finish(worker);
      else if (worker.state === 'redundant') finish(null);
    }
    worker.addEventListener('statechange', onState);
    onState();
  });
}

if ('serviceWorker' in navigator) {
  offline.forEach(button => {
    button.hidden = false;
    button.addEventListener('click', async () => {
      offline.forEach(control => { control.disabled = true; });
      offlineState.textContent = 'Téléchargement de la visite…';
      try {
        const registration = await navigator.serviceWorker.register(page.worker);
        const worker = await waitForWorker(registration);
        if (!await workerStatus(worker)) throw new Error('Cache incomplet');
        offlineState.textContent = 'Visite disponible hors connexion.';
        offline.forEach(control => { control.textContent = 'Hors connexion prêt'; });
      } catch {
        offlineState.textContent = 'Préparation incomplète. Vérifiez la connexion et réessayez.';
      } finally {
        offline.forEach(control => { control.disabled = false; });
      }
    });
  });
  if (navigator.serviceWorker.controller) {
    workerStatus(navigator.serviceWorker.controller).then(ready => {
      if (ready && !offlineState.textContent) {
        offlineState.textContent = 'Visite disponible hors connexion.';
        offline.forEach(control => { control.textContent = 'Hors connexion prêt'; });
      }
    });
  }
} else {
  offlineState.textContent = 'Hors connexion disponible depuis une adresse HTTPS ou localhost.';
}

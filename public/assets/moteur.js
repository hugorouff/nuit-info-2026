export const JETONS = 5;

const wordsToIgnore = new Set(('a au aux avec c ce ces comment dans de des du elle en est et eux il je l la le les leur lui m me moi n ne nos notre ou par pas pour qu que quel quelle quels quelles qui s sa se ses son sur t ta te tes toi ton tu un une vos votre vous y').split(' '));
const synonyms = new Map(Object.entries({
  recuperer: 'captage', capter: 'captage', collecte: 'captage', collecter: 'captage',
  malaria: 'paludisme', antipaludique: 'paludisme', moustiquaires: 'moustiquaire',
  panneaux: 'photovoltaique', stocker: 'stockage', stocke: 'stockage',
  soigner: 'soin', soins: 'soin', hopitaux: 'hopital'
}));

export function terms(text) {
  return [...new Set(text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .split(/[^a-z0-9]+/)
    .filter(word => word.length > 1 && !wordsToIgnore.has(word))
    .map(word => synonyms.get(word) ?? word))];
}

export function searchIndex(catalogue) {
  return catalogue.items.map(item => ({
    item,
    title: new Set(terms(item.title)),
    keywords: new Set(terms(item.keywords)),
    intro: new Set(terms(item.intro)),
    body: new Set(terms(item.body)),
    theme: new Set(terms(catalogue.themes[item.theme].label)),
  }));
}

export function search(index, query) {
  const tokens = terms(query);
  if (!tokens.length) return [];
  const frequencies = new Map(tokens.map(word => [word,
    index.filter(entry => ['title', 'keywords', 'intro', 'body'].some(field => entry[field].has(word))).length
  ]));
  const results = index.map(entry => {
    let score = 0;
    let matched = 0;
    for (const word of tokens) {
      const weight = entry.title.has(word) ? 5 : entry.keywords.has(word) ? 4 :
        entry.intro.has(word) ? 3 : entry.body.has(word) ? 2 : entry.theme.has(word) ? 1 : 0;
      if (weight) matched++;
      score += weight * (1 + Math.log((index.length + 1) / (frequencies.get(word) + 1)));
    }
    return {item: entry.item, score, matched};
  }).filter(result => result.score >= 4 && result.matched >= Math.ceil(tokens.length / 2))
    .sort((a, b) => b.score - a.score || a.item.year - b.item.year);
  if (!results.length) return [];
  const minimum = results[0].score * 0.62;
  return results.filter(result => result.score >= minimum).slice(0, 3).map(result => result.item);
}

export function recommend(catalogue, allocation, visited = []) {
  const themeIds = Object.keys(catalogue.themes);
  const values = themeIds.map(id => allocation[id]);
  if (Object.keys(allocation).length !== themeIds.length ||
      values.some(value => !Number.isInteger(value) || value < 0 || value > JETONS) ||
      values.reduce((total, value) => total + value, 0) !== JETONS) return [];
  const visitedIds = new Set(visited);
  return themeIds.sort((a, b) => allocation[b] - allocation[a]).flatMap(theme => {
    const candidates = catalogue.items.filter(item => item.theme === theme);
    const priority = allocation[theme];
    candidates.sort((a, b) =>
      Number(visitedIds.has(a.id)) - Number(visitedIds.has(b.id)) ||
      (priority >= 2 ? b.year - a.year : a.year - b.year));
    if (!candidates.length) return [];
    return [{item: candidates[0], priority, discovery: !visitedIds.has(candidates[0].id)}];
  });
}

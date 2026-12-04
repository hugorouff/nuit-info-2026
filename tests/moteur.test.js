import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {recommend, search, searchIndex, terms} from '../public/assets/moteur.js';

const catalogue = JSON.parse(readFileSync(new URL('../public/assets/catalogue.json', import.meta.url), 'utf8'));
const index = searchIndex(catalogue);

describe('Guide de poche', () => {
  it('retrouve le captage de rosée à partir d’une question formulée autrement', () => {
    expect(search(index, 'Comment récupérer l’eau de l’air ?')[0]).toMatchObject({id: 'rosee', status: 'fiction'});
  });

  it('retrouve le vaccin historique et sa source', () => {
    expect(search(index, 'Quel vaccin contre la malaria ?')[0]).toMatchObject({
      id: 'vaccin-rts', status: 'historique', sourceLabel: expect.stringContaining('OMS')
    });
  });

  it('retrouve le stockage solaire', () => {
    expect(search(index, 'Comment stocker le surplus solaire ?')[0].id).toBe('batteries');
  });

  it('refuse une question hors sujet', () => {
    expect(search(index, 'Quelle est la population du Vatican ?')).toEqual([]);
  });

  it('normalise les accents et élimine les répétitions', () => {
    expect(terms('Les panneaux photovoltaïques, panneaux')).toEqual(['photovoltaique', 'photovoltaiques']);
    expect(search(index, '   ')).toEqual([]);
  });
});

describe('Jetons du futur', () => {
  it('donne la priorité choisie tout en couvrant trois salles', () => {
    const cards = recommend(catalogue, {eau: 5, sante: 0, energie: 0});
    expect(cards.map(card => card.item.theme)).toEqual(['eau', 'sante', 'energie']);
    expect(cards[0]).toMatchObject({item: {id: 'rosee'}, priority: 5});
  });

  it('favorise une nouvelle découverte dans une même salle', () => {
    const [card] = recommend(catalogue, {eau: 3, sante: 0, energie: 2}, ['rosee']);
    expect(card.item.id).toBe('lavoirs');
    expect(card.discovery).toBe(true);
  });

  it.each([
    {eau: 5, sante: 5, energie: 0},
    {eau: -1, sante: 3, energie: 3},
    {eau: 1.5, sante: 1.5, energie: 2},
    {eau: 2, sante: 1},
    {eau: 5, sante: 0, energie: 0, autre: 0}
  ])('refuse une allocation invalide %j', allocation => {
    expect(recommend(catalogue, allocation)).toEqual([]);
  });

  it('évite une salle vide et signale une carte déjà vue', () => {
    const data = {...catalogue, items: catalogue.items.filter(item => item.id === 'rosee')};
    expect(recommend(data, {eau: 5, sante: 0, energie: 0}, ['rosee'])).toEqual([
      {item: data.items[0], priority: 5, discovery: false}
    ]);
  });
});

it('départage deux cartels au même score selon leur année', () => {
  const index = searchIndex({
    themes: { eau: { label: 'Eaux littorales' } },
    items: [
      { id: 'b', year: 2046, theme: 'eau', title: 'Delta', keywords: '', intro: '', body: '' },
      { id: 'a', year: 2020, theme: 'eau', title: 'Delta', keywords: '', intro: '', body: '' },
      { id: 'c', year: 2030, theme: 'eau', title: 'Archivage', keywords: '', intro: 'Estuaire', body: '' },
    ],
  });
  expect(search(index, 'delta').map(item => item.id)).toEqual(['a', 'b']);
  expect(search(index, 'estuaire').map(item => item.id)).toEqual(['c']);
  expect(search(index, 'littorales')).toEqual([]);
});

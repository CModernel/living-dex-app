import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PokemonDataset, PokemonEntry } from './data.js'
import { countsForFamily, familyCoverage, familyIndex, familyMembers, hasFamilyData, ownedFamilyForms } from './family.js'

let next = 0
const entry = (slug: string, dex: string, line: string, extra: Partial<PokemonEntry> = {}): PokemonEntry =>
  ({ slug, name: slug, dex, line, region: null, isAlternateForm: false, isGenderVariant: false, isRegionalForm: false, sortIndex: next++, ...extra }) as PokemonEntry
const form = { isAlternateForm: true }
const female = { isGenderVariant: true }
const alola = { isAlternateForm: true, isRegionalForm: true, region: 'alola' }

const all = [
  entry('ivysaur', '0002', 'bulbasaur'),
  entry('venusaur', '0003', 'bulbasaur'),
  entry('venusaur-f', '0003', 'bulbasaur', female),
  entry('pikachu', '0025', 'pikachu'),
  entry('raichu', '0026', 'pikachu'),
  entry('raichu-alola', '0026', 'raichu-alola', alola),
  entry('eevee', '0133', 'eevee'),
  entry('vaporeon', '0134', 'eevee'),
  entry('jolteon', '0135', 'eevee'),
  entry('pichu', '0172', 'pikachu'),
  entry('unown-a', '0201', 'unown-a'),
  entry('unown-b', '0201', 'unown-b', form),
  entry('shellos-east', '0422', 'shellos-east', form),
  entry('gastrodon-west', '0423', 'shellos-west'),
  entry('gastrodon-east', '0423', 'shellos-east', form),
  entry('type-null', '0772', 'type-null', { evolvesTo: ['silvally'] }),
  entry('silvally', '0773', 'silvally'),
  entry('cosmog', '0789', 'cosmog', { evolvesTo: ['cosmoem', 'solgaleo', 'lunala'] }),
  entry('cosmoem', '0790', 'cosmoem', { evolvesTo: ['solgaleo', 'lunala'] }),
  entry('solgaleo', '0791', 'solgaleo'),
  entry('lunala', '0792', 'lunala'),
  entry('gimmighoul', '0999', 'gimmighoul', { evolvesTo: ['gholdengo'] }),
  entry('gimmighoul-roaming', '0999', 'gimmighoul-roaming', { ...form, evolvesTo: ['gholdengo'] }),
  entry('gholdengo', '1000', 'gholdengo'),
]
const dataset = {
  pokemon: Object.fromEntries(all.map((e) => [e.slug, e])),
  lines: { 'raichu-alola': { gives: ['pichu', 'pikachu', 'raichu'] } },
} as unknown as PokemonDataset

const finals = new Set(['venusaur', 'raichu', 'raichu-alola', 'vaporeon', 'jolteon', 'unown-a', 'gastrodon-west', 'silvally', 'solgaleo', 'lunala', 'gholdengo'])
const everySpecies = new Set(all.filter((e) => !e.isGenderVariant && (!e.isAlternateForm || e.isRegionalForm)).map((e) => e.slug))
const cover = (tier: Set<string>, ...owned: string[]) => Object.fromEntries(familyCoverage(familyIndex(dataset, tier), new Set(owned)))

test('an earlier stage or a baby stands for the one in the list', () => {
  assert.deepEqual(cover(finals, 'ivysaur'), { venusaur: 'ivysaur' })
  assert.deepEqual(cover(finals, 'pichu'), { raichu: 'pichu' }) // never the Alolan one
  assert.deepEqual(cover(finals, 'eevee'), { vaporeon: 'eevee', jolteon: 'eevee' })
})

test('one in the list stands for its relatives through an egg', () => {
  assert.deepEqual(cover(finals, 'vaporeon'), { jolteon: 'vaporeon' })
  assert.deepEqual(cover(finals, 'raichu-alola'), { raichu: 'raichu-alola' })
  assert.deepEqual(cover(everySpecies, 'venusaur'), { ivysaur: 'venusaur' })
})

test('something owned is never covered, and the closest relative is the one named', () => {
  assert.deepEqual(cover(finals, 'ivysaur', 'venusaur'), {})
  assert.deepEqual(cover(finals, 'ivysaur', 'venusaur-f'), { venusaur: 'venusaur-f' })
})

test('another form or gender counts where the list keeps one per species, also for what it evolves into', () => {
  assert.deepEqual(cover(finals, 'unown-b'), { 'unown-a': 'unown-b' })
  assert.deepEqual(cover(finals, 'shellos-east'), { 'gastrodon-west': 'shellos-east' })
  const everyForm = new Set([...finals, 'unown-b', 'gastrodon-east'])
  assert.deepEqual(cover(everyForm, 'unown-b'), {})
  assert.deepEqual(cover(everyForm, 'shellos-east'), { 'gastrodon-east': 'shellos-east' })
})

test('without eggs one specimen counts for one, and only from outside the list', () => {
  assert.deepEqual(cover(finals, 'cosmog'), { solgaleo: 'cosmog' })
  assert.deepEqual(cover(finals, 'cosmog', 'cosmoem'), { solgaleo: 'cosmog', lunala: 'cosmoem' })
  assert.deepEqual(cover(finals, 'cosmog', 'solgaleo'), { lunala: 'cosmog' })
  assert.deepEqual(cover(finals, 'type-null'), { silvally: 'type-null' })
  assert.deepEqual(cover(everySpecies, 'type-null'), {})
  assert.deepEqual(cover(everySpecies, 'gimmighoul-roaming'), { gimmighoul: 'gimmighoul-roaming' })
  assert.deepEqual(cover(everySpecies, 'gimmighoul-roaming', 'gimmighoul'), { gholdengo: 'gimmighoul-roaming' })
})

test('the extra rows are the relatives, without the forms and genders that add nothing', () => {
  const rows = [...familyIndex(dataset, finals).rows]
  assert.deepEqual(rows, ['ivysaur', 'pikachu', 'eevee', 'pichu', 'shellos-east', 'type-null', 'cosmog', 'cosmoem', 'gimmighoul'])
})

test("a sheet's family has relatives both ways, and an owned form even if it has no row", () => {
  const index = familyIndex(dataset, finals)
  const members = (slug: string, ...owned: string[]) => familyMembers(index, slug, new Set(owned)).map((e) => e.slug)
  assert.deepEqual(members('venusaur'), ['ivysaur'])
  assert.deepEqual(members('venusaur', 'venusaur-f'), ['ivysaur', 'venusaur-f'])
  assert.deepEqual(members('ivysaur'), ['venusaur'])
  assert.deepEqual(members('raichu'), ['pikachu', 'raichu-alola', 'pichu'])
  assert.deepEqual(members('silvally'), ['type-null'])
  assert.deepEqual(members('solgaleo'), ['cosmog', 'cosmoem'])
})

test('unknown owned slugs and datasets without families are harmless', () => {
  assert.deepEqual(cover(finals, 'missingno'), {})
  const old = { pokemon: { a: { ...entry('a', '0001', ''), line: undefined } } } as unknown as PokemonDataset
  assert.equal(hasFamilyData(old), false)
  assert.equal(hasFamilyData(dataset), true)
  assert.equal(familyCoverage(familyIndex(old, new Set(['a'])), new Set(['a'])).size, 0)
})

test('tells which owned Pokémon outside the list count for it, and which need a row of their own', () => {
  const index = familyIndex(dataset, finals)
  const owned = new Set(['ivysaur', 'raichu', 'pichu', 'venusaur-f', 'cosmog', 'cosmoem', 'solgaleo', 'lunala'])
  const coverage = familyCoverage(index, owned)
  const counts = [...owned].filter((slug) => !finals.has(slug) && countsForFamily(index, coverage, slug))
  assert.deepEqual(counts, ['ivysaur', 'venusaur-f'])
  assert.deepEqual(ownedFamilyForms(index, owned), ['venusaur-f'])
})

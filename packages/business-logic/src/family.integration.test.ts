import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { TIERS } from '@cmodernel/living-dex-tiers'
import type { PokemonDataset, PokemonEntry } from './data.js'
import { countsForFamily, familyCoverage, familyIndex, familyMembers, ownedFamilyForms } from './family.js'
import { ownedProgress } from './progress.js'
import type { TierId } from './layout.js'

// 3.104 against the real Pokémon, not examples: every one of the 1387 in every tier. The expected answer is worked out
// here a second time, from the readable sheet the organizer reviews (pokemon-families.csv), so a mistake in family.ts
// can't hide in both. The sibling repo is always there: @cmodernel/living-dex-tiers comes from it.
const organizer = new URL('../../../../living-dex-organizer/', import.meta.url)
const dataset = JSON.parse(readFileSync(new URL('data/v1/living-form-full-data.json', organizer), 'utf8')) as PokemonDataset
const all = Object.values(dataset.pokemon).sort((a, b) => a.sortIndex - b.sortIndex)
const bySlug = new Map(all.map((e) => [e.slug, e]))
const get = (slug: string) => bySlug.get(slug)!

const sheet = new Map(
  readFileSync(new URL('sheets/evolution/pokemon-families.csv', organizer), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => {
      const [, slug, , gives, evolvesTo] = line.split(',')
      return [slug, { gives: gives.split(' ').filter(Boolean), evolvesTo: evolvesTo.split(' ').filter(Boolean) }] as const
    }),
)

const tiers = (Object.keys(TIERS) as TierId[]).map((id) => {
  const inTier = new Set(all.filter(TIERS[id].predicate).map((e) => e.slug))
  return { id, inTier, index: familyIndex(dataset, inTier) }
})
const tierOf = (id: TierId) => tiers.find((t) => t.id === id)!

const speciesOf = new Map<string, PokemonEntry[]>()
for (const e of all) speciesOf.set(`${e.dex} ${e.region}`, [...(speciesOf.get(`${e.dex} ${e.region}`) ?? []), e])
const sameSpecies = (e: PokemonEntry) => speciesOf.get(`${e.dex} ${e.region}`)!
/** The normal form of a species (of a region). */
const normalForm = (e: PokemonEntry) => sameSpecies(e).find((m) => !m.isGenderVariant)!
const females = all.filter((e) => e.isGenderVariant)

/** Rule 2: what having `slug` means for a list: itself, or the only one of its species when that is the normal form. */
function standsFor(slug: string, inTier: ReadonlySet<string>): string | undefined {
  if (inTier.has(slug)) return slug
  const kept = sameSpecies(get(slug)).filter((e) => inTier.has(e.slug))
  return kept.length === 1 && kept[0] === normalForm(get(slug)) ? kept[0].slug : undefined
}

function expected(slug: string, inTier: ReadonlySet<string>) {
  const { gives, evolvesTo } = sheet.get(slug)!
  // An egg can be of either sex, so whoever gives a species also gives its female (no species without eggs has one here).
  const reached = [slug, ...gives]
  const free = new Set([...reached, ...females.filter((e) => reached.includes(normalForm(e).slug)).map((e) => e.slug)].map((s) => standsFor(s, inTier)).filter((s) => s !== undefined && s !== slug))
  // No eggs: one specimen, so just the first thing it can be.
  const noEggs = evolvesTo.length > 0 && gives.length === 0
  if (noEggs) free.clear()
  const becomes = inTier.has(slug) ? undefined : (noEggs ? [slug, ...evolvesTo] : evolvesTo).map((s) => standsFor(s, inTier)).find((s) => s && !free.has(s))
  return [...free, becomes].filter((s): s is string => s !== undefined).sort()
}

test('the readable sheet has every Pokémon', () => {
  assert.equal(sheet.size, all.length)
  assert.equal(all.length, 1387)
})

for (const { id, inTier, index } of tiers) {
  test(`${id}: each Pokémon on its own marks exactly what its family and species allow`, () => {
    const wrong: string[] = []
    for (const { slug } of all) {
      const covered = [...familyCoverage(index, new Set([slug])).keys()].sort()
      const want = expected(slug, inTier)
      const extra = covered.filter((s) => !want.includes(s))
      const missing = want.filter((s) => !covered.includes(s))
      if (extra.length || missing.length) wrong.push(`${slug}: extra [${extra}] missing [${missing}]`)
    }
    assert.deepEqual(wrong, [])
  })

  test(`${id}: every extra row and every relative in a sheet has a real relation`, () => {
    for (const { slug } of all) {
      const isRow = index.rows.has(slug)
      const gives = expected(slug, inTier)
      if (isRow) assert.ok(!inTier.has(slug) && gives.length > 0, `row ${slug} gives nothing`)
      if (!inTier.has(slug) && gives.length > 0 && !isRow) {
        // Left out only because the normal form next to it gives the same.
        const base = [...expected(normalForm(get(slug)).slug, inTier), normalForm(get(slug)).slug]
        assert.ok(get(slug).isGenderVariant || gives.every((s) => base.includes(s)), `no row for ${slug}`)
      }
      if (!inTier.has(slug) && !isRow) continue
      const mine = new Set([slug, ...gives])
      for (const member of familyMembers(index, slug, new Set())) {
        const theirs = [member.slug, ...expected(member.slug, inTier)]
        const chain = [...mine].some((s) => theirs.includes(s)) || get(slug).evolvesTo?.includes(member.slug) || member.evolvesTo?.includes(slug)
        assert.ok(chain, `${id}: ${member.slug} in the sheet of ${slug}`)
      }
    }
  })
}

// --- Random collections ----------------------------------------------------------------------------------------------

// mulberry32: always the same collections, so a failure can be repeated.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const noEggs = all.filter((e) => sheet.get(e.slug)!.evolvesTo.length > 0)

/** The most targets a set of specimens can fill, one each (tried in every way). */
function bestShare(options: string[][]): number {
  const taken = new Map<string, number>()
  const place = (i: number, seen: Set<string>): boolean =>
    options[i].some((target) => {
      if (seen.has(target)) return false
      seen.add(target)
      const other = taken.get(target)
      if (other !== undefined && !place(other, seen)) return false
      taken.set(target, i)
      return true
    })
  return options.filter((_, i) => place(i, new Set())).length
}

for (const { id, inTier, index } of tiers) {
  test(`${id}: 300 random collections keep the rules`, () => {
    const next = random(104)
    const tierEntries = all.filter((e) => inTier.has(e.slug))
    for (let round = 0; round < 300; round++) {
      const size = next() ** 3
      // Few Pokémon have no eggs, so they get a better chance of being picked.
      const slugs = [...all.filter(() => next() < size), ...noEggs.filter(() => next() < 0.5)].map((e) => e.slug)
      const owned = new Set(slugs)
      const coverage = familyCoverage(index, owned)
      for (const [target, via] of coverage) {
        assert.ok(inTier.has(target), `${target} is not in the list`)
        assert.ok(!owned.has(target), `${target} is already owned`)
        assert.ok(owned.has(via), `${via} is not owned`)
        const { gives, evolvesTo } = sheet.get(via)!
        const reach = [via, ...gives, ...evolvesTo].map((s) => standsFor(s, inTier))
        const female = get(target).isGenderVariant && gives.concat(via, normalForm(get(via)).slug).includes(normalForm(get(target)).slug)
        assert.ok(reach.includes(target) || female, `${via} does not give ${target}`)
      }

      const single = [...owned].filter((s) => !inTier.has(s) && get(s).evolvesTo)
      const byEgg = new Set([...owned].flatMap((s) => [...index.gives.get(s)!]))
      const options = single.map((s) => index.becomes.get(s)!.filter((t) => !owned.has(t) && !byEgg.has(t)))
      const spent = [...coverage].filter(([target]) => !byEgg.has(target)).map(([, via]) => via)
      assert.equal(new Set(spent).size, spent.length, 'a specimen without eggs was used twice')
      assert.equal(spent.length, bestShare(options), 'the specimens without eggs could fill more')

      const shuffled = new Set(slugs.map((s) => [next(), s] as const).sort((a, b) => a[0] - b[0]).map(([, s]) => s))
      assert.deepEqual([...familyCoverage(index, shuffled)].sort(), [...coverage].sort(), 'the order matters')

      const progress = ownedProgress(tierEntries, owned, coverage)
      assert.equal(progress.covered, coverage.size)
      assert.equal(progress.owned, ownedProgress(tierEntries, owned).owned)
      assert.ok(progress.owned + progress.covered! <= inTier.size)
      const more = new Set([...owned, all[Math.floor(next() * all.length)].slug])
      const after = ownedProgress(tierEntries, more, familyCoverage(index, more))
      assert.ok(after.owned + after.covered! >= progress.owned + progress.covered!, 'owning one more lowered the total')

      for (const s of owned) {
        if (!inTier.has(s) && [...coverage.values()].includes(s)) assert.ok(countsForFamily(index, coverage, s), `${s} covers something`)
      }
      for (const s of ownedFamilyForms(index, owned)) assert.ok(!inTier.has(s) && expected(s, inTier).length > 0)
    }
  })
}

test('nothing owned covers nothing, and everything owned leaves nothing to cover', () => {
  for (const { index } of tiers) {
    assert.equal(familyCoverage(index, new Set()).size, 0)
    assert.equal(familyCoverage(index, new Set(all.map((e) => e.slug))).size, 0)
  }
})

// --- Cases written by hand -------------------------------------------------------------------------------------------

const covers = (id: TierId, ...owned: string[]) => [...familyCoverage(tierOf(id).index, new Set(owned)).keys()].sort()

test('known cases that must count', () => {
  assert.deepEqual(covers('final-form', 'ivysaur'), ['venusaur'])
  assert.deepEqual(covers('final-form', 'venusaur-f'), ['venusaur'])
  assert.deepEqual(covers('final-form', 'pichu'), ['raichu'])
  assert.deepEqual(covers('final-form', 'raichu-alola'), ['raichu'])
  assert.equal(covers('final-form', 'eevee').length, 8)
  assert.equal(covers('final-form', 'vaporeon').length, 7)
  assert.deepEqual(covers('final-form', 'combee'), ['vespiquen'])
  assert.deepEqual(covers('final-form', 'ursaring'), ['ursaluna'])
  assert.deepEqual(covers('final-form', 'meltan'), ['melmetal'])
  assert.deepEqual(covers('final-form', 'cosmog'), ['solgaleo'])
  assert.deepEqual(covers('final-form', 'cosmog', 'cosmoem'), ['lunala', 'solgaleo'])
  assert.deepEqual(covers('final-form', 'shellos-east'), ['gastrodon-west'])
  assert.deepEqual(covers('final-form', 'basculin-white-striped'), ['basculegion-male'])
  assert.deepEqual(covers('living-lite', 'pikachu-alola-cap'), ['pikachu'])
  assert.deepEqual(covers('living-lite', 'magearna-original'), ['magearna'])
  assert.deepEqual(covers('living-form-full', 'combee'), ['combee-f', 'vespiquen'])
})

test('two specimens for one evolution: only one of them counts, the other is just owned', () => {
  const { index } = tierOf('final-form')
  const coverage = familyCoverage(index, new Set(['gimmighoul-chest', 'gimmighoul-roaming']))
  assert.deepEqual([...coverage], [['gholdengo', 'gimmighoul-chest']])
  assert.ok(countsForFamily(index, coverage, 'gimmighoul-chest'))
  assert.ok(!countsForFamily(index, coverage, 'gimmighoul-roaming'))
})

test('known cases that must not count', () => {
  const never = (id: TierId, owned: string, target: string) => assert.ok(!covers(id, owned).includes(target), `${id}: ${owned} counts for ${target}`)
  for (const color of ['red', 'yellow', 'orange', 'blue', 'white']) never('living-lite', `floette-${color}`, 'floette-eternal')
  for (const id of ['final-form', 'final-form-full'] as const) {
    for (const color of ['red', 'yellow', 'orange', 'blue', 'white']) {
      for (const species of ['flabebe', 'floette', 'florges']) never(id, `${species}-${color}`, 'floette-eternal')
    }
    for (const slug of ['pichu', 'pikachu', 'raichu']) never(id, slug, 'raichu-alola')
    never(id, 'pikachu-alola-cap', 'raichu')
    never(id, 'farfetchd', 'sirfetchd')
    never(id, 'ursaring', 'ursaluna-bloodmoon')
  }
  // Living Lite asks for two Floette, the plain one and the Eternal Flower (3.108): another color is neither of them.
  assert.deepEqual(covers('living-lite', 'floette-blue'), ['flabebe-red', 'florges-red'])
  assert.deepEqual(covers('living-lite', 'floette-eternal'), [])
  assert.ok(covers('living-lite', 'flabebe-red').includes('floette-red'))
  for (const slug of ['basculin-white-striped', 'basculegion-male', 'basculegion-female']) {
    never('final-form-full', slug, 'basculin-red-striped')
    never('final-form-full', slug, 'basculin-blue-striped')
  }
  never('living-lite', 'basculin-blue-striped', 'basculin-red-striped') // two in the list: no guessing
  never('living-lite', 'basculin-blue-striped', 'basculin-white-striped')
  never('final-form-full', 'poltchageist-counterfeit', 'sinistcha-masterpiece')
  never('final-form-full', 'sinistea-phony', 'polteageist-antique')
  never('final-form-full', 'rockruff', 'lycanroc-dusk')
  never('living-form', 'type-null', 'silvally-normal') // in the list: evolving it would lose it
})

test('a list with the cap Pikachu wants each one: no other Pokémon counts for them, in any tier', () => {
  const caps = all.filter((e) => /^pikachu-.*-cap$/.test(e.slug)).map((e) => e.slug)
  assert.equal(caps.length, 8)
  assert.ok(caps.every((s) => tierOf('living-form').inTier.has(s) && tierOf('living-form-full').inTier.has(s)))
  for (const { id, index } of tiers) {
    for (const { slug } of all) assert.ok(!covers(id, slug).some((t) => caps.includes(t)), `${id}: ${slug} counts for a cap`)
    assert.ok(!familyCoverage(index, new Set(['pichu', 'pikachu', 'pikachu-f', 'raichu', ...caps.slice(1)])).has(caps[0]))
  }
  // The plain one still gives its family; a cap gives nothing where the list has them all.
  assert.deepEqual(covers('living-form', 'pikachu'), ['pichu', 'raichu'])
  for (const s of caps) assert.deepEqual(covers('living-form', s), [])
})

test('when a list wants every variant, only the ones that can really change into each other count', () => {
  const together = [
    'alcremie', 'burmy', 'deerling', 'dudunsparce', 'furfrou', 'lycanroc', 'maushold', 'oricorio', 'polteageist', 'poltchageist', 'rotom',
    'sawsbuck', 'sinistcha', 'sinistea', 'toxtricity', 'ursaluna', 'vivillon', 'wormadam',
  ]
  const apart = [
    'basculin', 'deoxys', 'enamorus', 'flabébé', 'floette', 'florges', 'gastrodon', 'gimmighoul', 'gourgeist', 'hoopa', 'keldeo', 'landorus',
    'magearna', 'minior', 'pikachu', 'pumpkaboo', 'shaymin', 'shellos', 'squawkabilly', 'tatsugiri', 'tauros', 'thundurus', 'tornadus',
    'unown', 'urshifu', 'zarude', 'zygarde',
  ]
  for (const id of ['living-form', 'living-form-full'] as const) {
    const found = { together: new Set<string>(), apart: new Set<string>() }
    for (const forms of speciesOf.values()) {
      const variants = forms.filter((e) => !e.isGenderVariant)
      if (variants.length < 2) continue
      const related = variants.some((a) => covers(id, a.slug).some((t) => variants.some((b) => b.slug === t)))
      found[related ? 'together' : 'apart'].add(variants[0].species.toLowerCase())
    }
    assert.deepEqual([...found.together].sort(), [...together].sort(), id)
    assert.deepEqual([...found.apart].sort(), apart, id)
  }
})

import type { PokemonDataset, TierId, TierSlugSets } from '@living-dex/business-logic'
import { Fragment, useId, useState } from 'react'
import { useSpriteSource } from '../hooks/useSpriteSource'
import { TIER_EXAMPLES, TIER_EXTRAS, TIER_LABELS, TIER_SUMMARY, TROPHY_TIER_ORDER, type TierExtra } from '../lib/tiers'

const COLUMNS: { extra: TierExtra; title: string }[] = [
  { extra: 'earlier', title: 'Earlier evolutions' },
  { extra: 'forms', title: 'Other forms' },
  { extra: 'gender', title: 'Male & female' },
]

function Example({ dataset, slug, name, asked }: { dataset: PokemonDataset; slug: string; name: string; asked: boolean }) {
  const { src, onError } = useSpriteSource(dataset, dataset.pokemon[slug])
  const label = asked ? name : `${name} (not needed)`
  return src ? (
    <img src={src} onError={onError} alt={label} title={label} className={`aspect-square w-full max-w-12 min-w-0 flex-1 object-contain ${asked ? '' : 'opacity-20 grayscale'}`} />
  ) : (
    <span title={label} className={`text-center text-[11px] leading-tight ${asked ? '' : 'text-muted line-through'}`}>
      {name}
      {!asked && <span className="sr-only"> (not needed)</span>}
    </span>
  )
}

/**
 * The goals side by side (3.111): a ✓ for each thing a goal adds. A tap on a goal opens its description and the same
 * example Pokémon, the ones it doesn't ask for greyed out. `initialTier` starts open.
 */
function GoalTable({ dataset, sets, initialTier, labelledBy }: { dataset: PokemonDataset | null; sets: TierSlugSets | null; initialTier: TierId; labelledBy?: string }) {
  const [open, setOpen] = useState<TierId | null>(initialTier)
  const id = useId()

  return (
    <table aria-labelledby={labelledBy} className="w-full border-collapse text-sm">
      <thead>
        <tr className="text-xs text-muted">
          <th scope="col" className="sr-only">
            Goal
          </th>
          {COLUMNS.map(({ extra, title }) => (
            <th key={extra} scope="col" className="w-[17%] px-0.5 pb-2 align-bottom font-medium">
              {title}
            </th>
          ))}
          <th scope="col" className="w-[15%] pr-2 pb-2 text-right align-bottom font-medium">
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {TROPHY_TIER_ORDER.map((tier) => {
          const isOpen = open === tier
          const examples = dataset && sets ? TIER_EXAMPLES.filter(({ pokemon }) => pokemon.every(({ slug }) => dataset.pokemon[slug])) : []
          return (
            <Fragment key={tier}>
              {/* The whole row answers a tap; the button in it is what the keyboard and screen readers use. */}
              <tr onClick={() => setOpen(isOpen ? null : tier)} className={`cursor-pointer border-t border-border ${isOpen ? 'bg-brand/10' : 'hover:bg-border/20'}`}>
                <th scope="row" className="text-left font-semibold">
                  <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? `${id}-${tier}` : undefined} className="flex w-full cursor-pointer items-center gap-1 py-3 pl-2 text-left">
                    <span aria-hidden="true" className={`text-xs text-muted transition-transform ${isOpen ? 'rotate-90' : ''}`}>
                      ›
                    </span>
                    {TIER_LABELS[tier]}
                  </button>
                </th>
                {COLUMNS.map(({ extra }) => {
                  const asked = TIER_EXTRAS[tier].includes(extra)
                  return (
                    <td key={extra} className="text-center">
                      <span aria-hidden="true" className={asked ? 'text-base font-bold text-brand' : 'text-muted/50'}>
                        {asked ? '✓' : '–'}
                      </span>
                      <span className="sr-only">{asked ? 'Yes' : 'No'}</span>
                    </td>
                  )
                })}
                <td className="pr-2 text-right tabular-nums">{sets ? sets[tier].size : '…'}</td>
              </tr>
              {isOpen && (
                <tr id={`${id}-${tier}`} className="bg-brand/10">
                  <td colSpan={5} className="px-2 pb-3">
                    <p>
                      {TIER_SUMMARY[tier]}
                      {examples.length > 0 && ' For example:'}
                    </p>
                    {examples.length > 0 && dataset && sets && (
                      <div className="mt-2 grid grid-cols-[3fr_2fr_2fr] gap-1.5">
                        {examples.map(({ title, pokemon }) => (
                          <div key={title} role="group" aria-label={title} className="flex min-w-0 flex-col rounded-lg border border-border bg-background p-1">
                            <div className="flex flex-1 items-center justify-center gap-0.5">
                              {pokemon.map(({ slug, name }) => (
                                <Example key={slug} dataset={dataset} slug={slug} name={name} asked={sets[tier].has(slug)} />
                              ))}
                            </div>
                            <p aria-hidden="true" className="text-center text-[11px] text-muted">
                              {title}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </Fragment>
          )
        })}
      </tbody>
    </table>
  )
}

export default GoalTable

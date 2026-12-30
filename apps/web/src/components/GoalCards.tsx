import { BOX_SIZE, type PokemonDataset, type PokemonList, type TierId, type TierSlugSets } from '@living-dex/business-logic'
import { useContext, useEffect, useId, useRef, useState } from 'react'
import { SpritesContext, useSpriteSource } from '../hooks/useSpriteSource'
import {
  growthExamples,
  listProgress,
  TIER_EXAMPLES,
  TIER_ICON,
  TIER_LABELS,
  TIER_SUMMARY,
  tierColors,
  tierProgress,
  TROPHY_TIER_ORDER,
} from '../lib/tiers'
import TierBar from './TierBar'

function Example({ dataset, slug, name, asked = true, className }: { dataset: PokemonDataset; slug: string; name: string; asked?: boolean; className: string }) {
  const { src, onError } = useSpriteSource(dataset, dataset.pokemon[slug])
  const label = asked ? name : `${name} (not needed)`
  // The light edge keeps the black ones (Unown) visible in dark mode.
  return src ? (
    <img
      src={src}
      onError={onError}
      alt={label}
      title={label}
      className={`aspect-square min-w-0 flex-1 object-contain dark:drop-shadow-[0_0_1px_rgb(255_255_255/0.7)] ${asked ? '' : 'opacity-20 grayscale'} ${className}`}
    />
  ) : (
    <span title={label} className={`text-center text-[11px] leading-tight ${asked ? '' : 'text-muted line-through'}`}>
      {name}
      {!asked && <span className="sr-only"> (not needed)</span>}
    </span>
  )
}

function Size({ tier, sets, className }: { tier: TierId; sets: TierSlugSets | null; className: string }) {
  const boxes = sets && Math.ceil(sets[tier].size / BOX_SIZE)
  return (
    <span className="shrink-0 text-right text-xs text-muted">
      <span className={`block font-bold text-foreground tabular-nums ${className}`}>{sets ? sets[tier].size : '…'}</span>
      {boxes !== null && `${boxes} ${boxes === 1 ? 'box' : 'boxes'}`}
    </span>
  )
}

/**
 * The goals (3.113): one in big, the final goal of `list` at first, and the others small beside it, always in the order
 * of their numbers. A tap on a small one brings it to the big card to compare; it changes nothing in the list.
 */
function GoalCards({ dataset, sets, list }: { dataset: PokemonDataset | null; sets: TierSlugSets | null; list?: PokemonList }) {
  const plan = list && listProgress(list, sets)
  const [shown, setShown] = useState<TierId>(plan?.goal.tier ?? TROPHY_TIER_ORDER[0])
  const sprites = useContext(SpritesContext)
  const bigRef = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const tapped = useRef(false)
  const id = useId()

  // The tapped card is gone from where it was: the focus follows it, and so does the screen when the big card is above.
  useEffect(() => {
    if (!tapped.current) return
    tapped.current = false
    titleRef.current?.focus({ preventScroll: true })
    if (bigRef.current && bigRef.current.getBoundingClientRect().top < 0) bigRef.current.scrollIntoView?.()
  }, [shown])

  const ribbon = (tier: TierId, position: string) => {
    if (tier === plan?.goal.tier) return <span className={`absolute -top-3 rounded-full bg-(--tier-strong) px-2.5 py-0.5 text-xs font-semibold text-white ${position}`}>🎯 Your goal</span>
    if (tier === plan?.tier) return <span className={`absolute -top-3 rounded-full border border-(--tier) bg-background px-2.5 py-0.5 text-xs font-semibold ${position}`}>You are here</span>
    return null
  }
  const examples = dataset && sets ? TIER_EXAMPLES.filter(({ pokemon }) => pokemon.every(({ slug }) => dataset.pokemon[slug])) : []
  const progress = list && tierProgress(list, shown, sets)
  const growth = list && plan && dataset && sets ? growthExamples(sets, plan.tier, shown, list.ownedIds) : []

  return (
    <div className="grid items-start gap-5 md:grid-cols-[1.15fr_1fr] md:gap-4">
      <article ref={bigRef} aria-labelledby={`${id}-title`} style={tierColors(shown)} className="relative min-w-0 scroll-mt-6 rounded-2xl border-2 border-(--tier)">
        {ribbon(shown, 'left-1/2 -translate-x-1/2')}
        <div className="flex items-center gap-3 rounded-t-[14px] bg-(--tier)/15 px-4 pt-5 pb-4">
          <span aria-hidden="true" className="text-4xl">
            {TIER_ICON[shown].glyph}
          </span>
          <div className="min-w-0 flex-1">
            <h3 ref={titleRef} id={`${id}-title`} tabIndex={-1} className="text-xl font-bold outline-none">
              {TIER_LABELS[shown]}
            </h3>
            <p className="text-sm">{TIER_SUMMARY[shown]}</p>
          </div>
          <Size tier={shown} sets={sets} className="text-2xl" />
        </div>
        <div className="flex flex-col gap-4 p-4">
          {list && progress && (
            <div>
              <p className="mb-1.5 flex justify-between gap-2 text-sm">
                <span className="min-w-0 truncate font-semibold">
                  {list.icon ? `${list.icon} ` : ''}
                  {list.name}
                </span>
                <span className="shrink-0 text-muted tabular-nums">{sets ? `${progress.owned} / ${progress.total} · ${progress.percent}%` : '…'}</span>
              </p>
              <TierBar label={`${list.name} towards ${TIER_LABELS[shown]}`} percent={progress.percent} />
            </div>
          )}
          {dataset && sets && examples.length > 0 && (
            <div>
              <h4 className="mb-1.5 text-sm font-semibold">What it asks for</h4>
              <div className="grid grid-cols-[3fr_2fr_2fr] gap-2">
                {examples.map(({ title, pokemon }) => (
                  <div key={title} role="group" aria-label={title} className="flex min-w-0 flex-col rounded-lg border border-border p-1.5">
                    <div className={`flex flex-1 items-center justify-center gap-1 ${sprites ? '' : 'flex-col'}`}>
                      {pokemon.map(({ slug, name }) => (
                        <Example key={slug} dataset={dataset} slug={slug} name={name} asked={sets[shown].has(slug)} className="max-w-14" />
                      ))}
                    </div>
                    <p aria-hidden="true" className="mt-1 text-center text-[11px] text-muted">
                      {title}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {dataset && plan && growth.length > 0 && (
            <div role="group" aria-labelledby={`${id}-growth`}>
              <h4 id={`${id}-growth`} className="mb-1.5 text-sm font-semibold">
                After {TIER_LABELS[plan.tier]} you still add
              </h4>
              <div className={`flex ${sprites ? 'gap-1' : 'flex-wrap gap-x-3 gap-y-1'}`}>
                {growth.map((slug) => (
                  <Example key={slug} dataset={dataset} slug={slug} name={dataset.pokemon[slug].name} className="max-w-11" />
                ))}
              </div>
            </div>
          )}
        </div>
      </article>

      <ul aria-label="Other goals" className="flex min-w-0 flex-col gap-4">
        {TROPHY_TIER_ORDER.filter((tier) => tier !== shown).map((tier) => (
          <li key={tier} style={tierColors(tier)} className="relative">
            {ribbon(tier, 'right-3')}
            <button
              type="button"
              onClick={() => {
                tapped.current = true
                setShown(tier)
              }}
              aria-labelledby={`${id}-${tier}`}
              aria-describedby={`${id}-${tier}-about`}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-(--tier)/40 bg-(--tier)/8 px-3 py-2.5 text-left transition hover:border-(--tier) hover:bg-(--tier)/15 active:translate-y-px"
            >
              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-(--tier)/15 text-xl">
                {TIER_ICON[tier].glyph}
              </span>
              <span className="min-w-0 flex-1">
                <span id={`${id}-${tier}`} className="block font-semibold">
                  {TIER_LABELS[tier]}
                </span>
                <span id={`${id}-${tier}-about`} className="block text-xs text-muted">
                  {TIER_SUMMARY[tier]}
                </span>
                {/* The same Pokémon as in the big card, to compare; without images the line above says it. */}
                {sprites && dataset && sets && examples.length > 0 && (
                  <span aria-hidden="true" className="mt-1 flex gap-0.5">
                    {examples.flatMap(({ pokemon }) =>
                      pokemon.map(({ slug, name }) => <Example key={slug} dataset={dataset} slug={slug} name={name} asked={sets[tier].has(slug)} className="max-w-7" />),
                    )}
                  </span>
                )}
              </span>
              <Size tier={tier} sets={sets} className="text-lg" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default GoalCards

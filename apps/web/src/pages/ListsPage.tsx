import { resolveListTiers } from '@living-dex/business-logic'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import Dialog from '../components/Dialog'
import GoalTable from '../components/GoalTable'
import ListSwitcher from '../components/ListSwitcher'
import TierPicker from '../components/TierPicker'
import { useDataset } from '../hooks/useDataset'
import { useLists } from '../hooks/useLists'
import { SpritesContext } from '../hooks/useSpriteSource'
import { capabilities } from '../lib/edition'
import { useTierSets } from '../lib/tiers'
import { useIsHydrated, useUserState } from '../state/UserStateContext'

// 3.111: your lists with their goals, and below what tells one goal from another (it was a page of its own, /tiers,
// which only a link inside other screens led to). Links to it come as /lists#goals.
function ListsPage() {
  const { dataset, error } = useDataset()
  const sets = useTierSets(dataset)
  const { lists, activeListId } = useLists()
  const [{ preferences }] = useUserState()
  const hydrated = useIsHydrated()
  const { hash, key } = useLocation()
  // Open only at the visit it was opened in: "What's the difference?" inside the dialog leads to this same page.
  const [createOpenAt, setCreateOpenAt] = useState<string | null>(null)
  const goalsRef = useRef<HTMLElement>(null)
  const activeList = lists.find((l) => l.id === activeListId)
  const activeTier = activeList ? resolveListTiers(activeList).tier : 'final-form'

  // Once the lists above are drawn, or they would push the table down afterwards.
  useEffect(() => {
    if (hydrated && hash === '#goals') goalsRef.current?.scrollIntoView?.()
  }, [hydrated, hash, key])

  return (
    <div className="flex w-full max-w-xl flex-col gap-6">
      <section aria-label="Your lists">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Lists</h1>
          <button type="button" onClick={() => setCreateOpenAt(key)} aria-label="Create new list" className="btn btn-sm">
            + New list
          </button>
        </div>
        <div className="rounded-lg border border-border bg-surface p-3">
          <ListSwitcher showGoal />
        </div>
      </section>

      <section ref={goalsRef} id="goals" aria-labelledby="goals-title" className="scroll-mt-4">
        <h2 id="goals-title" className="text-lg font-semibold tracking-tight">
          Compare goals
        </h2>
        <p className="mt-0.5 mb-3 text-sm text-muted">
          All of them have the final evolutions and regional forms. A ✓ adds more. Tap a goal to see an example.
        </p>
        {error && <p className="mb-3 text-sm text-muted">Failed to load dataset: {error.message}</p>}
        <SpritesContext.Provider value={capabilities.sprites && preferences.showSprites !== false}>
          {/* A new key opens the goal of the list just switched to. */}
          <GoalTable key={activeTier} dataset={dataset} sets={sets} initialTier={activeTier} labelledBy="goals-title" />
        </SpritesContext.Provider>
      </section>

      {createOpenAt === key && (
        <Dialog label="Create new list" onClose={() => setCreateOpenAt(null)} className="w-[36rem]">
          <TierPicker onCreated={() => setCreateOpenAt(null)} />
        </Dialog>
      )}
    </div>
  )
}

export default ListsPage

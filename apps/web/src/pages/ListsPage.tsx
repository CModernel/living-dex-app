import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import Dialog from '../components/Dialog'
import GoalCards from '../components/GoalCards'
import ListSwitcher from '../components/ListSwitcher'
import TierPicker from '../components/TierPicker'
import { useDataset } from '../hooks/useDataset'
import { useLists } from '../hooks/useLists'
import { SpritesContext } from '../hooks/useSpriteSource'
import { capabilities } from '../lib/edition'
import { listProgress, useTierSets } from '../lib/tiers'
import { useIsHydrated, useUserState } from '../state/UserStateContext'

// 3.111, 3.113: your lists, each with its tier and its goal, and below the goals, the one of the active list in big.
// Links to them come as /lists#goals (they were a page of their own, /tiers).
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
  const goal = activeList && listProgress(activeList, sets).goal.tier

  // Once the lists above are drawn, or they would push the goals down afterwards.
  useEffect(() => {
    if (hydrated && hash === '#goals') goalsRef.current?.scrollIntoView?.()
  }, [hydrated, hash, key])

  return (
    <div className="flex w-full flex-col gap-6">
      <section aria-label="Your lists">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Lists</h1>
          <button type="button" onClick={() => setCreateOpenAt(key)} aria-label="Create new list" className="btn btn-sm">
            + New list
          </button>
        </div>
        <ListSwitcher showGoal />
      </section>

      <section ref={goalsRef} id="goals" aria-labelledby="goals-title" className="scroll-mt-4">
        <h2 id="goals-title" className="text-lg font-semibold tracking-tight">
          Goals
        </h2>
        <p className="mt-0.5 mb-5 text-sm text-muted">
          {activeList ? 'Pick a list to see its goal in big. Tap another goal to compare.' : 'From the smallest to the biggest. Tap one to see it in big.'}
        </p>
        {error && <p className="mb-3 text-sm text-muted">Failed to load dataset: {error.message}</p>}
        <SpritesContext.Provider value={capabilities.sprites && preferences.showSprites !== false}>
          {/* A new key goes back to the goal of the list: after switching to another one, or changing its plan. */}
          <GoalCards key={`${activeList?.id} ${goal}`} dataset={dataset} sets={sets} list={activeList} />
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

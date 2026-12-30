import {
  EMPTY_OWNED_FILTER,
  GAMES,
  applyListFilter,
  matchesSearch,
  unionOwned,
  evaluateTrophies,
  ownedProgress,
  availableGames,
  eventGames,
  hasAvailabilityData,
  getAvailabilityCategory,
  getOwnedGames,
  countsForFamily,
  coversTier,
  familyCoverage,
  familyIndex,
  familyMembers,
  hasFamilyData,
  layoutBoxes,
  layoutPositions,
  ownedFamilyForms,
  ownedFilterMatches,
  ownedOutsideTier,
  planState,
  taggedGames,
  validTargets,
  type OwnedFilter,
  type PokemonEntry,
  type PokemonDataset,
} from '@living-dex/business-logic'
import { TIERS } from '@cmodernel/living-dex-tiers'
import { Navigate, useLocation } from 'react-router'
import type { TierId } from '@living-dex/business-logic'
import { flexRender, useTable } from '@tanstack/react-table'
import {
  columnOrderingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  type ColumnDef,
  type Row,
  type SortingState,
} from '@tanstack/table-core'
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import BoxGrid from '../components/BoxGrid'
import ColumnVisibilityMenu from '../components/ColumnVisibilityMenu'
import FilterMenu from '../components/FilterMenu'
import GameTags from '../components/GameTags'
import PokemonSheet from '../components/PokemonSheet'
import GamePickerPopover from '../components/GamePickerPopover'
import type { GameOption } from '../components/GameTable'
import ListsSidebar from '../components/ListsSidebar'
import GuideLink from '../components/GuideLink'
import ViewToggle from '../components/ViewToggle'
import OptionCheckbox from '../components/OptionCheckbox'
import PlanBanner from '../components/PlanBanner'
import PlanSelect from '../components/PlanSelect'
import SearchBar from '../components/SearchBar'
import TierChangeDialog from '../components/TierChangeDialog'
import TierPicker from '../components/TierPicker'
import OwnedFilterMenu, { OwnedFilterNote } from '../components/OwnedFilterMenu'
import OwnedProgress from '../components/OwnedProgress'
import TrophiesPanel from '../components/TrophiesPanel'
import TypeBadge from '../components/TypeBadge'
import { useActiveList } from '../hooks/useActiveList'
import { ShinyContext, SpritesContext } from '../hooks/useSpriteSource'
import { capabilities } from '../lib/edition'
import { useIsHydrated, useUserState } from '../state/UserStateContext'
import { useLists } from '../hooks/useLists'
import { TIER_LABELS, TIER_NAMES, TROPHY_TIER_ORDER, useTierSets } from '../lib/tiers'
import { useColumnOrder } from '../hooks/useColumnOrder'
import { useColumnSizing } from '../hooks/useColumnSizing'
import { useColumnVisibility } from '../hooks/useColumnVisibility'
import { useDataset } from '../hooks/useDataset'
import { useSpriteSource } from '../hooks/useSpriteSource'
import { useGameSelection } from '../hooks/useGameSelection'
import { useListFilter } from '../hooks/useListFilter'
import { useListSettings } from '../hooks/useListSettings'
import { useLongPress } from '../hooks/useLongPress'
import { columnWidthsPercent, getColumnMinPx, getColumnWeight, resizeAdjacentPair } from '../lib/columnWeights'

// Module-level: no runtime data dependency, must stay stable across renders.
const features = tableFeatures({
  columnVisibilityFeature,
  columnOrderingFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
})

// `box`/`slot` are the position in the list's layout tier (3.19, see `entries` below), computed from the
// full dataset before any filter, never from the order the table currently displays. `availableIn` is the selected games
// (3.8d) where the entry is obtainable or conditional — null when the dataset has no availability
// data for it — and `selectedGameCount` the denominator shown next to it.
// `box`/`slot` are 0 while the box plan is undecided (3.19b: shown as a lock). `future` rows belong to a bigger
// planned tier: greyed until owned (3.88), never counted in the tier, shown only with "Show future slots". They are also
// the relatives shown by "Count evolution family" (3.104, `relative`); outside the plan those have no box (null).
type TableEntry = PokemonEntry & {
  box: number | null
  slot: number | null
  future: boolean
  relative: boolean
  availableIn: string[] | null
  eventIn: string[] // selected games where it only came from an event (3.96)
  selectedGameCount: number
}
// A header press that moves less than this before release is a click (sort), not a reorder drag.
const CLICK_MOVE_THRESHOLD_PX = 4
const columnHelper = createColumnHelper<typeof features, TableEntry>()

const GAME_NAMES: Record<string, string> = Object.fromEntries(GAMES.map((game) => [game.id, game.name]))

// 3.101: a phone or tablet gets the Pokémon's sheet (big picture, slides up from the bottom) instead of the small picker
// beside the button, which is for a mouse.
const prefersSheet = () => window.matchMedia('(max-width: 639.98px), (pointer: coarse)').matches

// Opens (or, from the same trigger, closes) the 3.7b "obtained from" picker for an entry. Passed
// through context rather than props so the cells inside the stable `columns` memo and the memoized
// TableRow can reach it without depending on any state. The value never changes identity.
const GamePickerContext = createContext<(slug: string, anchor: HTMLElement) => void>(() => {})

// Tap/click opens the game picker — the hover `title` is a desktop extra, since touch has no hover.
function AvailabilityCell({ entry }: { entry: TableEntry }) {
  const openGamePicker = useContext(GamePickerContext)
  if (entry.availableIn === null) return <span title="No availability data">—</span>
  const available = entry.availableIn
    .map((id) => `${GAME_NAMES[id] ?? id}${getAvailabilityCategory(entry, id) === 'conditional' ? ' (conditional)' : ''}`)
    .join(', ')
  const events = entry.eventIn.length > 0 ? `Event only: ${entry.eventIn.map((id) => GAME_NAMES[id] ?? id).join(', ')}` : ''
  const title = [available, events].filter(Boolean).join('. ') || 'Not obtainable in the selected games'
  return (
    <button
      type="button"
      title={title}
      aria-label={`Availability of ${entry.name}: ${entry.availableIn.length} of ${entry.selectedGameCount} games`}
      onClick={(e) => {
        e.stopPropagation()
        openGamePicker(entry.slug, e.currentTarget)
      }}
      className="cursor-pointer rounded px-1 underline decoration-dotted underline-offset-2 hover:bg-border/40"
    >
      {entry.availableIn.length} / {entry.selectedGameCount}
    </button>
  )
}

// The hover tooltip keeps this same zoom ratio relative to the base size — bump SPRITE_SIZE
// alone to resize both consistently.
const SPRITE_SIZE = 56
const SPRITE_HOVER_ZOOM = 2

// Per-column cell styling that a plain accessor column can't express on its own (text
// alignment, and capitalizing Region/Stage's raw lowercase slugs — display-only, the
// underlying data stays untouched). Centralized here so both the header `<th>` and body
// `<td>` pull from the same source and can't drift apart.
const COLUMN_CELL_CLASS: Record<string, string> = {
  position: 'text-left',
  dex: 'text-left',
  box: 'text-left',
  slot: 'text-left',
  generation: 'text-center',
  availability: 'text-center',
  region: 'capitalize',
  evolutionStage: 'capitalize',
}

// Sprite source (PokeJungle → PokeAPI fallback) lives in useSpriteSource, shared with the grid view (3.18).
function Sprite({ dataset, entry }: { dataset: PokemonDataset; entry: PokemonEntry }) {
  const { src: spriteUrl, onError: handleError } = useSpriteSource(dataset, entry)
  // The tooltip renders through a portal (below) rather than as an absolutely-positioned
  // sibling, because the table's rounded-corner wrapper clips overflow — a plain
  // group-hover sibling gets cut off at the table's own top/bottom edge instead of
  // floating above the row it belongs to. Storing the anchor rect (read once, on hover
  // start) rather than recomputing on every render avoids layout thrashing.
  const imgRef = useRef<HTMLImageElement>(null)
  const [hoverRect, setHoverRect] = useState<DOMRect | null>(null)

  const hoverSize = SPRITE_SIZE * SPRITE_HOVER_ZOOM

  // 3.84: sprites off (or no url for this entry): keep the cell's footprint, request nothing.
  if (!spriteUrl) return <div className="w-full" style={{ maxWidth: SPRITE_SIZE, height: SPRITE_SIZE }} aria-hidden="true" />

  return (
    <div className="w-full">
      {/* Scales down with the column when it's resized (3.8f follow-up) — capped at SPRITE_SIZE
          as its natural/maximum size, the same "shrink to fit, capped at a max" rule any image
          cell would get, rather than sprite-specific logic. */}
      <img
        ref={imgRef}
        src={spriteUrl}
        alt=""
        loading="lazy"
        onError={handleError}
        // 3.102: a real mouse only. A phone fakes a mouseenter on a tap or a long press, which left this on top of the sheet.
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHoverRect(imgRef.current?.getBoundingClientRect() ?? null)}
        onPointerLeave={() => setHoverRect(null)}
        className="block h-auto w-full object-contain"
        style={{ maxWidth: SPRITE_SIZE }}
      />
      {hoverRect &&
        createPortal(
          <div
            className="pointer-events-none fixed z-50 rounded border border-border bg-background p-2 shadow-lg"
            style={{
              left: hoverRect.left + hoverRect.width / 2,
              top: hoverRect.top + hoverRect.height / 2,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <img
              src={spriteUrl}
              alt=""
              onError={handleError}
              style={{ width: hoverSize, height: hoverSize, maxWidth: 'none' }}
            />
          </div>,
          document.body,
        )}
    </div>
  )
}

// Reorders `order` so `draggedId` sits immediately next to `targetId`, on the side matching the
// original drag direction — inserting at `targetId`'s ORIGINAL index (not its post-removal index)
// naturally does this without a direction check: if targetId was to the right of draggedId, its
// original index already accounts for the slot draggedId is vacating.
function reorderColumnIds(order: string[], draggedId: string, targetId: string): string[] {
  if (draggedId === targetId) return order
  const targetIndex = order.indexOf(targetId)
  if (targetIndex === -1 || order.indexOf(draggedId) === -1) return order
  const next = order.filter((id) => id !== draggedId)
  next.splice(targetIndex, 0, draggedId)
  return next
}

// Finds the column whose header is closest to `clientX`, clamping to the nearest edge column
// when the pointer overshoots past the table (e.g. dragging into the sidebar to the left of the
// leftmost header). Takes a precomputed, left-to-right-agnostic list of header rects rather than
// reading the DOM itself, so a drag's per-move hit-testing does no layout work.
function findNearestColumn(rects: { id: string; left: number; right: number }[], clientX: number): string | null {
  let closestId: string | null = null
  let closestDistance = Infinity
  for (const { id, left, right } of rects) {
    const distance = clientX < left ? left - clientX : clientX > right ? clientX - right : 0
    if (distance < closestDistance) {
      closestDistance = distance
      closestId = id
    }
  }
  return closestId
}

// Only entries WITH availability data can be inaccessible; missing data isn't "unobtainable".
function isInaccessible(entry: TableEntry): boolean {
  return entry.availableIn !== null && entry.availableIn.length === 0
}

// Memoized and given only stable-ish props (row from TanStack's cached row model, plus a plain
// `owned` boolean) so toggling ONE row doesn't force React to re-render all ~1387 rows' cells
// (sprites, type badges, etc.) — before this, a single click took 100-270ms because the whole
// row list was recreated on every render. The "owned" cell is rendered directly here (using the
// owned/onToggle props) rather than through the column's own cell definition + flexRender,
// specifically so the column definitions never need to depend on ownedIds/toggleOwned either.
function boxCell(value: number | null) {
  if (value === null) return <span title="Not in your boxes">—</span>
  return value || <Locked />
}

// 3.19b: Box/Slot stay hidden until the list's box plan is decided (plan a bigger goal or "Not now").
function Locked() {
  return (
    <span role="img" aria-label="Locked until you plan your boxes" title="Decide your box plan above to see Box and Slot">
      🔒
    </span>
  )
}

const TableRow = memo(function TableRow({
  row,
  position,
  owned,
  ownedGames,
  via,
  pickerOpen,
  onToggle,
}: {
  row: Row<typeof features, TableEntry>
  // 1-based place in the list as currently displayed (filtered + sorted), for the "#" column.
  // Rendered here, not baked into `entries`, so it follows sorting while Box/Slot never do.
  position: number
  owned: boolean
  // 3.7b: games this entry is tagged as obtained from. Same array identity until this entry's tags
  // change (see owned.ts), so tagging one row doesn't re-render the others.
  ownedGames: readonly string[]
  // 3.104: name of the owned relative it can be got from, when it is not owned itself.
  via: string | undefined
  // Whether the game picker is currently open from this row's button (for aria-expanded).
  pickerOpen: boolean
  onToggle: (slug: string) => void
  // Unread — `row.getVisibleCells()` already reflects the current visibility/order. Passed only
  // so its identity change makes `memo` re-render the row after a column show/hide/reorder, since
  // `row`'s own reference doesn't change in either case.
  columnsKey: string
}) {
  const openGamePicker = useContext(GamePickerContext)
  const future = row.original.future
  return (
    <tr
      onClick={() => onToggle(row.original.slug)}
      data-future={future || undefined}
      data-press-slug={row.original.slug}
      // No hover tint for an already-owned row — it would sit on top of and wash out the
      // owned highlight, hiding the very state the highlight exists to show.
      // 3.8e: inaccessible (obtainable in none of the selected games) rows are muted and their
      // sprites desaturated, so they stay in the list but read as "not for you" at a glance.
      className={
        future && !owned
          ? 'row-fade cursor-pointer border-b border-border bg-border/10 text-muted opacity-40 last:border-b-0 hover:opacity-70 [&_img]:brightness-[.35] [&_img]:grayscale'
          : `cursor-pointer border-b border-border last:border-b-0 ${owned ? 'bg-brand/15' : via ? 'bg-amber-400/15' : 'hover:bg-border/20'} ${isInaccessible(row.original) ? 'text-muted [&_img]:grayscale' : ''}`
      }
    >
      {row.getVisibleCells().map((cell) =>
        cell.column.id === 'owned' ? (
          <td key={cell.id} className="overflow-hidden p-2.5">
            <div className="@container">
              <div className="flex items-center justify-center gap-1.5">
                <input
                  type="checkbox"
                  checked={owned}
                  title={
                    via
                      ? `Counts via ${via}, but you don't own it`
                      : row.original.relative
                        ? 'Outside your tier: owning it counts for its family'
                        : future
                          ? 'Outside your tier: you can own it, but it does not count in this tier'
                          : undefined
                  }
                  onChange={() => onToggle(row.original.slug)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Mark ${row.original.name} as owned`}
                  className={`cursor-pointer ${via ? 'family-tick' : ''}`}
                />
                {/* Owned + which game(s) it came from (3.7b) — the row click above is "owned, no game". */}
                {/* Fixed width, so the checkboxes line up whatever the button shows. */}
                <span className="flex w-12.5 shrink-0 @min-[6.5rem]:w-21">
                  <button
                    type="button"
                    aria-label={`Obtained from games for ${row.original.name}`}
                    aria-haspopup="dialog"
                    aria-expanded={pickerOpen}
                    title={
                      ownedGames.length > 0
                        ? `Obtained from: ${ownedGames.map((id) => GAME_NAMES[id] ?? id).join(', ')}`
                        : 'Pick the game(s) it was obtained from'
                    }
                    onClick={(e) => {
                      e.stopPropagation()
                      openGamePicker(row.original.slug, e.currentTarget)
                    }}
                    className="flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg transition hover:scale-105 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-95 pointer-coarse:h-10"
                  >
                    <GameTags games={ownedGames} />
                  </button>
                </span>
              </div>
            </div>
          </td>
        ) : cell.column.id === 'position' ? (
          <td key={cell.id} className={`overflow-hidden p-2.5 ${COLUMN_CELL_CLASS.position}`}>
            {position}
          </td>
        ) : (
          <td key={cell.id} className={`overflow-hidden p-2.5 ${COLUMN_CELL_CLASS[cell.column.id] ?? ''}`}>
            {/* Truncates instead of overflowing into the next column when a resize (3.8f) shrinks
                this column below its content's natural width. `block` so `text-overflow: ellipsis`
                actually applies — a plain inline `span` doesn't respect it. Harmless for non-text
                cells (Sprite's image, Types' row of badges): `overflow-hidden` alone clips those. */}
            <span className="block truncate">{flexRender(cell.column.columnDef.cell, cell.getContext())}</span>
            {via && cell.column.id === 'name' && <span className="block truncate text-xs text-amber-700 dark:text-amber-400">via {via}</span>}
          </td>
        ),
      )}
    </tr>
  )
})

function HomePage() {
  const result = useDataset()
  const { activeList, toggleOwned, toggleOwnedGame, clearOwnedGames } = useActiveList()
  const { columnVisibility, setColumnVisibility, resetColumns } = useColumnVisibility()
  const { columnOrder, setColumnOrder } = useColumnOrder()
  const { columnSizing, setColumnSizing } = useColumnSizing()
  const tableFilter = useListFilter('table')
  const gridFilter = useListFilter('grid')
  const { filter } = tableFilter
  const { selectedGameIds, toggleGame, selectAllGames, selectNoGames } = useGameSelection()
  const hydrated = useIsHydrated()
  const { updateList, cloneList } = useLists()
  const [pendingTier, setPendingTier] = useState<TierId | null>(null)
  // The plan the list had before its tier last changed (3.19b): marked "Your previous plan" in the plan popover.
  const [previousPlan, setPreviousPlan] = useState<{ listId: string; tier: TierId } | null>(null)
  // Pointer-based column drag (not native HTML5 DnD — draggable/dragstart/drop on table cells is
  // a well-documented cross-browser reliability sink hole). `columnId`/`label` identify the
  // dragged column; `hoverColumnId` is whichever header the pointer is currently over, used for
  // the drop-target highlight and as the drop target on pointerup. The preview label's on-screen
  // position is NOT in this state — it's updated imperatively (see `previewRef` below) so
  // following the cursor doesn't re-render the whole ~1387-row table on every pointermove.
  const [drag, setDrag] = useState<{ columnId: string; label: string; hoverColumnId: string } | null>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const previewPosRef = useRef({ x: 0, y: 0 })
  const headerRefs = useRef<Record<string, HTMLTableCellElement | null>>({})
  const tableRef = useRef<HTMLTableElement>(null)
  // 3.22: the table's width in px, so column floors (owned, sprite) hold on a phone (see columnWidthsPercent).
  const [tableWidth, setTableWidth] = useState(0)
  // A ref callback (React 19 runs its returned cleanup), so it also catches a table that mounts after the data loads.
  const observeTable = useCallback((el: HTMLTableElement | null) => {
    tableRef.current = el
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setTableWidth(Math.round(entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  // Publishes the sticky stack's height as --stack-h on its parent so the table header sticks right below it.
  const observerRef = useRef<ResizeObserver | null>(null)
  const stackRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null
    const parent = node?.parentElement
    if (!node || !parent) return
    const publish = () => parent.style.setProperty('--stack-h', `${node.offsetHeight}px`)
    publish()
    if (typeof ResizeObserver !== 'undefined') {
      observerRef.current = new ResizeObserver(publish)
      observerRef.current.observe(node)
    }
  }, [])
  // Not persisted: the spec is that the table always opens sorted by Dex ascending.
  const [sorting, setSorting] = useState<SortingState>([{ id: 'dex', desc: false }])
  const [resizingColumnId, setResizingColumnId] = useState<string | null>(null)

  const dataset = result.loading || result.error ? null : result.dataset
  const tierSets = useTierSets(dataset)
  // 3.19 / 3.19b: Box/Slot = position in the planned (layout) tier's full order, computed before filters and
  // games, so neither (nor re-sorting) can move it. Hidden (0) while the plan is undecided.
  const plan = planState(activeList, tierSets)
  const { tier: tierId, layoutTier, decided } = plan
  const location = useLocation()
  const [userState] = useUserState()
  const spritesOn = capabilities.sprites && userState.preferences.showSprites !== false
  // Turned off: drop the sprites cached by the service worker so nothing from those hosts stays on the device.
  useEffect(() => {
    if (!spritesOn && typeof caches !== 'undefined') void caches.delete('ld-sprites-v1').catch(() => {})
  }, [spritesOn])
  const [search, setSearch] = useState('')
  // 3.116: narrows what is shown, like the search, and is not saved either. It belongs to the list it was set in.
  const [ownedPick, setOwnedPick] = useState<{ listId: string; filter: OwnedFilter } | null>(null)
  const ownedFilter = ownedPick && ownedPick.listId === activeList?.id ? ownedPick.filter : EMPTY_OWNED_FILTER
  const setOwnedFilter = (next: OwnedFilter) => activeList && setOwnedPick({ listId: activeList.id, filter: next })
  const ownedMatches = useMemo(() => ownedFilterMatches(activeList, ownedFilter), [activeList, ownedFilter])
  // 3.53: Columns, Owned and Filters are mutually exclusive.
  const [openMenu, setOpenMenu] = useState<'columns' | 'owned' | 'filters' | null>(null)
  // A menu closed by the other one opening must not clear the newly opened one, so closing only applies to itself.
  const toggleMenu = (menu: 'columns' | 'owned' | 'filters', open: boolean) =>
    setOpenMenu((current) => (open ? menu : current === menu ? null : current))
  const { settings: listSettings, updateSettings } = useListSettings()
  const showFutureSlots = listSettings.showFutureSlots
  const positions = useMemo(
    () => (dataset ? layoutPositions(Object.values(dataset.pokemon), TIERS[layoutTier].predicate) : new Map()),
    [dataset, layoutTier],
  )
  const ownedIds = useMemo(() => new Set(activeList?.ownedIds ?? []), [activeList])
  // 3.104 "Count evolution family": what each Pokémon can stand for in this tier, and which slots that covers now.
  const canCountFamily = !!dataset && hasFamilyData(dataset)
  const countFamily = canCountFamily && listSettings.countFamily
  const family = useMemo(() => (countFamily && dataset && tierSets ? familyIndex(dataset, tierSets[tierId]) : null), [countFamily, dataset, tierSets, tierId])
  const coverage = useMemo(() => (family ? familyCoverage(family, ownedIds) : undefined), [family, ownedIds])
  const viaName = (slug: string) => {
    const via = coverage?.get(slug)
    return via && family?.entries.get(via)?.name
  }
  // As text, so ticking any other row doesn't rebuild `entries` (and re-render every row).
  const ownedForms = family ? ownedFamilyForms(family, ownedIds).sort().join(' ') : ''
  const entries = useMemo(() => {
    if (!dataset) return []
    const inTier = TIERS[tierId].predicate
    const forms = new Set(ownedForms.split(' '))
    const isRelative = (e: PokemonEntry) => !!family && (family.rows.has(e.slug) || forms.has(e.slug))
    // Future rows: in the planned tier, not in the working one. Only when asked for, with the same filters.
    const showFuture = decided && showFutureSlots && layoutTier !== tierId
    const base = (e: PokemonEntry) => inTier(e) || (showFuture && TIERS[layoutTier].predicate(e)) || isRelative(e)
    return Object.values(dataset.pokemon)
      .filter(applyListFilter(base, filter, selectedGameIds))
      .sort((a, b) => a.sortIndex - b.sortIndex)
      .map((entry) => ({
        ...entry,
        box: decided ? (positions.get(entry.slug)?.box ?? null) : 0,
        slot: decided ? (positions.get(entry.slug)?.slot ?? null) : 0,
        future: !inTier(entry),
        relative: isRelative(entry),
        availableIn: hasAvailabilityData(entry) ? availableGames(entry, selectedGameIds) : null,
        eventIn: eventGames(entry, selectedGameIds),
        selectedGameCount: selectedGameIds.length,
      }))
  }, [dataset, tierId, layoutTier, decided, showFutureSlots, filter, selectedGameIds, positions, family, ownedForms])

  // Tier/plan changes only ever write `tier`/`layoutTier` (updateList / cloneList): owned data is never touched.
  function switchTier(next: TierId, keepPlan: TierId | null) {
    if (!activeList) return
    setPreviousPlan(keepPlan ? { listId: activeList.id, tier: keepPlan } : null)
    updateList(activeList.id, { tier: next, layoutTier: null }) // rule: any tier change asks for the plan again
  }

  function changeTier(next: TierId) {
    if (!activeList || next === tierId) return
    const hadBiggerPlan = decided && layoutTier !== tierId
    if (!tierSets || !decided) return switchTier(next, null)
    // Inside the current plan: nothing renumbers; the old plan is offered first again.
    if (coversTier(tierSets, layoutTier, next)) return switchTier(next, hadBiggerPlan ? layoutTier : null)
    // Outside it, Box/Slot would renumber: ask (copy to a new list, switch anyway, cancel).
    setPendingTier(next)
  }

  const setPlan = (target: TierId) => activeList && updateList(activeList.id, { tier: tierId, layoutTier: target })
  const keepFor = previousPlan && previousPlan.listId === activeList?.id ? previousPlan.tier : undefined
  const ownedInTier = tierSets && activeList ? activeList.ownedIds.length - ownedOutsideTier(tierSets, tierId, activeList.ownedIds) : 0
  // The ones that count through their family are already in the progress bar.
  const ownedOutside =
    tierSets && activeList
      ? ownedOutsideTier(
          tierSets,
          tierId,
          family && coverage ? activeList.ownedIds.filter((slug) => !countsForFamily(family, coverage, slug)) : activeList.ownedIds,
        )
      : 0
  const tierComplete = !!tierSets && tierSets[tierId].size > 0 && ownedInTier === tierSets[tierId].size
  // Advancing inside the plan keeps it: the only tier change that doesn't reset the plan (nothing moves).
  const advanceTargets =
    tierSets && decided ? validTargets(tierSets, tierId).filter((t) => coversTier(tierSets, layoutTier, t)) : []
  // 3.18 grid view: boxes of the planned tier, which slugs are tappable (in tier + filters/games), which are in tier.
  const viewMode = listSettings.viewMode
  const [tableSeen, setTableSeen] = useState(viewMode === 'table')
  if (viewMode === 'table' && !tableSeen) setTableSeen(true)
  const setViewMode = (mode: 'table' | 'grid') => updateSettings({ viewMode: mode })
  const boxes = useMemo(
    () => (dataset && viewMode === 'grid' ? layoutBoxes(Object.values(dataset.pokemon), TIERS[layoutTier].predicate) : []),
    [dataset, layoutTier, viewMode],
  )
  // The grid applies its own filter (3.35), independent of the table's.
  const gridFilterValue = gridFilter.filter
  const visibleInTier = useMemo(() => {
    if (!dataset || viewMode !== 'grid') return new Set<string>()
    const pass = applyListFilter(TIERS[tierId].predicate, gridFilterValue, selectedGameIds)
    return new Set(Object.values(dataset.pokemon).filter(pass).map((e) => e.slug))
  }, [dataset, viewMode, tierId, gridFilterValue, selectedGameIds])
  // 3.55: only the table has this option (it adds/removes rows); the grid always shows reserved slots.
  const toggleFutureSlots = () => updateSettings((current) => ({ showFutureSlots: !current.showFutureSlots }))
  const activeFilter = viewMode === 'grid' ? gridFilter : tableFilter
  const progress = useMemo(
    () =>
      ownedProgress(
        viewMode === 'grid' && dataset
          ? Object.values(dataset.pokemon).filter((e) => visibleInTier.has(e.slug))
          : entries.filter((e) => !e.future),
        ownedIds,
        coverage,
      ),
    [viewMode, dataset, visibleInTier, entries, ownedIds, coverage],
  )
  // Trophies use the FULL entry set of every tier (smallest first = lowest rank), never the
  // filtered `entries`, so display filters and the tier dropdown can't move a medal.
  const trophyTiers = useMemo(() => {
    if (!dataset) return []
    const all = Object.values(dataset.pokemon)
    return TROPHY_TIER_ORDER.map((id) => ({ id, name: TIER_LABELS[id], entries: all.filter(TIERS[id].predicate) }))
  }, [dataset])
  // 3.30: trophies are account-wide: the union of every list's owned slugs (e.g. Gen 1 in one list + Gen 2 in another).
  const trophyOwned = useMemo(() => unionOwned(Object.values(userState.lists)), [userState.lists])
  const trophies = useMemo(() => evaluateTrophies(trophyTiers, trophyOwned), [trophyTiers, trophyOwned])
  // 3.32: search only narrows what is displayed (progress, trophies and Box/Slot use `entries`).
  const tableRows = useMemo(() => {
    if (!search.trim() && !ownedMatches) return entries
    return entries.filter((e) => (!search.trim() || matchesSearch(e, search)) && (!ownedMatches || ownedMatches.has(e.slug)))
  }, [entries, search, ownedMatches])
  const searchMatches = useMemo(() => {
    if (!dataset || !search.trim()) return null
    return new Set(Object.values(dataset.pokemon).filter((e) => matchesSearch(e, search)).map((e) => e.slug))
  }, [dataset, search])
  // What the grid leaves undimmed: the search and the owned filter together.
  const gridMatches = useMemo(
    () => (searchMatches && ownedMatches ? new Set([...searchMatches].filter((slug) => ownedMatches.has(slug))) : (searchMatches ?? ownedMatches)),
    [searchMatches, ownedMatches],
  )
  // How many of the owned filter this view can show, before the search.
  const ownedShown = useMemo(() => {
    if (!ownedMatches) return 0
    const shown =
      viewMode === 'grid' ? boxes.flat().filter((slug) => visibleInTier.has(slug) || !tierSets?.[tierId].has(slug)) : entries.map((e) => e.slug)
    return shown.filter((slug) => ownedMatches.has(slug)).length
  }, [ownedMatches, viewMode, boxes, visibleInTier, tierSets, tierId, entries])
  // 3.106: a search that shows nothing says why. Nothing to say about the grid while its plan is undecided (no boxes yet).
  const searchMissing = useMemo(() => {
    if (!searchMatches || (viewMode === 'grid' && !decided)) return null
    if (searchMatches.size === 0) return 'none'
    const shown =
      viewMode === 'grid'
        ? boxes.some((box) => box.some((slug) => gridMatches?.has(slug) && (visibleInTier.has(slug) || !tierSets?.[tierId].has(slug))))
        : tableRows.length > 0
    return shown ? null : 'hidden'
  }, [searchMatches, gridMatches, viewMode, decided, boxes, visibleInTier, tierSets, tierId, tableRows])
  const entriesBySlug = useMemo(() => new Map(entries.map((entry) => [entry.slug, entry])), [entries])

  // 3.7b "obtained from" picker: which entry it's open for, and the element it's anchored to. No anchor = the Pokémon's
  // sheet, opened by a long press (3.93), a right click in the grid (3.95) or the table's game button on a phone (3.101),
  // which has the same games inside.
  const [picker, setPicker] = useState<{ slug: string; anchor: HTMLElement | null } | null>(null)
  const toggleGamePicker = useCallback(
    (slug: string, anchor: HTMLElement) => setPicker((prev) => (prefersSheet() ? { slug, anchor: null } : prev?.anchor === anchor ? null : { slug, anchor })),
    [],
  )
  const closeGamePicker = useCallback(() => setPicker(null), [])
  const openSheet = useCallback((slug: string) => setPicker({ slug, anchor: null }), [])
  useLongPress(openSheet)
  const popoverSlug = picker?.anchor ? picker.slug : null
  // Undefined (so nothing renders) if its entry was filtered out while open. Any other way of
  // changing the table (hiding a column, switching list/tier) starts with a tap outside the
  // popover, which already closes it.
  // The grid has its own filters and always shows the whole plan, so there the entry comes from the dataset.
  const pickerEntry = useMemo(() => {
    if (!picker || !dataset) return undefined
    if (viewMode !== 'grid') return entriesBySlug.get(picker.slug)
    const entry = Object.values(dataset.pokemon).find((e) => e.slug === picker.slug)
    return (
      entry && {
        ...entry,
        availableIn: hasAvailabilityData(entry) ? availableGames(entry, selectedGameIds) : null,
        eventIn: eventGames(entry, selectedGameIds),
      }
    )
  }, [picker, dataset, viewMode, entriesBySlug, selectedGameIds])
  const pickerOptions = useMemo((): GameOption[] => {
    if (!pickerEntry) return []
    const tagged = getOwnedGames(activeList, pickerEntry.slug)
    const events = new Set(pickerEntry.eventIn)
    const offered = new Set([...(pickerEntry.availableIn ?? []), ...events])
    // Only accessible and event-only (3.96) games are offered, plus any already-tagged game that no longer is (e.g. it
    // was deselected in Filters) — tags are a historical record, kept until unticked here.
    return GAMES.filter((game) => offered.has(game.id) || tagged.includes(game.id)).map((game) => ({
      id: game.id,
      name: game.name,
      note: !offered.has(game.id)
        ? 'not in selection'
        : events.has(game.id)
          ? 'event only'
          : getAvailabilityCategory(pickerEntry, game.id) === 'conditional'
            ? 'conditional'
            : undefined,
      eventOnly: events.has(game.id),
      checked: tagged.includes(game.id),
    }))
  }, [pickerEntry, activeList])

  const pickerEmptyMessage = pickerEntry?.availableIn === null ? 'No availability data' : 'Not obtainable in the selected games'

  // Deliberately does NOT depend on ownedIds/toggleOwned — TableRow renders the "owned" cell
  // itself from props instead of through this column's cell definition. Keeping this stable
  // (only depending on `dataset`) is what lets `rows` below stay referentially stable across
  // toggles, which is what makes the per-row React.memo above actually skip unrelated rows.
  const columns = useMemo(
    () =>
      [
        // Widths live in DEFAULT_COLUMN_WEIGHTS / `columnSizing`, not here. Content within each
        // cell (text, the sprite image, type badges) shrinks/truncates/wraps itself down to a
        // narrow column via generic CSS (see `Sprite`, the Types cell, and TableRow's shared
        // `overflow-hidden`/`truncate` wrapper) rather than any column-specific logic here.
        columnHelper.display({
          id: 'sprite',
          header: 'Sprite',
          enableHiding: false,
          cell: (ctx) => (dataset ? <Sprite dataset={dataset} entry={ctx.row.original} /> : null),
        }),
        columnHelper.accessor('name', { header: 'Name', enableHiding: false, sortFn: sortFn_alphanumeric }),
        // Bare species name without the form suffix (e.g. "Raichu" for "Raichu (Alolan)").
        columnHelper.accessor('species', { header: 'Species', sortFn: sortFn_alphanumeric }),
        columnHelper.display({
          id: 'types',
          header: 'Types',
          cell: (ctx) => (
            <div className="flex flex-wrap gap-1">
              {ctx.row.original.types.map((type) => (
                <TypeBadge key={type} type={type} />
              ))}
            </div>
          ),
        }),
        columnHelper.accessor('dex', { header: 'Dex', sortFn: sortFn_alphanumeric }),
        columnHelper.accessor('box', { header: 'Box', enableSorting: false, cell: (info) => boxCell(info.getValue()) }),
        columnHelper.accessor('slot', { header: 'Slot', enableSorting: false, cell: (info) => boxCell(info.getValue()) }),
        // Place in the displayed list (see TableRow's `position`); the cell is rendered there, so
        // this definition only supplies the header and the visibility-menu entry.
        columnHelper.display({ id: 'position', header: '#', cell: () => null }),
        // Numbers default to descending-first; ascending matches how every other column starts.
        columnHelper.accessor('generation', { header: 'Generation', sortFn: sortFn_basic, sortDescFirst: false }),
        columnHelper.accessor((row) => row.region ?? '—', {
          id: 'region',
          header: 'Region',
          sortFn: sortFn_alphanumeric,
        }),
        // Sorts by how many selected games it's obtainable in; no data sorts below 0.
        columnHelper.accessor((row) => row.availableIn?.length ?? -1, {
          id: 'availability',
          header: 'Availability',
          sortFn: sortFn_basic,
          sortDescFirst: false,
          cell: (ctx) => <AvailabilityCell entry={ctx.row.original} />,
        }),
        columnHelper.accessor('evolutionStage', { header: 'Stage', enableSorting: false }),
        // Rendered directly in TableRow instead — this cell definition is never invoked, it
        // only exists so the column shows up in the header row and the visibility menu.
        columnHelper.display({
          id: 'owned',
          header: 'Owned',
          enableHiding: false,
          cell: () => null,
        }),
        // TanStack's ColumnDef is invariant in TValue (footer/cell templates appear in both
        // producer and consumer position), so a heterogeneous array (string/number/unknown value
        // columns mixed together) can't structurally satisfy ColumnDef<Features, Data, unknown>[]
        // even though it's fine at runtime — a standard, safe cast for this known TS limitation.
      ] as ColumnDef<typeof features, TableEntry, any>[],
    [dataset],
  )

  // Controlled (not `initialState`) so a preference loaded from storage after the
  // table's first render — UserStateProvider's hydration is async — still takes
  // effect; `initialState` is a one-time seed TanStack won't re-apply on its own.
  const table = useTable(
    {
      features,
      columns,
      data: tableRows,
      // 3.91: rows are keyed by entry, not by position (the default). By position, a search or filter hands a row's
      // <img> to another entry, and the browser keeps painting the old picture until the new one has loaded.
      getRowId: (entry) => entry.slug,
      state: { columnVisibility, columnOrder, sorting },
      onColumnVisibilityChange: setColumnVisibility,
      onColumnOrderChange: setColumnOrder,
      onSortingChange: setSorting,
      // Always exactly one sorted column (toggle is asc <-> desc), never an "unsorted" state.
      enableSortingRemoval: false,
    },
    // v9 only re-renders for the state slices selected here — `sorting` must be one of them.
    (state) => ({ columnVisibility: state.columnVisibility, columnOrder: state.columnOrder, sorting: state.sorting }),
  )

  function updatePreviewPosition(x: number, y: number) {
    previewPosRef.current = { x, y }
    if (previewRef.current) {
      previewRef.current.style.left = `${x}px`
      previewRef.current.style.top = `${y}px`
    }
  }

  function handleHeaderPointerDown(columnId: string, label: string, e: ReactPointerEvent) {
    if (e.button !== 0) return
    e.preventDefault()

    // Snapshotted once per drag rather than measured on every pointermove — header positions
    // can't change mid-drag (no resizing/reflow happens until the drop), so repeated
    // getBoundingClientRect() calls on every move would just be forced-layout work for the same
    // answer, on a page with a ~1387-row table in its layout tree.
    const rects = Object.entries(headerRefs.current)
      .filter((entry): entry is [string, HTMLTableCellElement] => entry[1] !== null)
      .map(([id, el]) => {
        const rect = el.getBoundingClientRect()
        return { id, left: rect.left, right: rect.right }
      })

    updatePreviewPosition(e.clientX, e.clientY)
    setDrag({ columnId, label, hoverColumnId: columnId })

    // Same browser quirk as the resize handle below: the CSS cursor freezes to whatever was
    // under the pointer at `pointerdown` and isn't re-evaluated against new elements while the
    // button stays down, so the header's own `cursor-grab`/`active:cursor-grabbing` classes
    // don't reliably track the drag as the pointer crosses other headers/rows. Forcing it on
    // `document.body` for the drag's duration fixes it the same way.
    document.body.style.cursor = 'grabbing'
    document.body.style.userSelect = 'none'

    // Tracks the last hovered column outside React state so a render is only triggered when the
    // hovered column actually changes (once per column boundary crossed), not on every pointer
    // event.
    let lastHoverId = columnId
    const controller = new AbortController()

    function onPointerMove(moveEvent: PointerEvent) {
      updatePreviewPosition(moveEvent.clientX, moveEvent.clientY)
      const overId = findNearestColumn(rects, moveEvent.clientX)
      if (overId && overId !== lastHoverId) {
        lastHoverId = overId
        setDrag((prev) => (prev ? { ...prev, hoverColumnId: overId } : prev))
      }
    }

    function endDrag(finalClientX: number | null, finalClientY: number | null = null) {
      const moved =
        finalClientX === null || finalClientY === null
          ? true
          : Math.hypot(finalClientX - e.clientX, finalClientY - e.clientY) >= CLICK_MOVE_THRESHOLD_PX
      const column = table.getColumn(columnId)
      if (!moved && column?.getCanSort()) {
        // A press-and-release without moving is a click, not a reorder drag.
        column.toggleSorting()
      } else if (finalClientX !== null) {
        const overId = findNearestColumn(rects, finalClientX)
        if (overId) setColumnOrder((current) => reorderColumnIds(current, columnId, overId))
      }
      setDrag(null)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      controller.abort()
    }

    window.addEventListener('pointermove', onPointerMove, { signal: controller.signal })
    window.addEventListener('pointerup', (upEvent) => endDrag(upEvent.clientX, upEvent.clientY), { signal: controller.signal })
    // A cancelled gesture (e.g. the browser taking over for a touch scroll) still needs to clear
    // drag state and detach the listeners — without this they'd stay attached (and `endDrag`
    // would never run) for any drag that doesn't end in a plain pointerup.
    window.addEventListener('pointercancel', () => endDrag(null), { signal: controller.signal })
  }

  // Dragging the divider between two adjacent columns moves the boundary: the left column
  // grows by what the right one loses (see lib/columnWeights.ts). Pointer Events cover mouse,
  // touch and pen in one path; pointer capture keeps moves coming when the cursor leaves the
  // handle, so no window listeners are needed.
  function handleResizePointerDown(leftId: string, rightId: string, e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()

    const tablePx = tableRef.current?.getBoundingClientRect().width ?? 0
    const startX = e.clientX
    const startLeft = getColumnWeight(columnSizing, leftId)
    const startRight = getColumnWeight(columnSizing, rightId)
    const sum = visibleWeightSum
    const handle = e.currentTarget
    const pointerId = e.pointerId

    // Optional call: jsdom (tests) doesn't implement pointer capture.
    handle.setPointerCapture?.(pointerId)
    setResizingColumnId(leftId)
    // The browser freezes the CSS cursor to whatever was under the pointer at pointerdown, so it
    // is forced on <body> for the duration of the drag.
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const controller = new AbortController()

    function onMove(moveEvent: PointerEvent) {
      const { left, right } = resizeAdjacentPair({
        leftWeight: startLeft,
        rightWeight: startRight,
        visibleWeightSum: sum,
        tablePx,
        deltaPx: moveEvent.clientX - startX,
        leftMinPx: getColumnMinPx(leftId),
        rightMinPx: getColumnMinPx(rightId),
      })
      setColumnSizing((prev) => ({ ...prev, [leftId]: left, [rightId]: right }))
    }

    function end() {
      setResizingColumnId(null)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      controller.abort()
    }

    handle.addEventListener('pointermove', onMove, { signal: controller.signal })
    handle.addEventListener('pointerup', end, { signal: controller.signal })
    handle.addEventListener('pointercancel', end, { signal: controller.signal })
  }

  const hideableColumns = table
    .getAllColumns()
    .filter((column) => column.getCanHide())
    .map((column) => ({
      id: column.id,
      label: typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id,
      isVisible: column.getIsVisible(),
      toggle: () => column.toggleVisibility(),
    }))

  // The single value TableRow's memo actually needs to react to: which columns are visible, and
  // in what order. A primitive so the shallow-compare that drives memoization is exact rather
  // than relying on TanStack handing back a fresh object/array identity.
  const columnsKey = table
    .getVisibleLeafColumns()
    .map((column) => column.id)
    .join('|')

  const visibleColumnIds = (table.getHeaderGroups()[0]?.headers ?? []).map((header) => header.column.id)
  const visibleWeightSum = visibleColumnIds.reduce((sum, id) => sum + getColumnWeight(columnSizing, id), 0)
  const columnPercents = columnWidthsPercent(visibleColumnIds, columnSizing, tableWidth)
  // 3.22: more columns than this screen can show readably (each needs its minimum width).
  const tooManyColumns = tableWidth > 0 && visibleColumnIds.reduce((sum, id) => sum + getColumnMinPx(id), 0) > tableWidth

  // Lives on HomePage itself, not just /lists, so switching lists refreshes the table right
  // here instead of requiring a trip to another page.
  return (
    <div className="flex w-full flex-col gap-6 md:flex-row">
      <ListsSidebar>{dataset && <TrophiesPanel trophies={trophies} listCount={Object.keys(userState.lists).length} />}</ListsSidebar>
      <SpritesContext.Provider value={spritesOn}>
      <ShinyContext.Provider value={listSettings.showShiny}>
      <div className="min-w-0 flex-1">
        {result.loading && <p className="text-muted">Loading Pokémon data…</p>}
        {result.error && <p className="text-muted">Failed to load dataset: {result.error.message}</p>}
        {hydrated && Object.keys(userState.lists).length === 0 && <Navigate to={{ pathname: '/dashboard', search: location.search }} replace />}
        {!result.loading && !result.error && hydrated && !activeList && <TierPicker />}
        {!result.loading && !result.error && activeList && (
          <>
            <div className="relative mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight">Living Dex</h1>
                <ViewToggle value={viewMode} onChange={setViewMode} />
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <label className="flex cursor-pointer items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={listSettings.showShiny}
                    onChange={() => updateSettings((current) => ({ showShiny: !current.showShiny }))}
                  />
                  Show shiny
                </label>
                {/* Always on one line: a button that wrapped below would be covered by the menu of another. */}
                <div className="flex items-center gap-2 sm:gap-3">
                  {viewMode === 'table' && <ColumnVisibilityMenu
                      columns={hideableColumns}
                      onReset={resetColumns}
                      open={openMenu === 'columns'}
                      onOpenChange={(o) => toggleMenu('columns', o)}
                    />}
                  <OwnedFilterMenu
                    filter={ownedFilter}
                    tagged={taggedGames(activeList)}
                    onChange={setOwnedFilter}
                    open={openMenu === 'owned'}
                    onOpenChange={(o) => toggleMenu('owned', o)}
                  />
                  <FilterMenu
                    open={openMenu === 'filters'}
                    onOpenChange={(o) => toggleMenu('filters', o)}
                    toggles={[
                      { id: 'finalStageOnly', label: 'Final stage only', checked: activeFilter.filter.finalStageOnly, toggle: activeFilter.toggleFinalStageOnly },
                      { id: 'regionalFormsOnly', label: 'Hide non-regional forms', hint: 'Keeps the usual Pokémon and the regional forms (Alola, Galar, Hisui, Paldea), and hides the other forms', checked: activeFilter.filter.regionalFormsOnly, toggle: activeFilter.toggleRegionalFormsOnly },
                      { id: 'hideGenderVariants', label: 'Hide gender variants', checked: activeFilter.filter.hideGenderVariants, toggle: activeFilter.toggleHideGenderVariants },
                      { id: 'hideInaccessible', label: 'Hide inaccessible', checked: activeFilter.filter.hideInaccessible, toggle: activeFilter.toggleHideInaccessible },
                    ]}
                    games={{
                      options: GAMES.map((game) => ({ ...game, selected: selectedGameIds.includes(game.id) })),
                      toggle: toggleGame,
                      selectAll: selectAllGames,
                      selectNone: selectNoGames,
                    }}
                  />
                </div>
              </div>
            </div>
            {/* 3.19b: Tier and the box plan on one line. */}
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <label className="flex min-w-0 items-center gap-2 text-sm">
                Tier
                <select value={tierId} onChange={(e) => changeTier(e.target.value as TierId)} className="btn select">
                  {TROPHY_TIER_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {TIER_LABELS[id]}
                      {tierSets && ` (${tierSets[id].size} Pokémon)`}
                    </option>
                  ))}
                </select>
              </label>
              {tierSets && !decided && <PlanBanner sets={tierSets} tier={tierId} previousPlan={keepFor} onPlan={setPlan} />}
              {tierSets && decided && validTargets(tierSets, tierId).length > 0 && (
                <>
                  <span aria-hidden="true" className="text-muted">
                    ›
                  </span>
                  <PlanSelect
                    sets={tierSets}
                    tier={tierId}
                    layoutTier={layoutTier}
                    onPlan={setPlan}
                  />
                </>
              )}
              {viewMode === 'table' && decided && layoutTier !== tierId && (
                <OptionCheckbox
                  label="Show future slots"
                  hint="Also lists the Pokémon your plan adds."
                  checked={showFutureSlots}
                  onChange={toggleFutureSlots}
                />
              )}
              {canCountFamily && (
                <OptionCheckbox
                  label="Count evolution family"
                  hint="Counts what you can evolve or breed from yours."
                  checked={listSettings.countFamily}
                  onChange={() => updateSettings((current) => ({ countFamily: !current.countFamily }))}
                />
              )}
            </div>
            {tierComplete && (
              <div
                role="status"
                className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100"
              >
                <span className="flex-1">🎉 {TIER_LABELS[tierId]} complete!</span>
                {advanceTargets.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => activeList && updateList(activeList.id, { tier: t, layoutTier })}
                    className="cursor-pointer rounded-lg border border-emerald-600 px-2.5 py-1 text-xs font-medium hover:bg-emerald-500/10 dark:border-emerald-300"
                  >
                    Advance to {TIER_LABELS[t]}
                  </button>
                ))}
                {advanceTargets.length === 0 && validTargets(tierSets, tierId).length > 0 && (
                  <GuideLink className="text-xs underline">Looking for a bigger goal?</GuideLink>
                )}
              </div>
            )}
            {/* 3.26 / 3.32: search + Owned bar stay visible while scrolling; the table header sticks right under them. */}
            <div ref={stackRef} className="sticky top-[var(--safe-top)] z-30 -mx-1 mb-3 flex flex-col gap-2 bg-background px-1 pt-2 pb-1">
              <SearchBar value={search} onChange={setSearch} />
              <OwnedProgress progress={progress} />
              {ownedMatches && (
                <OwnedFilterNote
                  filter={ownedFilter}
                  shown={ownedShown}
                  hidden={ownedMatches.size - ownedShown}
                  onClear={() => setOwnedPick(null)}
                />
              )}
              {searchMissing && (
                <p role="status" className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm">
                  <span className="min-w-0 break-words">
                    {searchMissing === 'none' ? 'No Pokémon found for' : 'Outside this tier or hidden by your filters:'} “{search.trim()}”
                  </span>
                  <button type="button" onClick={() => setSearch('')} className="btn btn-sm">
                    Clear search
                  </button>
                </p>
              )}
            </div>
            {ownedOutside > 0 && (
              <p className="-mt-2 mb-3 text-xs text-muted">
                {ownedOutside} owned outside this tier (kept, but not counted in its progress)
                {viewMode === 'table' && decided && layoutTier !== tierId && !showFutureSlots && '. Turn on "Show future slots" to see them.'}
              </p>
            )}
            {/* 3.58/3.62: the table (604 memoised rows) stays mounted, only hidden, while the grid is shown, so switching back
                is a style change instead of a full re-render; the grid is cheap and mounts on demand. */}
            {viewMode === 'grid' && dataset && tierSets && (
              <div className="view-fade">
              {decided ? (
                <BoxGrid
                  dataset={dataset}
                  boxes={boxes}
                  inTier={tierSets[tierId]}
                  visible={visibleInTier}
                  ownedIds={ownedIds}
                  coverage={coverage}
                  matches={gridMatches}
                  onToggle={toggleOwned}
                  ownedGames={activeList.ownedGames}
                  onOpenSheet={openSheet}
                />
              ) : (
                <p role="status" className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">
                  🔒 Decide your box plan above to see your boxes.
                </p>
              )}
              </div>
            )}
            {(viewMode === 'table' || tableSeen) && (
            <div hidden={viewMode !== 'table'} className="view-fade">
            {/* Column widths are percentages that always sum to 100% (see lib/columnWeights.ts), so
                the table can never be wider or narrower than its container — nothing to scroll. */}
            {tooManyColumns && (
              <p role="note" className="mb-2 text-xs text-muted">
                Too many columns for this screen. Hide some in Columns to read them.
              </p>
            )}
            <div className="overflow-clip rounded-lg border border-border">
              <table ref={observeTable} className="w-full table-fixed border-collapse text-sm">
                {table.getHeaderGroups().map((headerGroup) => (
                  <colgroup key={headerGroup.id}>
                    {headerGroup.headers.map((header, index) => (
                      <col key={header.id} style={{ width: `${columnPercents[index]}%` }} />
                    ))}
                  </colgroup>
                ))}
                <thead>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id} className="border-b border-border bg-surface text-left">
                      {headerGroup.headers.map((header, index) => {
                        const nextHeader = headerGroup.headers[index + 1]
                        const isDragging = drag?.columnId === header.column.id
                        const isDropTarget = drag !== null && drag.hoverColumnId === header.column.id && !isDragging
                        const headerLabel =
                          typeof header.column.columnDef.header === 'string'
                            ? header.column.columnDef.header
                            : header.column.id
                        return (
                          <th
                            key={header.id}
                            ref={(el) => {
                              headerRefs.current[header.column.id] = el
                            }}
                            // Draggable from anywhere on the header, not just the grip icon — the
                            // icon is a visual affordance, not the only hit target.
                            onPointerDown={(e) => handleHeaderPointerDown(header.column.id, headerLabel, e)}
                            aria-sort={
                              header.column.getIsSorted() === 'asc'
                                ? 'ascending'
                                : header.column.getIsSorted() === 'desc'
                                  ? 'descending'
                                  : undefined
                            }
                            title={header.column.getCanSort() ? 'Click to sort' : undefined}
                            style={{ top: 'calc(var(--stack-h, 0px) + var(--safe-top, 0px))' }}
                            className={`sticky z-20 cursor-grab overflow-hidden bg-surface p-2.5 text-xs font-semibold tracking-wide text-muted uppercase select-none active:cursor-grabbing ${
                              isDragging ? 'opacity-30' : ''
                            } ${isDropTarget ? 'bg-brand/10' : ''} ${COLUMN_CELL_CLASS[header.column.id] ?? ''}`}
                          >
                            <div className="flex min-w-0 items-center gap-1">
                              <span className="shrink-0 text-xs text-muted">⠿</span>
                              {/* Truncates instead of overflowing into the next header when a
                                  resize (3.8f) shrinks this column below the label's width. */}
                              <span className="truncate">
                                {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                              </span>
                              {/* `aria-hidden` — `aria-sort` on the `<th>` already conveys this, and a
                                  visible-text arrow would change the header's accessible name. */}
                              {header.column.getIsSorted() && (
                                <span aria-hidden="true" className="shrink-0 text-[10px] text-brand">
                                  {header.column.getIsSorted() === 'asc' ? '▲' : '▼'}
                                </span>
                              )}
                            </div>
                            {/* The divider between this column and the next visible one — the last column
                                has none, since the table's right edge isn't a boundary between two
                                columns. */}
                            {nextHeader && (
                              <div
                                // `pointerdown` reaches the `<th>` first, whose own handler starts a
                                // column REORDER drag — stop it here so a resize never becomes one.
                                onPointerDown={(e) =>
                                  handleResizePointerDown(header.column.id, nextHeader.column.id, e)
                                }
                                // Wide hit area (the visible line below is only 1px) so it's easy to
                                // grab; kept inside the `<th>` because the `<th>` is overflow-hidden.
                                className="absolute top-0 right-0 z-10 h-full w-3 cursor-col-resize touch-none select-none"
                                // `aria-hidden`: a pointer-only handle has no keyboard interaction, and an
                                // `aria-label` would get folded into the `<th>`'s accessible name.
                                aria-hidden="true"
                                data-testid={`resize-handle-${header.column.id}`}
                              >
                                <div
                                  className={`pointer-events-none absolute top-0 right-0 h-full ${
                                    resizingColumnId === header.column.id ? 'w-1 bg-brand' : 'w-px bg-border'
                                  }`}
                                />
                              </div>
                            )}
                          </th>
                        )
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  <GamePickerContext.Provider value={toggleGamePicker}>
                    {table.getRowModel().rows.map((row, index) => (
                      <TableRow
                        key={row.id}
                        row={row}
                        position={index + 1}
                        owned={ownedIds.has(row.original.slug)}
                        ownedGames={getOwnedGames(activeList, row.original.slug)}
                        via={viaName(row.original.slug)}
                        pickerOpen={popoverSlug === row.original.slug}
                        onToggle={toggleOwned}
                        columnsKey={columnsKey}
                      />
                    ))}
                  </GamePickerContext.Provider>
                </tbody>
              </table>
            </div>
            </div>
            )}
          </>
        )}
      </div>
      {picker && !picker.anchor && pickerEntry && dataset && (
        <PokemonSheet
          dataset={dataset}
          entry={pickerEntry}
          owned={ownedIds.has(pickerEntry.slug)}
          options={pickerOptions}
          emptyMessage={pickerEmptyMessage}
          family={
            family && coverage
              ? {
                  via: viaName(pickerEntry.slug),
                  members: familyMembers(family, pickerEntry.slug, ownedIds).map((entry) => ({
                    entry,
                    owned: ownedIds.has(entry.slug),
                    covered: coverage.has(entry.slug),
                  })),
                  onToggle: toggleOwned,
                }
              : undefined
          }
          onToggleOwned={() => toggleOwned(pickerEntry.slug)}
          onToggleGame={(gameId) => toggleOwnedGame(pickerEntry.slug, gameId)}
          onClearGames={() => clearOwnedGames(pickerEntry.slug)}
          onClose={closeGamePicker}
        />
      )}
      {picker?.anchor && pickerEntry && dataset && (
        <GamePickerPopover
          anchor={picker.anchor}
          dataset={dataset}
          entry={pickerEntry}
          options={pickerOptions}
          emptyMessage={pickerEmptyMessage}
          onToggle={(gameId) => toggleOwnedGame(pickerEntry.slug, gameId)}
          onClear={() => clearOwnedGames(pickerEntry.slug)}
          onClose={closeGamePicker}
        />
      )}
      </ShinyContext.Provider>
      </SpritesContext.Provider>
      {pendingTier && activeList && tierSets && (
        <TierChangeDialog
          sets={tierSets}
          to={pendingTier}
          layoutTier={layoutTier}
          onCancel={() => setPendingTier(null)}
          onContinue={() => {
            switchTier(pendingTier, null)
            setPendingTier(null)
          }}
          onMigrate={() => {
            // The copy has the new tier and no plan yet: its banner asks, like any new tier.
            cloneList(activeList.id, { name: `${activeList.name} (${TIER_NAMES[pendingTier]})`, tier: pendingTier, layoutTier: null })
            setPendingTier(null)
          }}
        />
      )}
      {drag &&
        createPortal(
          <div
            ref={previewRef}
            className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold tracking-wide text-muted uppercase shadow-lg"
            style={{ left: previewPosRef.current.x, top: previewPosRef.current.y }}
          >
            {drag.label}
          </div>,
          document.body,
        )}
    </div>
  )
}

export default HomePage

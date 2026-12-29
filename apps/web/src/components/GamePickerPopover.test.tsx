import type { PokemonDataset, PokemonEntry } from '@living-dex/business-logic'
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import GamePickerPopover from './GamePickerPopover'
import type { GameOption } from './GameTable'

const entry = { slug: 'alpha', name: 'Alpha', dex: '0001', sprites: { id: '1' } } as unknown as PokemonEntry
const dataset = { sprite: { baseUrl: 'https://x/', variants: { front_default: '' } }, pokemon: { alpha: entry } } as unknown as PokemonDataset

const options: GameOption[] = [
  { id: 'red', name: 'Red', checked: true },
  { id: 'gold', name: 'Gold', note: 'conditional', checked: false },
]

// The popover is anchored to a real element, like the Owned-cell button it's opened from.
function Harness({
  onToggle = () => {},
  onClear = () => {},
  onClose = () => {},
  items = options,
  emptyMessage = 'Nothing here',
}: {
  onToggle?: (id: string) => void
  onClear?: () => void
  onClose?: () => void
  items?: GameOption[]
  emptyMessage?: string
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <button ref={setAnchor}>Open</button>
      <p>Elsewhere</p>
      {anchor && (
        <GamePickerPopover
          anchor={anchor}
          dataset={dataset}
          entry={entry}
          options={items}
          emptyMessage={emptyMessage}
          onToggle={onToggle}
          onClear={onClear}
          onClose={onClose}
        />
      )}
    </>
  )
}

test('lists each game with its checked state and note', async () => {
  render(<Harness />)
  const dialog = await screen.findByRole('dialog', { name: 'Obtained from — Alpha' })
  expect(dialog).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'Red' })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Gold (conditional)' })).not.toBeChecked()
})

test('ticking a game reports its id', async () => {
  const onToggle = vi.fn()
  render(<Harness onToggle={onToggle} />)
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Gold (conditional)' }))
  expect(onToggle).toHaveBeenCalledWith('gold')
})

test('shows the empty message when there are no games', async () => {
  render(<Harness items={[]} emptyMessage="No availability data" />)
  expect(await screen.findByText('No availability data')).toBeInTheDocument()
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
})

test('moves focus to the first checkbox once it is positioned', async () => {
  render(<Harness />)
  await screen.findByRole('dialog')
  expect(screen.getByRole('checkbox', { name: 'Red' })).toHaveFocus()
})

test('Escape closes it and returns focus to the anchor', async () => {
  const onClose = vi.fn()
  render(<Harness onClose={onClose} />)
  await screen.findByRole('dialog')
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
})

test('a press outside closes it, but one inside or on the anchor does not', async () => {
  const onClose = vi.fn()
  render(<Harness onClose={onClose} />)
  await screen.findByRole('dialog')

  fireEvent.pointerDown(screen.getByRole('checkbox', { name: 'Red' }))
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Open' }))
  expect(onClose).not.toHaveBeenCalled()

  fireEvent.pointerDown(screen.getByText('Elsewhere'))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('page scroll and resize close it, but scrolling its own list does not', async () => {
  const onClose = vi.fn()
  render(<Harness onClose={onClose} />)
  const dialog = await screen.findByRole('dialog')

  fireEvent.scroll(dialog)
  expect(onClose).not.toHaveBeenCalled()

  fireEvent.scroll(document)
  expect(onClose).toHaveBeenCalledTimes(1)

  fireEvent(window, new Event('resize'))
  expect(onClose).toHaveBeenCalledTimes(2)
})

test('names the picked games at the top (3.87)', async () => {
  const { rerender } = render(<Harness />)
  await screen.findByRole('dialog')
  rerender(<Harness items={options.map((o) => ({ ...o, checked: true }))} />)
  expect(screen.getByText('Red, Gold')).toBeInTheDocument()
  rerender(<Harness items={options.map((o) => ({ ...o, checked: false }))} />)
  expect(screen.getByText('No game picked yet')).toBeInTheDocument()
})

test('Clear shows only with a game picked, and the close button returns focus to the anchor (3.99)', async () => {
  const onClear = vi.fn()
  const onClose = vi.fn()
  const { rerender } = render(<Harness onClear={onClear} onClose={onClose} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Clear' }))
  expect(onClear).toHaveBeenCalledTimes(1)
  rerender(<Harness items={options.map((o) => ({ ...o, checked: false }))} onClose={onClose} />)
  expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
})

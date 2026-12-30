import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import ToolbarMenu from './ToolbarMenu'

const onOpenChange = vi.fn()
const onMark = vi.fn()
beforeEach(() => vi.clearAllMocks())

const page = (open = true) => (
  <>
    <ToolbarMenu label="Filters" open={open} onOpenChange={onOpenChange}>
      <input type="checkbox" aria-label="Final stage only" />
    </ToolbarMenu>
    <p>Blank</p>
    <div data-press-slug="pikachu">
      <button type="button" onClick={onMark}>
        Pikachu
      </button>
    </div>
    <button type="button" onClick={onMark}>
      Elsewhere
    </button>
  </>
)
const tap = (el: Element) => {
  fireEvent.pointerDown(el, { isPrimary: true })
  fireEvent.pointerUp(el, { isPrimary: true })
  fireEvent.click(el, { detail: 1 })
}

test('a tap outside closes it, one inside does not', () => {
  render(page())
  tap(screen.getByRole('checkbox'))
  expect(onOpenChange).not.toHaveBeenCalled()
  tap(screen.getByText('Blank'))
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
})

test('scrolling with a finger, or a drag that starts inside, leaves it open', () => {
  render(page())
  fireEvent.pointerDown(screen.getByText('Blank'), { isPrimary: true })
  fireEvent.pointerCancel(screen.getByText('Blank'), { isPrimary: true })
  fireEvent.pointerDown(screen.getByRole('checkbox'), { isPrimary: true })
  fireEvent.pointerUp(screen.getByText('Blank'), { isPrimary: true })
  expect(onOpenChange).not.toHaveBeenCalled()
})

test('the tap that closes it does not mark the Pokémon under it; the next one does, and other buttons always work', () => {
  const { rerender } = render(page())
  tap(screen.getByRole('button', { name: 'Pikachu' }))
  expect(onOpenChange).toHaveBeenCalledWith(false)
  expect(onMark).not.toHaveBeenCalled()
  rerender(page(false))
  tap(screen.getByRole('button', { name: 'Pikachu' }))
  expect(onMark).toHaveBeenCalledOnce()

  rerender(page())
  tap(screen.getByRole('button', { name: 'Elsewhere' }))
  expect(onMark).toHaveBeenCalledTimes(2)
})

test('Escape closes it and gives the focus back to its button', () => {
  render(page())
  screen.getByRole('checkbox').focus()
  fireEvent.keyDown(screen.getByRole('checkbox'), { key: 'Escape' })
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  expect(screen.getByText('Filters')).toHaveFocus()
})

test('closed, it listens to nothing', () => {
  render(page(false))
  tap(screen.getByText('Blank'))
  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(onOpenChange).not.toHaveBeenCalled()
})

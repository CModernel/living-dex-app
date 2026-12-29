import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import GameTags from './GameTags'

test('shows the console icon with no game, and the game badges instead once tagged (3.97)', () => {
  const { container, rerender } = render(<GameTags games={[]} />)
  expect(container.querySelector('svg')).toBeInTheDocument()
  rerender(<GameTags games={['red']} />)
  expect(container.querySelector('svg')).not.toBeInTheDocument()
  expect(screen.getByText('R')).toBeInTheDocument()
  expect(screen.queryByText(/^\+/)).not.toBeInTheDocument()
})

test('shows two badges at most and how many are left, or one in a narrow column (3.98)', () => {
  render(<GameTags games={['red', 'gold', 'x', 'scarlet', 'go']} />)
  expect(screen.getByText('R')).toBeInTheDocument()
  expect(screen.getByText('Go')).toBeInTheDocument()
  expect(screen.queryByText('X')).not.toBeInTheDocument()
  expect(screen.getByText('+3')).toHaveClass('hidden') // shown from the container width that fits two badges
  expect(screen.getByText('+4')).not.toHaveClass('hidden')
})

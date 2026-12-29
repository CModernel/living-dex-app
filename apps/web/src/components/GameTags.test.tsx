import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import GameTags from './GameTags'

test('shows the console icon with no game, and the game badges instead once tagged (3.97)', () => {
  const { container, rerender } = render(<GameTags games={[]} />)
  expect(container.querySelector('svg')).toBeInTheDocument()
  rerender(<GameTags games={['red']} />)
  expect(container.querySelector('svg')).not.toBeInTheDocument()
  expect(screen.getByText('R')).toBeInTheDocument()
  expect(screen.queryByTestId('game-total')).not.toBeInTheDocument()
})

test('shows two badges at most, plus how many are left and the total for a narrow column (3.97)', () => {
  render(<GameTags games={['red', 'gold', 'x', 'scarlet', 'go']} />)
  expect(screen.getByText('R')).toBeInTheDocument()
  expect(screen.getByText('Go')).toBeInTheDocument()
  expect(screen.queryByText('X')).not.toBeInTheDocument()
  expect(screen.getByTestId('game-more')).toHaveTextContent('+3')
  expect(screen.getByTestId('game-total')).toHaveTextContent('5')
})

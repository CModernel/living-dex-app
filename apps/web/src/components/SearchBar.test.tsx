import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import SearchBar from './SearchBar'

test('the phone keyboard leaves Pokémon names alone (it turned Milcery into Mockery)', () => {
  render(<SearchBar value="" onChange={() => {}} />)
  const box = screen.getByRole('searchbox', { name: 'Search Pokémon' })
  expect(box).toHaveAttribute('autocorrect', 'off')
  expect(box).toHaveAttribute('autocapitalize', 'off')
  expect(box).toHaveAttribute('spellcheck', 'false')
})

import { fetchDataset, type PokemonDataset } from '@living-dex/business-logic'
import { useEffect, useState } from 'react'

// Written into public/ by `npm run data` (predev/prebuild) from the private organizer, so it ships with the site.
const LOCAL_DATASET_URL = `${import.meta.env.BASE_URL}data/v2/living-form-full-data.json`

export type UseDatasetResult =
  | { dataset: null; loading: true; error: null }
  | { dataset: PokemonDataset; loading: false; error: null }
  | { dataset: null; loading: false; error: Error }

export function useDataset(): UseDatasetResult {
  const [state, setState] = useState<UseDatasetResult>({ dataset: null, loading: true, error: null })

  useEffect(() => {
    let cancelled = false

    fetchDataset(import.meta.env.VITE_DATASET_URL || LOCAL_DATASET_URL)
      .then((dataset) => {
        if (!cancelled) setState({ dataset, loading: false, error: null })
      })
      .catch((error: Error) => {
        if (!cancelled) setState({ dataset: null, loading: false, error })
      })

    return () => {
      cancelled = true
    }
  }, [])

  return state
}

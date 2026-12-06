import Chip from '../ui/Chip'

/**
 * Refine chips under the deck (DECISION-BRIEF §3 b7): Cheaper · Bigger · Only Khobar · Evening.
 * Each one re-ranks or narrows the deck in place; the page then says "Updated · 3 matches".
 * Cheaper and Bigger are two orders, so only one of them is on at a time.
 */
export interface Refine {
  sort: 'fit' | 'cheaper' | 'bigger'
  onlyKhobar: boolean
  evening: boolean
}

export const NO_REFINE: Refine = { sort: 'fit', onlyKhobar: false, evening: false }

export default function RefineChips({ value, onChange }: { value: Refine; onChange: (r: Refine) => void }) {
  return (
    <div role="group" aria-label="Refine the matches" className="d-row-x -mx-4 gap-2 px-4 pb-1">
      <Chip selected={value.sort === 'cheaper'} onClick={() => onChange({ ...value, sort: value.sort === 'cheaper' ? 'fit' : 'cheaper' })} className="shrink-0">
        Cheaper
      </Chip>
      <Chip selected={value.sort === 'bigger'} onClick={() => onChange({ ...value, sort: value.sort === 'bigger' ? 'fit' : 'bigger' })} className="shrink-0">
        Bigger
      </Chip>
      <Chip selected={value.onlyKhobar} onClick={() => onChange({ ...value, onlyKhobar: !value.onlyKhobar })} className="shrink-0">
        Only Khobar
      </Chip>
      <Chip selected={value.evening} onClick={() => onChange({ ...value, evening: !value.evening })} className="shrink-0">
        Evening
      </Chip>
    </div>
  )
}

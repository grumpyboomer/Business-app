import { useNavigate } from 'react-router-dom'
import { SPACE_TYPE_LABEL } from '../../config/business'
import { NEW_SPACE_AUTOFILL } from '../../data/ownerDemo'
import { suggestPrice } from '../../lib/priceSuggestion'
import { useJourney } from '../../state/JourneyContext'
import OwnerSteps from '../OwnerSteps'
import Button from '../ui/Button'
import { OwnerPage } from './OwnerUi'

/**
 * What /owner/price, /owner/availability and /owner/verify show when no space was described yet
 * (a deep link, a refresh after Reset demo, the expo jumping straight to a step). Instead of a
 * dead end it offers the demo warehouse in one tap: the listing is filled in and the screen opens
 * on it, every detail still editable (step 1 in the rail reopens the questions, pre-filled).
 * From the Pello comparison, 6 Dec ("Use the example warehouse" on every owner gate).
 */
export default function ListingGate({ step, lead }: { step: 'price' | 'availability' | 'verify'; lead: string }) {
  const { dispatch } = useJourney()
  const navigate = useNavigate()
  const s = NEW_SPACE_AUTOFILL

  const useDemo = () => {
    dispatch({ type: 'setListing', listing: s })
    // Past the price step, a listing needs rates too: take the suggested ones (editable on step 2).
    if (step !== 'price') {
      const p = suggestPrice({ type: s.type, city: s.city, sizeSqm: s.sizeSqm }, new Date().getMonth() + 1)
      dispatch({ type: 'setOwnerPrice', pricePerHour: p.hourly, pricePerDay: p.daily })
    }
  }

  return (
    <OwnerPage>
      <OwnerSteps step={1} />
      <section className="px-4 pt-10 text-center">
        <h1 className="font-display text-[28px] font-bold leading-9 text-ink">Tell us about your space first</h1>
        <p className="mt-2 text-slate">{lead}</p>
        <div className="card mt-8 p-4 text-left">
          <p className="label">Demo space</p>
          <p className="mt-1 font-display text-[20px] font-semibold leading-7 text-ink">{s.name}</p>
          <p className="text-[15px] leading-5 text-slate tabular-nums">
            {s.sizeSqm} m² {SPACE_TYPE_LABEL[s.type].toLowerCase()} · up to {s.capacity} guests · {s.district}, {s.city}
          </p>
          <p className="mt-2 text-[13px] leading-[18px] text-slate">Fills in every answer for you. You can change any of it.</p>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          <Button variant="primary" block onClick={useDemo}>
            Use the demo warehouse
          </Button>
          <Button variant="secondary" block onClick={() => navigate('/owner/list', { replace: true })}>
            Start with step 1
          </Button>
        </div>
      </section>
    </OwnerPage>
  )
}

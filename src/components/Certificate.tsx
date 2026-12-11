import type { BondResult } from '../bond/math.ts'
import type { WorkshopState } from '../bond/model.ts'
import { money, points } from '../format.ts'

const KIND_LABEL = {
  par: 'Par',
  premium: 'Premium',
  discount: 'Discount',
} as const

export function Certificate({ state, result }: { state: WorkshopState; result: BondResult }) {
  const cadence = state.frequency === 1 ? 'Once a year' : 'Twice a year'
  return (
    <article className={`note note-${result.relationship}`} aria-label="Bond terms">
      <header className="note-head">
        <div>
          <p className="note-kicker">Fixed coupon</p>
          <h3>Plain Bond</h3>
        </div>
        <p className={`seal seal-${result.relationship}`}>{KIND_LABEL[result.relationship]}</p>
      </header>
      <dl className="note-terms">
        <div>
          <dt>Face value</dt>
          <dd>{money(state.face, 0)}</dd>
        </div>
        <div>
          <dt>Coupon rate</dt>
          <dd>{points(state.couponPercent)}</dd>
        </div>
        <div>
          <dt>Payments</dt>
          <dd>{cadence}</dd>
        </div>
        <div>
          <dt>Each payment</dt>
          <dd>{money(result.couponPerPeriod, 2)}</dd>
        </div>
        <div>
          <dt>Matures in</dt>
          <dd>
            {state.years} {state.years === 1 ? 'year' : 'years'}
          </dd>
        </div>
        <div>
          <dt>Number of payments</dt>
          <dd>{result.periods}</dd>
        </div>
      </dl>
      <div className="note-price">
        <div>
          <span>Price today</span>
          <strong data-testid="price">{money(result.price, 2)}</strong>
          <small data-testid="price-exact">{money(result.price, 4)}</small>
        </div>
        <div>
          <span>Yield to maturity</span>
          <strong data-testid="yield">{points(state.yieldPercent)}</strong>
          <small>{state.frequency === 1 ? 'Compounded yearly' : 'Compounded twice a year'}</small>
        </div>
      </div>
    </article>
  )
}

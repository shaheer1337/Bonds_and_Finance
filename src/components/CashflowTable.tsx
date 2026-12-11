import type { BondResult } from '../bond/math.ts'
import { money, percent, yearLabel } from '../format.ts'

export function CashflowTable({ result, mode }: { result: BondResult; mode: 'price' | 'duration' }) {
  if (mode === 'duration') {
    return (
      <div className="scroll-table">
        <table>
          <caption>
            Weights use unrounded present values. The total is Macaulay duration. A row can disagree with that total in
            the last shown digit because the row is rounded.
          </caption>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Present value</th>
              <th scope="col">Weight</th>
              <th scope="col">Time × weight</th>
            </tr>
          </thead>
          <tbody>
            {result.cashflows.map((row) => (
              <tr key={row.period}>
                <th scope="row">{yearLabel(row.timeYears)}</th>
                <td>{money(row.presentValue, 4)}</td>
                <td>{percent(row.weight, 2)}</td>
                <td>{(row.timeYears * row.weight).toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3}>
                Macaulay duration
              </th>
              <td>{result.macaulayDuration.toFixed(4)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    )
  }

  return (
    <div className="scroll-table">
      <table>
        <caption>
          Row amounts are rounded for reading. The price is the sum of the unrounded present values.
        </caption>
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">Coupon</th>
            <th scope="col">Principal</th>
            <th scope="col">Cashflow</th>
            <th scope="col">Discount factor</th>
            <th scope="col">Present value</th>
          </tr>
        </thead>
        <tbody>
          {result.cashflows.map((row) => (
            <tr key={row.period}>
              <th scope="row">{yearLabel(row.timeYears)}</th>
              <td>{money(row.coupon, 2)}</td>
              <td>{money(row.principal, 2)}</td>
              <td>{money(row.amount, 2)}</td>
              <td>{row.discountFactor.toFixed(6)}</td>
              <td>{money(row.presentValue, 4)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={5}>
              Price
            </th>
            <td data-testid="price-sum">{money(result.price, 4)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

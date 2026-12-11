# Plain Bond

An interactive primer for one fixed-coupon bond: what it pays, how that payment stream is priced, and how duration describes the price move when the yield changes.

## Run

```bash
npm install
npm run dev
```

## Checks

```bash
npm test
```

The tests compare price, Macaulay duration, modified duration, and convexity with hand-worked present values and with numerical derivatives of the price.

## What the math assumes

The bond is valued on a coupon date, so accrued interest is zero and the clean price equals the invoice price. The yield is a nominal annual yield to maturity, compounded once per coupon period. Redemption is at face value. On those terms, the price per 100 of face matches Excel's `PRICE`, Macaulay duration matches `DURATION`, and modified duration matches `MDURATION`.

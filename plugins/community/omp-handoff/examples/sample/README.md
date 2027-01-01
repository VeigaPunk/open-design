# Example: pricing page

**Request:** "Hand this pricing page to OMP. We use Next.js and Tailwind."

**Result**

```text
handoff-omp/
  BRIEF.md
  tokens.json
  design/
    pricing.html
    pricing.css
    logo.svg
```

**From `BRIEF.md`**

| State | Status |
| --- | --- |
| Monthly and yearly toggle | shown |
| Keyboard focus | shown |
| Payment error | not shown |

Open questions:

1. What happens to the yearly price when a discount code is applied?
2. The design has no payment error. Should it appear beside the button?

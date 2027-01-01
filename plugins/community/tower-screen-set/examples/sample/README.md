# Example: clinic booking flow

**Request:** "Design search, doctor profile, booking, and confirmation."

| File | One job | States |
| --- | --- | --- |
| `search.html` | Find a doctor | results, no results |
| `profile.html` | Decide on a doctor | available, fully booked |
| `booking.html` | Choose a time and confirm | open, slot just taken |
| `confirmation.html` | Know what happens next | confirmed |

**Found in the joining pass**

- The profile said "Reserve" and the booking page said "Book appointment". Both
  now say "Book appointment".
- The confirmation showed a different price. It now uses the contract's data.

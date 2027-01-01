# Structure of BRIEF.md

Keep it under two pages. Link to files instead of pasting them.

1. **Goal.** One sentence: who uses this screen, and what for.
2. **Files.** A table with each file and its purpose.
3. **Target stack.** Framework, styling, and component library. Name the
   existing components to reuse.
4. **Screens and regions.** For each region: purpose, content, and the matching
   selector in `design/`.
5. **States.** Default, hover, focus, loading, empty, error, and success. Mark
   each one `shown` or `not shown`.
6. **Responsive behavior.** What changes at each breakpoint in the source.
7. **Acceptance checks.** Statements that a person or a test can verify.
8. **Open questions.** Everything the design does not answer.

Example acceptance checks:

- At 360 px wide the page does not scroll sideways.
- Pressing Tab reaches the plan picker, then the submit button.
- An empty cart shows the message in `design/cart-empty.html`.

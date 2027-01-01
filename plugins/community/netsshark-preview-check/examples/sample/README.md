# Example: page loads without styles

**Request:** "The client says our preview has no styling. It looks fine to me."

| Step | Result | Evidence |
| --- | --- | --- |
| Name, connection, certificate | ok | same result from two networks |
| Response | ok | status 200 |
| Assets | fails | `styles.css` redirects to a login page when signed out |

**Cause:** preview protection covers the stylesheet, so only signed-in people
see it.

**Fix:** share a link that includes access to the preview, or turn off
protection for this one deployment. Both choices are left to the user.

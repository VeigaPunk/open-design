# Report format

```markdown
# Preview check: preview.example.com

**Cause:** the certificate does not cover this subdomain.

| Step | Result | Evidence |
| --- | --- | --- |
| Name | ok | two resolvers return the same address |
| Connection | ok | connected in 0.04 s |
| Certificate | fails | valid for example.com only |
| Response | not tested | depends on the certificate |

**Fix:** add preview.example.com to the hosting project and let it issue a
certificate.
**Expected effect:** the warning disappears. Nothing else changes.
**Undo:** remove the domain from the project.
**Check again:** open the link, or run `curl -sSI https://preview.example.com`.
```

Use only `ok`, `fails`, `not tested`, and `could not determine`.

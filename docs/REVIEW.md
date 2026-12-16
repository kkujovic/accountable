# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't. That includes the settings of hosted services (Supabase, Render) the app's security depends on, such as who can sign up: each one the app needs, and that the service doesn't set safely by default, is a written setup step in the spec and in `docs/STATUS.md`.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that it touches and `plan.md` say, with nothing missing and nothing extra. `intent.md`, `plan.md` and the spec agree with each other; where they don't, report which one the code follows.
- **Spec kept up to date:** if the change alters what the product does, `docs/spec.md` and every area file it affects are updated in the same change.
- **Undescribed code:** flag any code that neither `docs/spec.md` nor an area file in `docs/specs/` describes.
- **Standards:** the change follows `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
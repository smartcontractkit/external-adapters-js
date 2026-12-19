# 0008. Session-start gating is always on: the enable/disable switches are removed

Status: accepted

Date: 2026-12-18

Cross-references:
[ADR-0006](./0006-session-start-gating-no-tolerance-and-hard-coded-fallback.md) (24/5
session-start gating and its fallback),
[ADR-0007](./0007-247-session-start-gating-weekend-and-fail-closed.md) (24/7 session-start gating),
the [stream freshness gating TDD](../stream-freshness-gating-tdd.md) and the
[24/7 session-start gating TDD](../issuer-247-session-start-gating-tdd.md).

## Context

Session-start gating shipped on both tokenized-equity paths behind instance-level env switches:
`SESSION_START_GATING_ENABLED` for the 24/5 price endpoints and
`ISSUER_247_SESSION_START_GATING_ENABLED` for the 24/7 `issuer-price-247` endpoint. The switches
existed so the checks could ship dark and be enabled per environment during rollout, and so an
operator could turn a check off without a code revert.

The checks are now stable and are the intended default behavior. Keeping the switches has costs
that no longer buy anything:

- A switch is a footgun: a mis-set or stale value silently disables warm-up protection, the exact
  failure mode the checks exist to prevent.
- They add a per-environment config surface and a NOP rollout step whose only purpose was to turn
  on a behavior we now always want.

## Decision

- **Remove both env switches.** `SESSION_START_GATING_ENABLED` and
  `ISSUER_247_SESSION_START_GATING_ENABLED` are deleted from the settings definition; session-start
  gating is always on and cannot be disabled by configuration.
- **The skip is a property of the request, not a switch.** The 24/5 check applies only to requests
  that carry `sessionMarket`/`sessionMarketType`; a request without market identity (for example
  the `smoother: 'none'` feeds) has no session to gate against and passes through. This behavior is
  unchanged — it was never the switch's job.
- **The `marketSessionOverride` test hook loses its gating precondition.** It now requires only
  `ALLOW_MARKET_SESSION_OVERRIDE=true`; the additional "gating must be enabled" check is removed
  with the switch it referenced.
- **Rollback is an image revert.** There is no env switch to turn gating off; the previous image is
  the only way back.

## Considered Options

- **Keep the switches but default them on (the intermediate stance).** Rejected: a disable switch
  invites accidental disablement and keeps the rollout/config surface for a behavior that is now
  unconditional. Defaulting on does not remove the footgun, it only changes the default.
- **Keep only one of the two switches.** Rejected: both paths share the same rationale; keeping one
  would be an arbitrary asymmetry.
- **Retain the switches for staging-only use.** Rejected: the `marketSessionOverride` hook already
  covers deterministic staging verification of the rejection path without a global disable.

## Consequences

- The 24/5 and 24/7 checks are active on every deploy. The deploy-order requirement from ADR-0007
  stands and is now enforced by gating being always on rather than by an enable step: the
  tradinghours release carrying the `endTime` passthrough must be live before the tokenized-equity
  image, or WEEKEND reports fail closed with 503 `Session start unknown`.
- NOPs receive the change with no enable step; the NOP-facing runbook note travels with the release
  notes.
- Rolling back session-start gating means reverting to the previous EA image.
- The staleness check (`DS_VALID_MAX_AGE_SECONDS` and its per-session overrides) is unaffected: it
  remains dark and opt-in, and is enabled by a separate follow-on effort.

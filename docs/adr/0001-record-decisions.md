# ADR 0001 — Record architecture decisions

Date: 2026-12-05 · Status: Accepted

## Context
Work is done largely by agents with no memory between sessions. Decisions made in chat are lost.

## Decision
Every significant technical or product-tenet decision is recorded as an ADR in docs/adr/. Agents read relevant ADRs before changing related code and propose a new ADR rather than silently diverging.

## Consequences
Slightly more writing up front; far less re-litigating and drift.

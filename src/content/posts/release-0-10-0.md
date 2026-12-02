---
title: 'prompt-triage 0.8.0 to 0.10.0: active time, tokens and a hand-off auto mode allows'
pubDate: 2026-12-01T10:00:00Z
description: 'Six releases since 0.7.6: active time on the status row, context tokens in /triage-stats, a refine fill that retries, the opus medium-effort label and a hand-off that works in auto mode.'
author: 'Shawn Sandy'
tags: ['claude-code', 'prompt-triage', 'release']
publish: true
---

prompt-triage shipped six releases between 0.7.6 and 0.10.0. Two add figures, two fix things that
went wrong in real sessions, one changes a label and one reorganizes the code. Every change is listed
on the [changelog](/changelog#v0-10-0).

## 0.10.0: context tokens in /triage-stats

The decision log already kept each session's cost, prompts, context percent and effort. Each entry
now also records `tokens`, the tokens in the context window at the end of the latest turn, and
`/triage-stats` reports them next to cost:

- a table for each rating and choice: the sessions with a reading, their average tokens in compact
  form (`45K`), and the average tokens per prompt over the sessions that sent one,
- an average tokens column in the table of cost by rating and effort.

`tokens` measures how full the context is, not a running total of what the session used, so a
`/compact` lowers it. Entries logged before 0.10.0 have no reading, so until new sessions record
some, one line stands in for the table. Notes under it count the sessions left out for a missing or
unreadable reading. More in [the decision log](/posts/decision-log).

## 0.8.0: active time on the status row

The Session estimate row now says how long the session has been active:

```text
Session estimate: $0.42 · 3 prompts · 3m 5s active · 52.6K tokens · 26% context   Manage context
```

The engine reports cost and context but no active time, so the plugin sums it: the run time of each
main-loop turn, tool time included. Subagent turns are skipped, because they run inside a main
turn's time. The figure appears once it reaches a second and updates when a turn ends, not while one
runs. It lives in memory only, so `/clear`, `/resume`, `/branch` and a reload of the mod start it
over, and it will not match the desktop app's own active figure exactly.

## 0.8.1: a refused refine fill is tried again

A desktop session picked **Refine prompt**, answered the questions, and ended with no rewrite in
the box and no turn run. The prompt box had refused the fill, most likely because a dialog still
held the keys, and the fallback note was drawn raw on one row, line breaks and all.

A refused fill is now tried once more after a second. The retry is skipped when the session has no
prompt box, and when you typed in the box meanwhile, since the fill replaces the draft. If the box
still refuses, the note says why (a dialog was open, the session has no prompt box, or no reason
given) and shows the rewrite on one readable row. See [Refine prompt](/posts/refine-prompt).

## 0.9.0: opus at medium effort

The plugin already floors `complex` prompts at medium effort on opus, but the dialog never said so.
The opus button now reads **Switch to opus (medium effort or higher)**, and a `complex` rating's
dialog names opus at medium effort as the recommended default, following Anthropic's advice to
start most work on Opus 5.5 at its default effort. The copy says "recommended default", not "best":
medium scores a little below high on hard benchmarks. The label is cosmetic, and the decision log
still records the choice as `Switch to opus`. More on the floor in [the effort floor](/posts/post-2).

## 0.9.1: the hand-off works in auto mode

**Open in a new session** and **Run in: New session** ask Claude to start a fresh session with
`start_session`. In auto mode every hand-off failed with a "Session not started" card, and Claude did
the task in the current session instead.

The instruction reaches Claude as hook context, not as your own words, so a session started outright
could not be traced back to you, and auto mode blocked it. The plugin now asks for an offer: a card
with **New session** and **Do it here**. Your click on that card is the approval auto mode accepts.
The cost is one extra click after you have already chosen the hand-off.

## 0.9.2: register.ts split into modules

`hooks/register.ts` had grown to 1,280 lines. Its pure parts moved, unchanged, into `hooks/lib/`:
models, the model override, stats, the decision log, the prompt count and the pickers. `register.ts`
is now 807 lines with the same public exports, and the version-bump workflow watches `hooks/lib/`
so a change there still ships a release. Nothing you see changed.

The repo also gained a hook that runs `claude plugin validate .` after each edit, so a broken
manifest shows up straight away instead of at release.

## Updating

Installed sessions run the cached copy of the plugin, so these changes reach you once the plugin
updates to 0.10.0 and you start a new session.

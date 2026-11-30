# LinkedIn post: prompt-triage promo video

## Post

I once left a Claude Code session on Fable at high effort and forgot to switch back.
That cost 25% of my weekly tokens, in one day.

So I built prompt-triage, a Claude Code mod that rates your first prompt with one small Haiku call and suggests the model that fits: simple to Haiku, moderate to Sonnet, complex to Opus, long-running to Fable. It is a dialog, not an override. If the suggestion matches your model, you see nothing.

My numbers, across 116 rated sessions: I took the cheaper pick 61 times. That work cost about $159. The same tokens at Opus rates would be about $351.

That is an estimate from my own sessions, not a bill, and it is not all the plugin. My work changed too. Hard jobs still get the big model. The rating just makes you ask first.

Try it: open a new session, type something vague on purpose, and pick Refine prompt (no dialog means it matched your model and was sent, so use /refine-prompt on the next one). If the rating gets it wrong, tell me. I want to hear about it.

claude plugin install prompt-triage --marketplace shawn-sandy/prompt-triage
github.com/shawn-sandy/prompt-triage

#ClaudeCode #DeveloperTools #AI

## Alternative opening hook

Every Claude Code session starts on whatever model you used last, usually the biggest one.
Nothing checks whether that model fits the task.

## Sources

All from `video/promo-deck/script.txt` on the `video/promo-deck-spec` branch, at commit ba428ad (https://github.com/shawn-sandy/prompt-triage-app/blob/ba428ad0d5abfa48f88e295d72819c5db2daaf35/video/promo-deck/script.txt), unless noted.

- Fable/high effort, 25% in one day: script paragraph 2.
- One Haiku call, the four routes, no dialog on a match: paragraph 3. "Dialog, not an override": paragraph 4.
- 116 sessions, 61 cheaper picks, ~$159 vs ~$351, the caveats, "ask first": paragraph 12.
- Vague prompt, Refine prompt, "tell me": last paragraph.
- Alternative hook: paragraphs 1 and 11.
- Install command and repo link: [short.json](https://github.com/shawn-sandy/prompt-triage-app/blob/ba428ad0d5abfa48f88e295d72819c5db2daaf35/video/promo-deck/short.json) (closing scene), not script.txt.

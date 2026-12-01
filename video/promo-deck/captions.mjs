// @ts-check
// words.json (word timestamps of the recorded narration) -> captions.vtt.
// Captions follow what is actually spoken, not short.json's `vo`.
import { readFileSync, writeFileSync } from 'node:fs'

const [, , wordsPath, outPath] = process.argv
if (!wordsPath || !outPath) throw new Error('usage: node captions.mjs words.json captions.vtt')

/** @type {{ text: string, type?: string, start: number, end: number }[]} */
const words = JSON.parse(readFileSync(wordsPath, 'utf8')).words.filter(
  (/** @type {{ type?: string }} */ w) => (w.type ?? 'word') === 'word'
)
if (!words.length) throw new Error(`${wordsPath}: no words`)

const MAX_CHARS = 42 // one readable caption line
const ts = (/** @type {number} */ s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23)

/** @type {{ start: number, end: number, text: string }[]} */
const cues = []
let cur = null
for (const w of words) {
  const text = w.text.trim()
  // A sentence's last word may overrun the line a little, so it is not left alone on a cue.
  const limit = /[.?!]$/.test(text) ? MAX_CHARS + 10 : MAX_CHARS
  if (cur && (cur.text.length + 1 + text.length > limit || /[.?!]$/.test(cur.text))) {
    cues.push(cur)
    cur = null
  }
  cur = cur
    ? { ...cur, end: w.end, text: `${cur.text} ${text}` }
    : { start: w.start, end: w.end, text }
}
if (cur) cues.push(cur)

writeFileSync(
  outPath,
  'WEBVTT\n\n' + cues.map(c => `${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n')
)
console.log(
  `${outPath}: ${cues.length} cues, ${words.length} words, ends ${ts(cues[cues.length - 1].end)}`
)

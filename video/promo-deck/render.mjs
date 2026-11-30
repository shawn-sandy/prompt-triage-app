// @ts-check
// Renders short.json with the OnCue engine, with the design system's scene
// backgrounds (src/styles/components/_scene-backgrounds.scss) behind each beat.
// The engine has no background-pattern option, so this wraps it instead of
// patching it: the pattern CSS is compiled from the repo's own SCSS and added
// to the engine's scenes page (video) and to each slide's background (deck).
//
//   node render.mjs stills|video|deck [--out file]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as sass from 'sass'

const here = dirname(fileURLToPath(import.meta.url))
const engine = resolve(process.env.ONCUE_ENGINE ?? join(homedir(), 'repos/oncue/oncue-engine'))
const req = createRequire(join(engine, 'package.json'))
const { loadSpec, checkPictures, contrast } = req('./dist/spec.js')
const { writeScenes } = req('./dist/scenes.js')
const { buildTimeline, readWords, stillTimes } = req('./dist/timeline.js')
const { renderStills, renderVideo, launchOptions } = req('./dist/capture.js')
const { writeDeck } = req('./dist/deck.js')

const PATTERNS = 6 // data-scene-bg="0".."5"; beat i takes pattern i % 6
// --scene-tint-rgb, light value, from src/styles/_design-tokens.scss.
const TINT = '18 122 58'
// Pattern layer opacity. Kickers (accent) and sub lines (muted) sit straight on
// the ground, so the pattern is thinned until both keep 4.5:1 over its darkest
// pixel. `deck` measures this and fails below 4.5.
const STRENGTH = Number(process.env.SCENE_BG_STRENGTH ?? 0.3)

const sceneCss = sass.compile(join(here, '../../src/styles/components/_scene-backgrounds.scss')).css
const bgCss = `:root{--scene-tint-rgb:${TINT}}${sceneCss}.pt-bg{position:absolute!important;inset:0;opacity:0}`

const [cmd, ...rest] = process.argv.slice(2)
const outFlag = rest.indexOf('--out')
const outArg = outFlag >= 0 ? rest[outFlag + 1] : undefined
if (outFlag >= 0 && (!outArg || outArg.startsWith('--'))) throw new Error('--out needs a file path')
const out = outArg ? resolve(outArg) : null
const file = (/** @type {string} */ name) => join(here, name)

const loaded = loadSpec(file('short.json'))
await checkPictures(loaded)
const { spec } = loaded
const size = { width: spec.format.width, height: spec.format.height }
const build = file('build')

/** Writes the engine's scenes page, then adds one pattern layer per beat that fades with its scene. */
async function scenesPage() {
  const html = await writeScenes(loaded, join(build, 'scenes'), engine)
  // Runs before render.js: wraps renderAt when the engine assigns it, so each
  // layer's opacity stays a pure function of time, like the rest of the page.
  const script = `(() => {
  let layers
  const sync = () => {
    const scenes = [...document.querySelectorAll('.scene')]
    layers ??= scenes.map((_, i) => {
      const d = document.createElement('div')
      d.className = 'pt-bg'
      d.dataset.sceneBg = String(i % ${PATTERNS})
      document.getElementById('stage').prepend(d)
      return d
    })
    scenes.forEach((s, i) => {
      layers[i].style.opacity = s.style.visibility === 'visible' ? String(Number(s.style.opacity) * ${STRENGTH}) : '0'
    })
  }
  let inner
  Object.defineProperty(window, 'renderAt', {
    get: () => inner && ((t) => { inner(t); sync() }),
    set: (f) => { inner = f },
  })
})()`
  const page = readFileSync(html, 'utf8')
  if (!page.includes('</head>'))
    throw new Error(`${html}: no </head> to add the scene backgrounds to`)
  writeFileSync(
    html,
    page.replace('</head>', `<style>${bgCss}</style><script>${script}</script></head>`)
  )
  return html
}

function timeline() {
  const audio = file('voiceover.mp3')
  const seconds = Number(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio],
      {
        encoding: 'utf8',
      }
    ).trim()
  )
  const tl = buildTimeline(spec, readWords(file('words.json')), seconds)
  for (const w of tl.warnings) console.warn('warning:', w)
  return { tl, audio }
}

/** @param {{ scene: number, scale: number, fits: boolean }[]} fit */
function reportFit(fit) {
  writeFileSync(join(build, 'fit.json'), JSON.stringify(fit, null, 2))
  for (const f of fit)
    if (f.scale < 1 || !f.fits)
      console.warn(`warning: scene ${f.scene} scale ${f.scale}, fits ${f.fits}`)
}

/** Screenshots each pattern on the ground colour, at the video's strength, for the deck's slide backgrounds. */
async function patternImages() {
  const dir = join(build, 'bg')
  mkdirSync(dir, { recursive: true })
  const { chromium } = req('playwright')
  const browser = await chromium.launch(launchOptions())
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 })
  const files = []
  for (let n = 0; n < PATTERNS; n++) {
    await page.setContent(
      `<style>html,body{margin:0;background:${spec.brand.colors.ground}}${bgCss}</style>` +
        `<div class="pt-bg" data-scene-bg="${n}" style="opacity:${STRENGTH}"></div>`
    )
    const png = join(dir, `scene-bg-${n}.png`)
    await page.screenshot({ path: png })
    files.push(png)
  }
  await browser.close()
  return files
}

/** Lowest contrast of a text colour against any pixel of the pattern images. */
async function worstContrast(/** @type {string[]} */ files, /** @type {string} */ text) {
  const sharp = req('sharp')
  const seen = new Set()
  for (const f of files) {
    const { data } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    for (let i = 0; i < data.length; i += 3)
      seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
  }
  let worst = Infinity
  for (const rgb of seen)
    worst = Math.min(worst, contrast(text, '#' + rgb.toString(16).padStart(6, '0')))
  return worst
}

switch (cmd) {
  case 'stills': {
    const { tl } = timeline()
    const dir = join(build, 'stills')
    mkdirSync(dir, { recursive: true })
    const { files, fit } = await renderStills(await scenesPage(), tl, size, dir, stillTimes(tl))
    for (const f of files) console.log(f)
    reportFit(fit)
    break
  }
  case 'video': {
    const { tl, audio } = timeline()
    reportFit(
      await renderVideo(await scenesPage(), tl, size, out ?? join(build, 'video.mp4'), audio)
    )
    break
  }
  case 'deck': {
    const pptx = out ?? file('deck.pptx')
    // Built beside the output and only copied over it at the end, so a failed
    // contrast check or patch leaves the previous deck as it was.
    mkdirSync(build, { recursive: true })
    const draft = join(build, 'deck.engine.pptx')
    await writeDeck(loaded, draft)
    const images = await patternImages()
    for (const key of ['accent', 'muted']) {
      const ratio = await worstContrast(images, spec.brand.colors[key])
      console.log(
        `${key} on the darkest pattern pixel: ${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`
      )
      if (ratio < 4.5)
        throw new Error(
          `${key} text falls below 4.5:1 over the pattern; lower SCENE_BG_STRENGTH (${STRENGTH})`
        )
    }
    // The engine writes a flat ground on every slide; swap it for the beat's pattern picture.
    const zip = await req('jszip').loadAsync(readFileSync(draft))
    images.forEach((png, n) => zip.file(`ppt/media/scene-bg-${n}.png`, readFileSync(png)))
    for (let i = 0; i < spec.lines.length; i++) {
      const slide = `ppt/slides/slide${i + 1}.xml`
      const rels = `ppt/slides/_rels/slide${i + 1}.xml.rels`
      const xml = await zip.file(slide)?.async('string')
      const relXml = await zip.file(rels)?.async('string')
      if (!xml || !relXml || !/<p:bg>.*?<\/p:bg>/.test(xml))
        throw new Error(`${slide}: no slide background to replace`)
      zip.file(
        slide,
        xml.replace(
          /<p:bg>.*?<\/p:bg>/,
          '<p:bg><p:bgPr><a:blipFill dpi="0" rotWithShape="1"><a:blip r:embed="rIdSceneBg"/><a:srcRect/>' +
            '<a:stretch><a:fillRect/></a:stretch></a:blipFill><a:effectLst/></p:bgPr></p:bg>'
        )
      )
      zip.file(
        rels,
        relXml.replace(
          '</Relationships>',
          '<Relationship Id="rIdSceneBg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" ' +
            `Target="../media/scene-bg-${i % PATTERNS}.png"/></Relationships>`
        )
      )
    }
    writeFileSync(pptx, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }))
    console.log(`wrote ${pptx}: ${spec.lines.length} slides with scene backgrounds`)
    break
  }
  default:
    throw new Error('usage: node render.mjs stills|video|deck [--out file]')
}

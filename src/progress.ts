import { launch, type Session, type RecordRun, type Mode, rankPoints } from './engine.ts'
import { spec } from './incidents.ts'
export type Preferences = { sound: boolean; light: boolean; motion: boolean; size: number; name: string }
export type Profile = {
  labs: Record<number, Session>
  runs: RecordRun[]
  recent: number
  prefs: Preferences
  courses: string[]
}
export const key = 'nightshift-labs-v1'
export const empty = (): Profile => ({
  labs: {},
  runs: [],
  recent: 1,
  prefs: { sound: false, light: false, motion: true, size: 14, name: 'Karthik' },
  courses: [],
})
export function restore(raw: string | null): Profile {
  try {
    const p = JSON.parse(raw || 'null')
    if (
      p &&
      Array.isArray(p.runs) &&
      p.labs &&
      p.prefs &&
      Array.isArray(p.courses) &&
      p.recent >= 1 &&
      p.recent <= 15 &&
      Object.values(p.labs).every(
        (lab: any) =>
          lab &&
          Array.isArray(lab.history) &&
          Array.isArray(lab.seen) &&
          lab.id === spec(lab.id).id &&
          lab.stage >= 0,
      )
    )
      return p
  } catch {}
  return empty()
}
export function loadProfile() {
  try {
    return restore(localStorage.getItem(key))
  } catch {
    return empty()
  }
}
export function begin(p: Profile, id: number, mode: Mode, reset = false): Profile {
  const old = p.labs[id]
  const lab = old && !reset && old.mode === mode ? old : launch(id, mode)
  return { ...p, recent: id, labs: { ...p.labs, [id]: lab } }
}
export function storeSession(p: Profile, lab: Session, date = Date.now()): Profile {
  const finish = lab.verified && !p.labs[lab.id]?.verified
  return {
    ...p,
    labs: { ...p.labs, [lab.id]: lab },
    runs: finish ? [{ ...lab, score: rankPoints(lab), date }, ...p.runs].slice(0, 100) : p.runs,
  }
}
export const ranks = [
  'Intern',
  'Junior Engineer',
  'System Administrator',
  'DevOps Engineer',
  'Cloud Engineer',
  'Senior DevOps Engineer',
  'Site Reliability Engineer',
  'Principal Engineer',
]
export const thresholds = [0, 250, 600, 1200, 2200, 3500, 4900, 6300]
export function stats(p: Profile) {
  const best = Object.values(
    p.runs.reduce(
      (map, r) => {
        if (!map[r.id] || map[r.id].score < r.score) map[r.id] = r
        return map
      },
      {} as Record<number, RecordRun>,
    ),
  )
  const xp = best.reduce((v, s) => v + s.score, 0)
  const rank = thresholds.filter((v) => xp >= v).length - 1
  const days = new Set(p.runs.map((r) => new Date(r.date).toDateString()))
  let streak = 0
  const dt = new Date()
  if (!days.has(dt.toDateString())) dt.setDate(dt.getDate() - 1)
  while (days.has(dt.toDateString())) {
    streak++
    dt.setDate(dt.getDate() - 1)
  }
  const badges: [string, boolean][] = [
    ['Back online', !!best.length],
    ['First deployment', best.some((r) => [6, 11, 12].includes(r.id))],
    ['Container commander', best.some((r) => [3, 9, 15].includes(r.id))],
    ['Linux specialist', [2, 5, 8].every((id) => best.some((r) => r.id === id))],
    ['Midnight engineer', p.runs.some((r) => r.mode === 'Timed')],
    ['Zero hint recovery', p.runs.some((r) => !r.hints)],
    ['Production hero', best.length === 15],
  ]
  return { best, xp, rank, streak, days, badges }
}
export function exportReport(r: RecordRun) {
  const c = spec(r.id)
  const text = [
    'NIGHTSHIFT   /   SIMULATED TRAINING EXERCISE',
    c.code + '   ' + c.title,
    new Date(r.date).toLocaleString(),
    r.mode + '   ·   ' + r.seconds + 's   ·   ' + r.score + ' XP   ·   ' + r.hints + ' hints',
    '',
    'IMPACT',
    c.brief,
    '',
    'ROOT CAUSE',
    c.diagnosis,
    '',
    'REPAIR',
    c.fix,
    '',
    'INCIDENT REPLAY',
    ...r.history.map((e) => '+' + e.at + 's    ' + e.cmd + '\n' + e.output),
    '',
    'PREVENTION',
    c.prevention,
  ].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  a.download = 'nightshift-' + c.code + '.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
let audio: AudioContext | undefined
export function chime(success = false) {
  try {
    audio = audio || new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
    const ctx = audio
    for (const [i, freq] of (success ? [493, 622, 740] : [660, 500]).entries()) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        start = ctx.currentTime + i * 0.115
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.035, start + 0.014)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.3)
    }
  } catch {}
}

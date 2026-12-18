import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  Scan,
  AudioLines,
  Check,
  Clock3,
  Compass,
  Cpu,
  Gauge,
  HeartPulse,
  Menu,
  Server,
  Terminal,
  TriangleAlert,
  Volume2,
  VolumeX,
  X,
  Command,
  Settings2,
} from 'lucide-react'
import { Rack } from './rack.tsx'
import { type Profile, chime } from './progress.ts'
import { spec } from './incidents.ts'
import { active, type Session } from './engine.ts'

export type Page = 'home' | 'simulator' | 'challenges' | 'learning' | 'leaderboard' | 'profile'
export type Go = (page: Page) => void
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={'modal glass ' + (wide ? 'wide' : '')}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modalBody">
        <div className="sectionHead">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" title="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Header({
  page,
  go,
  p,
  update,
  settings,
  palette,
}: {
  page: Page
  go: Go
  p: Profile
  update: (p: Profile) => void
  settings: () => void
  palette: () => void
}) {
  const [menu, setMenu] = useState(false)
  const tabs: [Page, string][] = [
    ['simulator', 'Simulator'],
    ['challenges', 'Challenges'],
    ['learning', 'Learning'],
    ['leaderboard', 'Leaderboard'],
  ]
  function nav(dest: Page) {
    setMenu(false)
    go(dest)
  }
  return (
    <header className="mainHeader wrap">
      <button className="brand" onClick={() => nav('home')} aria-label="Nightshift home">
        <svg viewBox="0 0 48 36" fill="currentColor" aria-hidden="true">
          <path d="m0 33 11-30h7L7 33zm11 0L22 3h6l6.4 17L40.6 3H48L37 33h-6.5L24.3 16 18 33Z" />
        </svg>
        NIGHTSHIFT
      </button>
      <nav className="glass tabs" aria-label="Main">
        {tabs.map(([to, label]) => (
          <button className={page === to ? 'selected' : ''} key={to} onClick={() => nav(to)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="actions">
        {page !== 'home' && (
          <button
            className="icon glass quick"
            title="Command palette (Ctrl + K)"
            aria-label="Command palette"
            onClick={palette}
          >
            <Command size={18} />
          </button>
        )}
        <button
          className="icon glass sound"
          aria-pressed={p.prefs.sound}
          aria-label={p.prefs.sound ? 'Mute sound' : 'Enable sound'}
          title={p.prefs.sound ? 'Mute sound' : 'Enable sound'}
          onClick={() => {
            if (!p.prefs.sound) chime()
            update({ ...p, prefs: { ...p.prefs, sound: !p.prefs.sound } })
          }}
        >
          {p.prefs.sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button
          onClick={() => nav('profile')}
          className="avatar glass"
          title="Profile & progress"
          aria-label="Profile and progress"
        >
          {p.prefs.name
            .trim()
            .split(/\s+/)
            .map((w) => w[0])
            .slice(0, 2)
            .join('')
            .toUpperCase() || 'K'}
          <span />
        </button>
        <button className="icon glass hamburger" onClick={() => setMenu(true)} aria-label="Navigation">
          <Menu />
        </button>
      </div>
      {menu && (
        <Modal title="Navigation" close={() => setMenu(false)}>
          <div className="menuList">
            {[...tabs, ['profile', 'My profile'] as [Page, string]].map(([to, label]) => (
              <button key={to} onClick={() => nav(to)}>
                {label}
              </button>
            ))}
            <button
              onClick={() => {
                setMenu(false)
                palette()
              }}
            >
              <Command />
              Command palette
            </button>
            <button
              onClick={() => {
                setMenu(false)
                settings()
              }}
            >
              <Settings2 />
              Settings
            </button>
          </div>
        </Modal>
      )}
    </header>
  )
}
export const series = (seed: number, t: number) => {
  const v = Math.sin((t * 17 + seed * 31) * 0.713) * 1657.356
  return v - Math.floor(v)
}
export function Spark({ data, color, large = false }: { data: number[]; color: string; large?: boolean }) {
  const id = useId(),
    w = large ? 212 : 106,
    h = large ? 42 : 38
  const min = Math.min(...data),
    diff = Math.max(...data) - min || 1
  const path = data
    .map(
      (v, i) =>
        (i === 0 ? 'M' : 'L') +
        ((w * i) / (data.length - 1)).toFixed(1) +
        ' ' +
        (h - 4 - ((v - min) / diff) * (h - 9)).toFixed(1),
    )
    .join(' ')
  return (
    <svg viewBox={'0 0 ' + w + ' ' + h} preserveAspectRatio="none" className="spark" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".26" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + ' L' + w + ' ' + h + ' L0 ' + h + 'Z'} fill={'url(#' + id + ')'} />
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={large ? 1.6 : 1.65}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
const telemetry = [
  ['Active servers', Server, '#56e4b1'],
  ['CPU usage', Cpu, '#ffb34c'],
  ['Response time', Activity, '#79b8ff'],
  ['Failed requests', TriangleAlert, '#ff4c55'],
  ['Availability', HeartPulse, '#ff535a'],
] as const
function feed(k: number, t: number) {
  const rand = series(k + 2, t),
    n = Math.sin((t + k * 9) / 4)
  return [
    Math.min(16, 14 + Math.round(n * 0.4 + rand - 0.5)),
    Math.round(83 + rand * 12 + n * 4),
    Math.round(1150 + rand * 530 + n * 170),
    Math.round(1800 + rand * 750 + n * 280),
    +(83 + rand * 6 + n * 2).toFixed(1),
  ][k]
}
export function Telemetry({ sleep }: { sleep: boolean }) {
  const [tick, set] = useState(0)
  useEffect(() => {
    if (sleep) return
    const h = setInterval(() => {
      if (!document.hidden) set((v) => v + 1)
    }, 2200)
    return () => clearInterval(h)
  }, [sleep])
  return (
    <aside className="telemetry glass" aria-label="Simulated incident telemetry">
      {telemetry.map(([name, Icon, color], i) => {
        const data = Array.from(
          { length: 42 },
          (_, k) => feed(i, k + tick) + (i === 0 ? series(2, k + tick) * 0.8 : 0),
        )
        const n = feed(i, tick + 41)
        return (
          <div className="stat" key={name}>
            <div className="statLabel">
              <Icon size={17} strokeWidth={1.8} />
              {name}
            </div>
            <div className="statLine">
              <strong className={i === 3 || i === 4 ? 'danger' : ''}>
                {i === 0 ? (
                  <>
                    {n}
                    <small> / 18</small>
                  </>
                ) : i === 2 ? (
                  <>
                    {n.toLocaleString('en-US')}
                    <small> ms</small>
                  </>
                ) : i === 1 || i === 4 ? (
                  <>{i === 4 ? n.toFixed(1) : n}%</>
                ) : (
                  n.toLocaleString('en-US')
                )}
              </strong>
              <Spark color={color} data={data} />
            </div>
          </div>
        )
      })}
    </aside>
  )
}
export function Home({ p, start, go }: { p: Profile; start: (id: number) => void; go: Go }) {
  const [inspect, showRack] = useState(false)
  const current = p.labs[p.recent]
  const pending = current && !current.verified
  const recovered = current && current.verified
  const next = Array.from({ length: 15 }, (_, i) => i + 1).find((id) => !p.labs[id]?.verified) || 1
  const id = pending ? current.id : next
  const c = spec(id)
  return (
    <main className="landing wrap">
      <article className="hero">
        <div className="eyebrow">
          <span className="alert">
            <i />
            Critical incident
          </span>
          <span className="divider" />
          <span>
            <Clock3 size={16} />
            02:17 AM
          </span>
        </div>
        <h1>
          PRODUCTION
          <br />
          IS <em>DOWN.</em>
        </h1>
        <p>
          {pending ? (
            <>
              {c.code} · {c.service}
              <br />
              Your session is saved. Pick up where you left off.
            </>
          ) : recovered ? (
            <>
              Next up · {c.title}
              <br />
              Your team needs you back on call.
            </>
          ) : (
            <>
              Thousands of users are offline. Your infrastructure
              <br className="introBreak" /> is failing. Can you bring it back?
            </>
          )}
        </p>
        <div className="heroButtons">
          <button className="btn primary heroCTA" onClick={() => start(id)}>
            <Terminal size={21} strokeWidth={2.2} />
            {pending ? 'Resume Incident' : 'Accept Incident'}
          </button>
          <button className="btn glass explore" onClick={() => go('challenges')}>
            <Compass size={20} />
            Explore Simulator
          </button>
        </div>
      </article>
      <button className="inspectRack" aria-label="Inspect the 3D server stack" onClick={() => showRack(true)}>
        <span className="glass">
          <Scan size={16} />
          Inspect stack
        </span>
      </button>
      {inspect && (
        <Rack id={id} motion={p.prefs.motion} close={() => showRack(false)} start={() => start(id)} />
      )}
      <Telemetry sleep={!p.prefs.motion} />
    </main>
  )
}
export function MetricPanel({ session: s }: { session: Session }) {
  const c = spec(s.id)
  const metrics = ['CPU usage', 'Memory', 'Disk usage', 'Traffic', 'HTTP errors', 'Latency']
  const units = ['%', '%', '%', ' Mb/s', '%', ' ms']
  const [picked, select] = useState(5)
  const was = s.history.filter((e) => e.type === 'change').at(-1)?.at ?? s.seconds
  const samples = metrics.map((_, i) =>
    Array.from({ length: 50 }, (_v, j) => {
      const t = s.seconds + j - 49,
        good = active(s) && t >= was
      const noise = series(i, t) - 0.5
      const before = [
        c.id === 8 ? 98 : 81,
        c.id === 13 ? 93 : 67,
        c.id === 2 ? 100 : 46,
        16,
        99,
        c.id === 8 ? 5230 : 1450,
      ][i]
      const after = [33, 48, 46, 120, 0, 122][i]
      if (i === 2) return c.id === 2 && s.stage > 0 ? 46 : before
      if (i === 4) return good ? 0 : 100
      return Math.max(
        0,
        Math.min(i <= 2 ? 100 : Infinity, Math.round((good ? after : before) * (1 + noise * 0.22))),
      )
    }),
  )
  return (
    <div className="panel metrics">
      <div className="panelTitle">
        <Gauge />
        Monitoring
        <span className="live">
          <AudioLines size={15} />
          Live
        </span>
      </div>
      <div className="metricRows">
        {metrics.map((m, i) => {
          const data = samples[i],
            v = data.at(-1)!
          return (
            <button className={'metric ' + (i === picked ? 'on' : '')} key={m} onClick={() => select(i)}>
              <span>{m}</span>
              <b
                className={
                  (i === 4 && v > 0) || (i === 5 && v >= 1000) || ([0, 1, 2].includes(i) && v >= 90)
                    ? 'danger'
                    : ''
                }
              >
                {v.toLocaleString('en-US')}
                {units[i]}
              </b>
            </button>
          )
        })}
      </div>
      <div className="trend">
        <div>
          <span>{metrics[picked]}</span>
          <span>Last 50s</span>
        </div>
        <Spark data={samples[picked]} color={active(s) ? '#3ecf9e' : '#fe515d'} large />
      </div>
    </div>
  )
}
export function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={'status ' + (ok ? 'ok' : '')}>
      <span />
      {label}
      {ok && <Check size={14} />}
    </span>
  )
}

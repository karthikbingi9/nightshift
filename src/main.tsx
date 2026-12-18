import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { Home, Header, type Page, type Go } from './ui.tsx'
import { Lab } from './lab.tsx'
import { Challenges, Learning, Scores, Settings, Palette, type Start } from './pages.tsx'
import { loadProfile, key, chime, begin, storeSession, type Profile } from './progress.ts'
import { timeLimit, type Session } from './engine.ts'
import './style.css'
import './panels.css'

const getPage = (): Page => {
  const route = location.hash.replace(/^#\/?/, '').split('/')[0]
  return ['simulator', 'challenges', 'profile', 'learning', 'leaderboard'].includes(route)
    ? (route as Page)
    : 'home'
}
function initialize() {
  const initial = loadProfile()
  if (getPage() === 'simulator' && !initial.labs[initial.recent])
    return begin(initial, initial.recent, 'Practice')
  return initial
}
function App() {
  const [page, setPage] = useState<Page>(getPage),
    [p, save] = useState<Profile>(initialize)
  const [overlay, open] = useState<'settings' | 'palette' | null>(null)
  const [error, fail] = useState(false),
    [revision, remount] = useState(0)
  const s = p.labs[p.recent]
  const blocked = !s || s.verified || !!(timeLimit(s) && s.seconds >= timeLimit(s))
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(p))
      if (error) fail(false)
    } catch {
      fail(true)
    }
  }, [p])
  useEffect(() => {
    function change() {
      const dest = getPage()
      setPage(dest)
      open(null)
      window.scrollTo(0, 0)
      if (dest === 'simulator')
        save((prev) => (prev.labs[prev.recent] ? prev : begin(prev, prev.recent, 'Practice')))
    }
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!document.querySelector('dialog[open]') || overlay === 'palette')
          open(overlay === 'palette' ? null : 'palette')
      }
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', shortcut)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', shortcut)
    }
  }, [overlay])
  useEffect(() => {
    if (page !== 'simulator' || blocked) return
    const timer = setInterval(() => {
      if (!document.hidden)
        save((prev) => {
          const current = prev.labs[prev.recent]
          if (!current || current.verified || (timeLimit(current) && current.seconds >= timeLimit(current)))
            return prev
          return storeSession(prev, { ...current, seconds: current.seconds + 1 })
        })
    }, 1000)
    return () => clearInterval(timer)
  }, [page, p.recent, blocked, revision])
  useEffect(() => {
    if (!p.prefs.motion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const item = (e.target as HTMLElement)?.closest?.('.glass,.btn,.home')
        if (item instanceof HTMLElement) {
          const r = item.getBoundingClientRect()
          item.style.setProperty('--mx', e.clientX - r.left + 'px')
          item.style.setProperty('--my', e.clientY - r.top + 'px')
        }
      })
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      cancelAnimationFrame(frame)
    }
  }, [p.prefs.motion])
  const update = (val: Profile) => save((prev) => ({ ...prev, prefs: val.prefs, courses: val.courses }))
  const go: Go = (dest) => {
    if (dest === 'simulator' && !p.labs[p.recent])
      save((prev) => (prev.labs[prev.recent] ? prev : begin(prev, prev.recent, 'Practice')))
    setPage(dest)
    location.hash = dest === 'home' ? '/' : '/' + dest
    open(null)
    window.scrollTo(0, 0)
  }
  const start: Start = (id, mode, reset = false) => {
    save((prev) => begin(prev, id, mode || prev.labs[id]?.mode || 'Practice', reset))
    if (p.prefs.sound) chime()
    remount((v) => v + 1)
    go('simulator')
  }
  const settings = () => open('settings')
  const props = { p, go, start, update, settings }
  const apply = (lab: Session) => {
    if (lab.verified && !s.verified && p.prefs.sound) chime(true)
    save((prev) => storeSession(prev, lab))
  }
  return (
    <div className={'app ' + page + (p.prefs.light ? ' light' : '') + (!p.prefs.motion ? ' still' : '')}>
      {page === 'home' && (
        <div aria-hidden="true" className="scenery">
          <img fetchPriority="high" className="sky" alt="" src="/nightshift.webp" />
          <div className="ambience" />
        </div>
      )}
      <Header page={page} {...props} palette={() => open('palette')} />
      {error && (
        <div className="wrap danger" role="alert">
          Browser storage unavailable. Progress will only last until refresh.
        </div>
      )}
      {page === 'home' && <Home p={p} start={(id) => start(id, undefined, !!p.labs[id]?.verified)} go={go} />}
      {page === 'challenges' && <Challenges {...props} />}
      {page === 'learning' && <Learning {...props} />}
      {(page === 'profile' || page === 'leaderboard') && (
        <Scores key={page} {...props} board={page === 'leaderboard'} />
      )}
      {page === 'simulator' && s && (
        <Lab
          key={s.id + '-' + revision}
          profile={p}
          s={s}
          set={apply}
          go={go}
          settings={settings}
          restart={() => start(s.id, s.mode, true)}
          next={() => start((s.id % 15) + 1)}
        />
      )}
      {overlay === 'settings' && <Settings p={p} update={update} close={() => open(null)} />}
      {overlay === 'palette' && (
        <Palette go={go} start={start} settings={settings} close={() => open(null)} />
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

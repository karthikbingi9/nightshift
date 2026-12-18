import { useState } from 'react'
import {
  Award,
  BookOpen,
  Boxes,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Code2,
  Cpu,
  Database,
  Gauge,
  GitBranch,
  GraduationCap,
  History,
  Layers,
  Network,
  Play,
  RadioTower,
  Search,
  Settings2,
  SquareTerminal,
  Target,
  Timer,
  Trophy,
  X,
} from 'lucide-react'
import { incidents, spec, todayIncident, type Spec } from './incidents.ts'
import { stamp, type Mode, type RecordRun } from './engine.ts'
import { stats, ranks, thresholds, type Preferences, type Profile } from './progress.ts'
import { EntryBlock, RunSummary } from './lab.tsx'
import { Modal, type Go } from './ui.tsx'

export type Start = (id: number, mode?: Mode, reset?: boolean) => void
export type Props = { p: Profile; start: Start; go: Go; update: (p: Profile) => void; settings: () => void }
function Title({ label, title, children }: { label: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="titleRow">
      <div>
        <span className="kicker">{label}</span>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  )
}
function Lookup({
  value,
  set,
  placeholder,
}: {
  value: string
  set: (v: string) => void
  placeholder: string
}) {
  return (
    <label className="lookup">
      <Search size={17} />
      <input
        type="text"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      {value && (
        <button aria-label="Clear search" onClick={() => set('')}>
          <X size={16} />
        </button>
      )}
    </label>
  )
}
function SkillIcon({ skill }: { skill: string }) {
  const Icon =
    (
      {
        Nginx: Layers,
        Networking: Network,
        MySQL: Database,
        AWS: RadioTower,
        Monitoring: Gauge,
        Docker: Boxes,
        Jenkins: GitBranch,
        Kubernetes: Cpu,
        Linux: SquareTerminal,
        Terraform: Code2,
        Git: GitBranch,
        'CI/CD': GitBranch,
      } as Record<string, typeof Layers>
    )[skill] || BookOpen
  return (
    <span className="skillIcon">
      <Icon size={21} />
    </span>
  )
}
const modeOptions: Mode[] = ['Practice', 'Timed', 'Interview']
export function Challenges({ p, start }: Props) {
  const [level, filter] = useState('All'),
    [search, find] = useState(''),
    [mode, change] = useState<Mode>('Practice'),
    [selected, view] = useState<Spec>()
  const daily = spec(todayIncident())
  const filtered = incidents.filter(
    (c) =>
      (level === 'All' || c.level === level) &&
      [c.code, c.title, c.service, c.skill].join(' ').toLowerCase().includes(search.toLowerCase().trim()),
  )
  const lab = selected && p.labs[selected.id]
  return (
    <main className="wrap content">
      <Title label="Incident library" title="Challenges">
        <div className="pill">
          <CheckCircle2 size={17} />
          {stats(p).best.length} of 15 resolved
        </div>
      </Title>
      <div className="daily panel">
        <div>
          <span className="kicker">
            <CalendarDays size={15} />
            Daily challenge
          </span>
          <h2>{daily.title}</h2>
          <p>
            {daily.level} · {daily.skill} · {daily.code}
          </p>
        </div>
        <button className="btn primary" onClick={() => view(daily)}>
          <Play size={16} />
          Open challenge
        </button>
      </div>
      <div className="filterRow">
        <div className="segments">
          {['All', 'Beginner', 'Intermediate', 'Advanced'].map((l) => (
            <button key={l} onClick={() => filter(l)} className={l === level ? 'chosen' : ''}>
              {l}
            </button>
          ))}
        </div>
        <Lookup value={search} set={find} placeholder="Search incidents" />
      </div>
      <div className="challengeList">
        {filtered.map((c) => {
          const lab = p.labs[c.id],
            done = p.runs.some((r) => r.id === c.id)
          return (
            <button key={c.id} className="challenge" onClick={() => view(c)}>
              <SkillIcon skill={c.skill} />
              <span className="name">
                <span>{c.title}</span>
                <small>
                  {c.code} · {c.skill}
                </small>
              </span>
              <span className={'level ' + c.level}>{c.level}</span>
              <span className={'progressText ' + (done ? 'good' : '')}>
                {lab && !lab.verified ? (
                  <>
                    <Clock3 />
                    Resume
                  </>
                ) : done ? (
                  <>
                    <CheckCircle2 />
                    Resolved
                  </>
                ) : (
                  <>
                    <Play />
                    Start lab
                  </>
                )}
              </span>
            </button>
          )
        })}
        {!filtered.length && (
          <div className="empty">
            <Search />
            <h3>No matching incidents</h3>
            <button
              className="btn"
              onClick={() => {
                filter('All')
                find('')
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
      {selected && (
        <Modal title={selected.title} close={() => view(undefined)}>
          <div className="dialogMeta">
            <code>{selected.code}</code> · {selected.level} · {selected.skill}
          </div>
          <p className="subtext">{selected.brief}</p>
          <div className="modeOptions">
            {modeOptions.map((m, i) => (
              <button key={m} className={m === mode ? 'chosen' : ''} onClick={() => change(m)}>
                {i === 0 ? <GraduationCap /> : i === 1 ? <Timer /> : <Target />}
                <span>
                  <b>{m}</b>
                  <small>
                    {
                      [
                        'No deadline. Get help from AIZEN.',
                        'Resolve and verify within 10 minutes.',
                        'Work without hints or command suggestions.',
                      ][i]
                    }
                  </small>
                </span>
                {mode === m && <Check />}
              </button>
            ))}
          </div>
          {lab && !lab.verified && (
            <div className="resumeInfo">
              <p>
                {lab.mode} session saved at {stamp(lab.seconds)}. Starting a new run replaces this session.
              </p>
              <button className="btn" onClick={() => start(selected.id, lab.mode)}>
                Resume {lab.mode.toLowerCase()}
              </button>
            </div>
          )}
          <button className="btn primary full" onClick={() => start(selected.id, mode, true)}>
            <SquareTerminal size={18} />
            {lab ? 'Start new run' : 'Start incident'}
          </button>
        </Modal>
      )}
    </main>
  )
}
const lessons: [string, string, string, string, string[], number, number][] = [
  [
    'Linux',
    'Find the biggest log',
    'A full filesystem can stop a process from writing. df shows usage per filesystem. du shows which directory is using space.',
    'df -h',
    ['List service failures', 'Check filesystem capacity', 'Print memory usage'],
    1,
    2,
  ],
  [
    'Networking',
    'Read a listening socket',
    'A service can run successfully on a port the load balancer never reaches. In ss output, compare the local address and port to the expected target.',
    'ss -tulpn',
    ['Identify listening TCP and UDP sockets', 'Send a test request', 'Restart the proxy'],
    0,
    4,
  ],
  [
    'AWS',
    'Trace a private route',
    'A security group can allow a named load balancer to reach one application port. Compare the source group with the active balancer.',
    'aws ec2 describe-security-groups',
    ['Deploy a new EC2 instance', 'Rotate a key', 'Review traffic rules'],
    2,
    10,
  ],
  [
    'Docker',
    'Find exited containers',
    'A running Docker daemon can hold stopped containers. The default list omits them. Inspect their exit code and logs before taking action.',
    'docker ps -a',
    ['Start all containers', 'Show running and stopped containers', 'Display mapped ports only'],
    1,
    3,
  ],
  [
    'Kubernetes',
    'Read the last crash',
    'A restarting pod can lose the visible output from a failed run. The previous flag shows the last terminated container’s log.',
    'kubectl logs reviews-7dc --previous',
    ['Read the previous container log', 'Undo a deployment', 'List pods'],
    0,
    11,
  ],
  [
    'Jenkins',
    'Check out the right source',
    'A build must fetch an existing branch. Compare the remote-tracking branches with the checkout step in the pipeline.',
    'git branch -r',
    ['Fetch new commits', 'Check out main', 'List remote-tracking branches'],
    2,
    6,
  ],
  [
    'Git',
    'Understand a pipeline branch',
    'Changing a repository’s default branch does not rewrite pipeline files. Read the job definition to see whether it pins a branch.',
    'cat Jenkinsfile',
    ['Show branch protection', 'Read the pipeline definition', 'Run the job'],
    1,
    6,
  ],
  [
    'Nginx',
    'Look behind a 502',
    'A reverse proxy forwards requests to a backend. A 502 can appear when the backend address is wrong. Inspect the latest proxy errors before editing any file.',
    'tail -n 50 /var/log/nginx/error.log',
    ['Read the last 50 lines of the error log', 'Test Nginx syntax', 'Reload Nginx'],
    0,
    1,
  ],
  [
    'Terraform',
    'Review a proposed change',
    'Terraform compares the desired configuration with current resources. Inspect the proposed changes before applying them.',
    'terraform plan',
    ['Delete retired resources', 'Apply all changes', 'Preview infrastructure changes'],
    2,
    14,
  ],
  [
    'MySQL',
    'Test a database endpoint',
    'A connection target can be stale even when the database is healthy. Probe the intended host directly before changing the application.',
    'mysqladmin -h db-02 ping',
    ['Count orders', 'Check whether MySQL responds on db-02', 'Restart a replica'],
    1,
    7,
  ],
  [
    'Monitoring',
    'Connect a spike to a process',
    'CPU pressure can increase latency. Compare the process list with the time of a new workload. Identify the expensive process before intervening.',
    'top',
    ['Inspect live resource usage by process', 'Show a disk summary', 'Display the latest release'],
    0,
    8,
  ],
  [
    'CI/CD',
    'Inspect a failed release',
    'A rolling update gradually changes the instances serving traffic. Review revision history to locate the last stable release before undoing the failed one.',
    'kubectl rollout history deployment/accounts',
    ['Restart every pod', 'List previous deployment revisions', 'Trigger a new rollout'],
    1,
    12,
  ],
]
export function Learning({ p, start, update }: Props) {
  const [topic, pick] = useState<number>(),
    [answer, mark] = useState<number>(),
    [search, find] = useState('')
  const item = topic !== undefined ? lessons[topic] : null
  return (
    <main className="wrap content">
      <Title label="Hands-on guides" title="Learning center">
        <div className="pill">
          <GraduationCap size={18} />
          {p.courses.length} of {lessons.length} practiced
        </div>
      </Title>
      <div className="filterRow">
        <p>Learn a command, check your understanding, then use it in a lab.</p>
        <Lookup value={search} set={find} placeholder="Search guides" />
      </div>
      <div className="lessonGrid">
        {lessons.map(
          ([skill, title], i) =>
            [skill, title].join(' ').toLowerCase().includes(search.toLowerCase()) && (
              <button
                className="lesson panel"
                key={skill}
                onClick={() => {
                  pick(i)
                  mark(undefined)
                }}
              >
                <div>
                  <SkillIcon skill={skill} />
                  {p.courses.includes(skill) && <CheckCircle2 className="good" size={18} />}
                </div>
                <span>{skill}</span>
                <b>{title}</b>
              </button>
            ),
        )}
      </div>
      {!lessons.some(([s, t]) => [s, t].join(' ').toLowerCase().includes(search.toLowerCase())) && (
        <p className="empty">No matching guides.</p>
      )}
      {item && (
        <Modal title={item[1]} close={() => pick(undefined)}>
          <div className="dialogMeta">{item[0]}</div>
          <p className="subtext">{item[2]}</p>
          <div className="example">
            <span>$</span>
            <code>{item[3]}</code>
          </div>
          <h3>What does this command do?</h3>
          <div className="modeOptions">
            {item[4].map((s, i) => (
              <button
                key={i}
                className={answer === i ? 'chosen' : ''}
                onClick={() => {
                  mark(i)
                  if (i === item[5] && !p.courses.includes(item[0]))
                    update({ ...p, courses: [...p.courses, item[0]] })
                }}
              >
                {s}
              </button>
            ))}
          </div>
          {answer !== undefined && (
            <p role="status" className={'subtext ' + (answer === item[5] ? 'good' : 'danger')}>
              {answer === item[5]
                ? 'Correct. Try it in the incident below.'
                : 'Try again. Review the command and its flags.'}
            </p>
          )}
          <button
            className="btn primary"
            onClick={() => start(item[6], undefined, !!p.labs[item[6]]?.verified)}
          >
            <Play size={16} />
            Open {spec(item[6]).code}
          </button>
        </Modal>
      )}
    </main>
  )
}

export function Scores({ p, start, go, settings, board = false }: Props & { board?: boolean }) {
  const { best, xp, rank, days, streak, badges } = stats(p)
  const [view, show] = useState<RecordRun>(),
    [sort, order] = useState('XP'),
    [filter, change] = useState('All')
  const next = incidents.find((c) => !best.some((r) => r.id === c.id))?.id || todayIncident()
  const recent = p.labs[p.recent]
  const playing = recent && !recent.verified
  const runs = board
    ? [...p.runs]
        .filter((r) => filter === 'All' || r.mode === filter)
        .sort((a, b) => (sort === 'XP' ? b.score - a.score : a.seconds - b.seconds))
    : p.runs.slice(0, 4)
  const mastery = ['Linux', 'Networking', 'Docker', 'Delivery', 'Cloud', 'Databases']
  const values = [
    [2, 5, 8],
    [1, 4, 14],
    [3, 9, 15],
    [6, 12],
    [10, 11],
    [7, 13],
  ].map((ids) => best.filter((r) => ids.includes(r.id)).length / ids.length)
  const vertex = (i: number, v: number) =>
    [70 + 52 * v * Math.sin((i * Math.PI) / 3), 66 - 52 * v * Math.cos((i * Math.PI) / 3)].join(',')
  const dates = Array.from({ length: 28 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() + i - 27)
    return d.toDateString()
  })
  return (
    <main className="wrap content">
      {board ? (
        <>
          <Title title="Leaderboard" label="Personal records">
            <Trophy size={36} />
          </Title>
          <p>Ranked runs saved on this device. Each row is one verified recovery.</p>
        </>
      ) : (
        <>
          <Title label="Your dashboard" title={'Welcome, ' + p.prefs.name}>
            <button className="btn" onClick={settings}>
              <Settings2 size={17} />
              Settings
            </button>
          </Title>
          <div className="profileGrid">
            <section className="panel career">
              <span className="kicker">
                <Award size={17} />
                Current rank
              </span>
              <h2>{ranks[rank]}</h2>
              <p>
                {xp.toLocaleString()} XP
                {rank < 7 ? ' · ' + (thresholds[rank + 1] - xp) + ' to ' + ranks[rank + 1] : ''}
              </p>
              <div className="meter">
                <span
                  style={{
                    width:
                      rank >= 7
                        ? '100%'
                        : ((xp - thresholds[rank]) / (thresholds[rank + 1] - thresholds[rank])) * 100 + '%',
                  }}
                />
              </div>
              <div className="totals">
                <div>
                  <b>{best.length}/15</b>Resolved
                </div>
                <div>
                  <b>{streak}d</b>Streak
                </div>
                <div>
                  <b>
                    {p.runs.length
                      ? stamp(Math.round(p.runs.reduce((n, r) => n + r.seconds, 0) / p.runs.length))
                      : '—'}
                  </b>
                  Avg. time
                </div>
              </div>
              <div className="buttonRow">
                <button
                  className="btn primary"
                  onClick={() => start(playing ? p.recent : next, undefined, !playing)}
                >
                  <Play size={15} />
                  {playing ? 'Resume incident' : 'Start ' + spec(next).code}
                </button>
                <button className="btn" onClick={() => go('learning')}>
                  Learning path
                </button>
              </div>
            </section>
            <section className="panel profileCard">
              <h3>Skill mastery</h3>
              <div className="radar">
                <svg viewBox="0 0 140 132" role="img" aria-label="Skill mastery radar">
                  {[0.25, 0.5, 0.75, 1].map((v) => (
                    <polygon key={v} points={values.map((_, i) => vertex(i, v)).join(' ')} />
                  ))}
                  {values.map((_, i) => (
                    <line
                      key={i}
                      x1={70}
                      y1={66}
                      x2={vertex(i, 1).split(',')[0]}
                      y2={vertex(i, 1).split(',')[1]}
                    />
                  ))}
                  <polygon className="radarFill" points={values.map((v, i) => vertex(i, v)).join(' ')} />
                </svg>
                <div>
                  {mastery.map((m, i) => (
                    <p key={m}>
                      {m}
                      <b>{Math.round(values[i] * 100)}%</b>
                    </p>
                  ))}
                </div>
              </div>
              <h3>Activity · 4 weeks</h3>
              <div className="heat">
                {dates.map((d) => (
                  <span
                    key={d}
                    title={d + ' · ' + (days.has(d) ? 'Resolved' : 'No recovery')}
                    className={days.has(d) ? 'lit' : ''}
                  />
                ))}
              </div>
            </section>
          </div>
          <h2 className="subheading">Achievements</h2>
          <div className="badges">
            {badges.map(([name, won]) => (
              <span className={won ? 'won' : ''} key={name}>
                <Award size={20} />
                {name}
                <small>{won ? 'Earned' : 'Locked'}</small>
              </span>
            ))}
          </div>
          <div className="sectionHead">
            <h2>Recent incidents</h2>
            <button className="textBtn" onClick={() => go('leaderboard')}>
              View leaderboard
            </button>
          </div>
        </>
      )}
      {board && (
        <div className="filterRow">
          <div className="segments">
            {['All', ...modeOptions].map((m) => (
              <button key={m} className={m === filter ? 'chosen' : ''} onClick={() => change(m)}>
                {m}
              </button>
            ))}
          </div>
          <label className="sort">
            <select aria-label="Sort records" value={sort} onChange={(e) => order(e.target.value)}>
              <option value="XP">Highest XP</option>
              <option value="time">Fastest time</option>
            </select>
            <ChevronDown size={16} />
          </label>
        </div>
      )}
      <div className="challengeList">
        {!runs.length ? (
          <div className="empty">
            <Trophy size={36} />
            <h3>{p.runs.length ? 'No runs in this mode' : 'Your first recovery starts here'}</h3>
            <p>Verify a service to save your time, XP and incident replay.</p>
            <button className="btn" onClick={() => go('challenges')}>
              Browse challenges
            </button>
          </div>
        ) : (
          runs.map((r, i) => (
            <button key={r.date} className="challenge results" onClick={() => show(r)}>
              <code>#{i + 1}</code>
              <span className="name">
                {spec(r.id).title}
                <small>
                  {new Date(r.date).toLocaleDateString()} · {r.mode}
                </small>
              </span>
              <code>{stamp(r.seconds)}</code>
              <b className="good">{r.score} XP</b>
              <History size={17} />
            </button>
          ))
        )}
      </div>
      {view && (
        <Modal title={spec(view.id).title} close={() => show(undefined)}>
          <RunSummary run={view} />
          <details>
            <summary>Incident replay · {view.history.length} actions</summary>
            <div className="playback">
              {view.history.map((e, i) => (
                <div key={i}>
                  <time>+{stamp(e.at)}</time>
                  <EntryBlock e={e} />
                </div>
              ))}
            </div>
          </details>
        </Modal>
      )}
    </main>
  )
}
export function Settings({
  p,
  update,
  close,
}: {
  p: Profile
  update: (p: Profile) => void
  close: () => void
}) {
  const [v, set] = useState(p.prefs)
  const toggles: [keyof Pick<Preferences, 'light' | 'motion' | 'sound'>, string][] = [
    ['sound', 'Incident sounds'],
    ['motion', 'Motion effects'],
    ['light', 'Light workspace'],
  ]
  return (
    <Modal title="Settings" close={close}>
      <form
        className="settings"
        onSubmit={(e) => {
          e.preventDefault()
          update({ ...p, prefs: { ...v, name: v.name.trim() || 'Guest' } })
          close()
        }}
      >
        <label>
          Display name
          <input
            className="searchBox"
            maxLength={24}
            value={v.name}
            onChange={(e) => set({ ...v, name: e.target.value })}
          />
        </label>
        {toggles.map(([k, title]) => (
          <label key={k}>
            {title}
            <input
              type="checkbox"
              className="toggle"
              checked={v[k]}
              onChange={(e) => set({ ...v, [k]: e.target.checked })}
            />
          </label>
        ))}
        <label>
          Terminal font · {v.size}px
          <input
            type="range"
            min={12}
            max={22}
            value={v.size}
            onChange={(e) => set({ ...v, size: +e.target.value })}
          />
        </label>
        <p>Guest mode saves progress in this browser. Press Ctrl + K or ⌘ K to navigate.</p>
        <button className="btn primary" type="submit">
          Save settings
        </button>
      </form>
    </Modal>
  )
}
export function Palette({
  go,
  start,
  settings,
  close,
}: {
  go: Go
  start: Start
  settings: () => void
  close: () => void
}) {
  const [search, find] = useState('')
  const items: [string, () => void][] = [
    ['Simulator', () => go('simulator')],
    ['Challenges', () => go('challenges')],
    ['Learning center', () => go('learning')],
    ['Leaderboard', () => go('leaderboard')],
    ['My profile', () => go('profile')],
    ['Settings', settings],
    ['Home', () => go('home')],
    ...incidents.map((c) => [c.code + ' · ' + c.title, () => start(c.id)] as [string, () => void]),
  ]
  const filtered = items.filter(([label]) => label.toLowerCase().includes(search.toLowerCase()))
  return (
    <Modal title="Command palette" close={close}>
      <input
        autoFocus
        placeholder="Find an incident or page…"
        aria-label="Search pages and incidents"
        className="searchBox"
        value={search}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && filtered.length) {
            close()
            filtered[0][1]()
          }
        }}
        onChange={(e) => find(e.target.value)}
      />
      <div className="menuList">
        {filtered.map(([l, f]) => (
          <button
            key={l}
            onClick={() => {
              close()
              f()
            }}
          >
            {l}
          </button>
        ))}
        {!filtered.length && <p>No matching page or incident.</p>}
      </div>
    </Modal>
  )
}

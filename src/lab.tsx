import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  Activity,
  BookOpen,
  Boxes,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock3,
  CodeXml,
  Database,
  Download,
  Earth,
  FileCode2,
  FileText,
  Globe,
  HardDrive,
  History,
  Layers,
  ListFilter,
  Maximize2,
  Minimize2,
  MonitorCheck,
  Network,
  Play,
  RotateCcw,
  Save,
  Send,
  Server,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  SquareTerminal,
  Terminal,
  Timer,
  Workflow,
  Zap,
} from 'lucide-react'
import { spec, type Spec } from './incidents.ts'
import {
  active,
  commands,
  editorCommand,
  elapsed,
  execute,
  hintsFor,
  logsFor,
  rankPoints,
  requestHint,
  saveConfig,
  stamp,
  timeLimit,
  verifyCmd,
  type Entry,
  type RecordRun,
  type Session,
} from './engine.ts'
import { type Profile, exportReport } from './progress.ts'
import { MetricPanel, Modal, Status, type Go } from './ui.tsx'

function SitePreview({ s }: { s: Session }) {
  const [orders, set] = useState(0),
    [incoming, count] = useState(0),
    up = active(s)
  useEffect(() => {
    if (!up) return
    const timer = setInterval(() => count((n) => n + 1), 3000)
    return () => clearInterval(timer)
  }, [up])
  const c = spec(s.id)
  const shop = [1, 3, 4, 7, 9, 13, 15].includes(s.id)
  return (
    <div className="sitePreview">
      <div className="address">
        <Globe size={15} />
        {c.unit}.local/{shop ? 'checkout' : 'health'}
      </div>
      <section>
        {up ? (
          <>
            <CircleCheck size={36} />
            <h2>{shop ? 'Checkout is online' : 'Service is online'}</h2>
            <code>HTTP 200 OK</code>
            {shop && (
              <>
                <button className="btn" onClick={() => set((o) => o + 1)}>
                  <ShoppingBag size={17} />
                  Place test order
                </button>
                <small role="status">
                  {orders
                    ? 'Test order #' + (11300 + orders) + ' confirmed'
                    : 'Orders processed · ' + (1 + incoming)}
                </small>
              </>
            )}
          </>
        ) : (
          <>
            <CircleAlert size={34} className="danger" />
            <h2>{c.status}</h2>
            <span>
              {shop ? 'Checkout is temporarily unavailable.' : 'This service is temporarily unavailable.'}
            </span>
            <code>{c.id === 1 ? 'nginx / checkout.local' : c.unit + '.local'}</code>
          </>
        )}
      </section>
    </div>
  )
}
export function RunSummary({ run: r }: { run: RecordRun }) {
  const c = spec(r.id)
  return (
    <>
      <div className="totals">
        <div>
          <b>{stamp(r.seconds)}</b>Recovery
        </div>
        <div>
          <b>{r.score}</b>XP earned
        </div>
        <div>
          <b>{r.hints}</b>Hints
        </div>
      </div>
      <div className="summary">
        <h3>Root cause</h3>
        <p>{c.diagnosis}</p>
        <h3>What fixed it</h3>
        <p>{c.fix}</p>
        <h3>Prevent a repeat</h3>
        <p>{c.prevention}</p>
      </div>
      <button className="btn" onClick={() => exportReport(r)}>
        <Download size={17} />
        Download report
      </button>
    </>
  )
}
function HostMap({ s, select }: { s: Session; select: (name: string) => void }) {
  const c = spec(s.id),
    up = active(s)
  const nodes = [
    ['Internet', Earth],
    ['Load balancer', Network],
    ['Nginx', Layers],
    ['EC2 instance', Server],
    ...(c.node === 'Kubernetes'
      ? [['Kubernetes', Boxes] as const]
      : c.node === 'Jenkins'
        ? [['Jenkins', Workflow] as const]
        : [['Docker', Boxes] as const]),
    ['Application', CodeXml],
    ['MySQL', Database],
    ['Storage', HardDrive],
  ] as const
  return (
    <div className="panel infra">
      <div className="panelTitle">
        <Network />
        Infrastructure
      </div>
      <div className="chain">
        {nodes.map(([name, Icon], i) => {
          const bad = c.node === name && !up
          const prev = nodes.findIndex((v) => v[0] === c.node)
          const isDown = i > prev && !up && i < 6
          return (
            <button
              key={name}
              className={'node ' + (bad ? 'down' : isDown ? 'warn' : '')}
              onClick={() => select(name)}
            >
              <span>
                <Icon size={17} />
              </span>
              {name}
              <i />
              <span className="sr">{bad ? 'Incident' : isDown ? 'Degraded' : 'Healthy'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
const nodeInfo: Record<string, string> = {
  Internet: 'Simulated client traffic enters through the public gateway.',
  'Load balancer': 'Routes traffic to healthy EC2 targets and reports probe results.',
  Nginx: 'Terminates HTTP requests and forwards traffic to an upstream application.',
  'EC2 instance': 'Virtual machine hosting the current application stack.',
  Docker: 'Runs isolated service containers on the application host.',
  Kubernetes: 'Schedules the workload and checks readiness before sending requests.',
  Jenkins: 'Checks out the release branch and orchestrates application builds.',
  Application: 'Processes incoming requests and talks to data services.',
  MySQL: 'Handles SQL connections and stores application records.',
  Storage: 'Root volume for application data and logs.',
}
function Timeline({ s, c }: { s: Session; c: Spec }) {
  const [logs, setLogs] = useState(false),
    [filter, setFilter] = useState('')
  const items = logs
    ? logsFor(s).slice().reverse()
    : [
        ...s.history
          .map(
            (e) =>
              elapsed(e.at) +
              ' ' +
              e.cmd +
              (e.type === 'change' ? ' · applied' : e.type === 'error' ? ' · failed' : ''),
          )
          .reverse(),
        '02:17:00 ' + c.service + ' · ' + c.status,
        '02:15:00 ' + c.change,
      ]
  const displayed = items.filter((t) => t.toLowerCase().includes(filter.toLowerCase()))
  return (
    <div className="panel timeline">
      <div className="panelTitle">
        <button className={!logs ? 'chosen' : ''} onClick={() => setLogs(false)}>
          <History size={17} />
          Incident timeline
        </button>
        <button className={logs ? 'chosen' : ''} onClick={() => setLogs(true)}>
          <FileText size={17} />
          Logs
        </button>
        <label>
          <ListFilter size={16} />
          <input
            aria-label="Filter events"
            placeholder="Filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      <div className="scrollLog" key={s.history.length}>
        <ul>
          {displayed.map((text, i) => (
            <li key={i}>
              <time>{text.slice(0, 8)}</time>
              {text.slice(9)}
            </li>
          ))}
          {!displayed.length && <li>No matching events.</li>}
        </ul>
      </div>
    </div>
  )
}
export function EntryBlock({ e }: { e: Entry }) {
  return (
    <div className={'entry ' + e.type}>
      <div>
        <span>$</span> {e.cmd}
      </div>
      {e.output && <pre>{e.output}</pre>}
    </div>
  )
}
function Aizen({
  s,
  set,
  close,
  fill,
}: {
  s: Session
  set: (s: Session) => void
  close: () => void
  fill: (cmd: string) => void
}) {
  const [msg, message] = useState('')
  const [reply, answer] = useState('')
  const [busy, wait] = useState(false)
  const c = spec(s.id)
  const enabled = import.meta.env.VITE_MENTOR === 'enabled'
  async function ask() {
    if (!msg.trim() || busy) return
    wait(true)
    try {
      const res = await fetch('/api/mentor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incident: s.id,
          hintLevel: s.hints,
          stage: s.stage,
          question: msg.slice(0, 400),
          actions: s.history
            .slice(-5)
            .map((e) => ({ action: commands(c).includes(e.cmd) ? e.cmd : 'other', result: e.type })),
        }),
        signal: AbortSignal.timeout(13000),
      })
      const data = await res.json()
      if (!data.answer) throw Error()
      answer(data.answer)
    } catch {
      answer('Live guidance is unavailable. You can still use the local hints.')
    }
    wait(false)
  }
  return (
    <Modal close={close} title="AIZEN">
      <div className="aizenHead">
        <span className="orb" />
        <div>
          <b>{c.service}</b>
          <p>
            {s.mode === 'Interview'
              ? 'Interview mode'
              : enabled
                ? 'Incident mentor'
                : 'Local incident mentor'}
          </p>
        </div>
      </div>
      {s.mode === 'Interview' ? (
        <p className="subtext">
          Hints are disabled in interview mode. Use diagnostics and the incident timeline to explain your
          findings.
        </p>
      ) : (
        <>
          {s.history
            .filter((e) => e.type === 'hint')
            .map((e, i) => (
              <div key={i} className="hintBlock">
                <b>{['Concept', 'Diagnostic', 'Solution'][i]}</b>
                <pre>{e.output}</pre>
              </div>
            ))}
          {!s.hints && (
            <p className="subtext">
              Start with a clue. Each hint costs 35 XP. The third one includes the exact recovery steps.
            </p>
          )}
          {s.hints < 3 && (
            <button className="btn violet" onClick={() => set(requestHint(s))}>
              <Zap size={17} />
              {['Reveal a clue', 'Show diagnostic hint', 'Show solution'][s.hints]}
            </button>
          )}
          {s.hints >= 3 && (
            <div className="suggestList">
              <p>Insert a command in the terminal</p>
              {(active(s) ? [verifyCmd] : [...c.repair.slice(s.stage), verifyCmd]).map((cmd) => (
                <button key={cmd} onClick={() => fill(cmd)}>
                  <Terminal />
                  <code>{cmd}</code>
                </button>
              ))}
              {s.stage === 0 && c.file && <pre>{hintsFor(s)[2].split('\n')[0]}</pre>}
            </div>
          )}
          {enabled && (
            <div className="mentorInput">
              <p>
                Your question and recent simulated command names go to Gemini. Leave out private information.
              </p>
              <input
                maxLength={400}
                placeholder="Ask about this incident"
                value={msg}
                onChange={(e) => message(e.target.value)}
              />
              <button className="btn" disabled={busy || !msg.trim()} onClick={ask}>
                <Send size={16} />
                {busy ? 'Thinking…' : 'Ask AIZEN'}
              </button>
              <p>{reply}</p>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}
type Tab = 'Terminal' | 'Config' | 'Preview'
type Overlay = 'mentor' | 'reference' | 'restart' | 'restored' | 'node' | null
export function Lab({
  profile: p,
  s,
  set,
  go,
  restart,
  next,
  settings,
}: {
  profile: Profile
  s: Session
  set: (s: Session) => void
  go: Go
  restart: () => void
  next: () => void
  settings: () => void
}) {
  const c = spec(s.id),
    up = active(s),
    limit = timeLimit(s),
    expired = !!limit && s.seconds >= limit && !s.verified
  const [overlay, show] = useState<Overlay>(null)
  const [node, selectNode] = useState('')
  const [tab, setTab] = useState<Tab>('Terminal')
  const [value, input] = useState(''),
    [pos, setPos] = useState(0)
  const [draft, edit] = useState(s.config)
  const [full, expand] = useState(false),
    [search, find] = useState('')
  const [left, sizeLeft] = useState(22),
    [right, sizeRight] = useState(21)
  const [showTools, toggleTools] = useState(false)
  const [fontSize, font] = useState(p.prefs.size)
  const [suggestion, suggest] = useState<string[]>([])
  const screen = useRef<HTMLDivElement>(null),
    field = useRef<HTMLInputElement>(null),
    workspace = useRef<HTMLDivElement>(null)
  const run = p.runs.find((r) => r.id === c.id) || { ...s, score: rankPoints(s), date: Date.now() }
  const list = s.history
    .filter((e) => e.cmd !== 'clear' && e.type !== 'hint' && !e.cmd.startsWith('save '))
    .map((e) => e.cmd)
  const focus = () => requestAnimationFrame(() => field.current?.focus({ preventScroll: true }))
  function fill(cmd: string) {
    setTab('Terminal')
    show(null)
    input(cmd)
    setPos(0)
    suggest([])
    focus()
  }
  function runCmd(str: string) {
    if (expired || s.verified || !str.trim()) return
    if (editorCommand(s, str)) {
      setTab('Config')
      input('')
      return
    }
    const result = execute(s, str)
    set(result)
    setPos(0)
    input('')
    suggest([])
    setTab('Terminal')
    if (result.verified) show('restored')
    else focus()
  }
  useEffect(() => {
    if (screen.current) screen.current.scrollTop = screen.current.scrollHeight
  }, [s.history, tab, suggestion, full])
  useEffect(() => {
    font(p.prefs.size)
  }, [p.prefs.size])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (overlay || document.querySelector('dialog[open]')) return
      if (e.key === 'Escape' && full) expand(false)
      if ((e.ctrlKey || e.metaKey) && e.key === 'l') {
        e.preventDefault()
        runCmd('clear')
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 's' && tab === 'Config' && !expired && !s.verified) {
        e.preventDefault()
        set(saveConfig(s, draft))
        setTab('Terminal')
        focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function drag(e: PointerEvent<HTMLDivElement>, side: 'left' | 'right') {
    e.currentTarget.setPointerCapture(e.pointerId)
    const bounds = workspace.current!.getBoundingClientRect()
    e.currentTarget.onpointermove = (ev) => {
      if (!ev.buttons) return
      const x = ((ev.clientX - bounds.left) / bounds.width) * 100
      const width = Math.max(18, Math.min(28, side === 'left' ? x : 100 - x))
      ;(side === 'left' ? sizeLeft : sizeRight)(width)
    }
    e.currentTarget.onpointerup = function () {
      ;(this as HTMLDivElement).onpointermove = null
    }
  }
  const tabs: Tab[] = c.file ? ['Terminal', 'Config', 'Preview'] : ['Terminal', 'Preview']
  const close = () => show(null)
  function renderConsole() {
    return (
      <>
        <div className="termHost">
          <span>
            <i />
            ops@{s.host} · {s.cwd.replace('/home/ops', '~')}
          </span>
          <button
            onClick={() => runCmd(s.host === c.host ? 'ssh observer-01' : 'exit')}
            disabled={s.verified || expired}
          >
            {s.host === c.host ? 'Observer' : 'Return to host'}
          </button>
          <button
            aria-label="Decrease font size"
            disabled={fontSize <= 12}
            onClick={() => font((n) => n - 1)}
          >
            A−
          </button>
          <button
            aria-label="Increase font size"
            disabled={fontSize >= 22}
            onClick={() => font((n) => n + 1)}
          >
            A+
          </button>
        </div>
        <div
          className="termBody"
          ref={screen}
          style={{ fontSize }}
          onClick={() => {
            if (!window.getSelection()?.toString()) focus()
          }}
        >
          {!s.clearAt && (
            <div className="termWelcome">
              <span>Nightshift OS · {c.host}</span>
              <br />
              Simulated shell. Type <button onClick={() => runCmd('help')}>help</button> for commands.
              <br />
              <span className="terminalAlert">
                [ALERT] {c.service} · {c.status}
              </span>
            </div>
          )}
          <div role="log" aria-label="Terminal output">
            {s.history.slice(s.clearAt).map((e, i) => (
              <EntryBlock key={i} e={e} />
            ))}
          </div>
          {suggestion.length > 0 && (
            <div className="termChoices">
              {suggestion.map((v) => (
                <button key={v} onClick={() => fill(v)}>
                  {v}
                </button>
              ))}
            </div>
          )}
        </div>
        {!s.verified && !expired ? (
          <form
            className="termInput"
            onSubmit={(e) => {
              e.preventDefault()
              runCmd(value)
            }}
          >
            <span>$</span>
            <input
              aria-label="Terminal command"
              ref={field}
              type="text"
              value={value}
              maxLength={500}
              spellCheck={false}
              autoCorrect="off"
              autoComplete="off"
              autoCapitalize="off"
              placeholder="Type a command…"
              style={{ fontSize }}
              onChange={(e) => {
                input(e.target.value)
                suggest([])
                setPos(0)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  const to = Math.min(list.length, Math.max(0, pos + (e.key === 'ArrowUp' ? 1 : -1)))
                  setPos(to)
                  input(to ? list[list.length - to] : '')
                }
                if (e.key === 'Tab' && value && !e.shiftKey) {
                  const matches = commands(c).filter((v) => v.startsWith(value))
                  if (matches.length) {
                    e.preventDefault()
                    if (matches.length === 1) {
                      input(matches[0])
                      suggest([])
                    } else suggest(matches)
                  }
                }
              }}
            />
            <button title="Run command" aria-label="Run command" disabled={!value.trim()}>
              <Play size={15} fill="currentColor" />
              Run
            </button>
          </form>
        ) : (
          <div className="termClosed">
            {expired ? 'Time is up. Reset the lab for another try.' : 'External health check passed.'}
          </div>
        )}
        {!s.verified && !expired && (
          <div className="termSuggest">
            <button title="Command reference" onClick={() => show('reference')}>
              <BookOpen size={16} />
              Commands
            </button>
            {s.mode !== 'Interview' && (
              <button
                onClick={() => fill(up ? verifyCmd : c.probe.find((v) => !s.seen.includes(v)) || c.probe[0])}
              >
                <Terminal size={15} />
                {up ? verifyCmd : c.probe.find((v) => !s.seen.includes(v)) || c.probe[0]}
              </button>
            )}
          </div>
        )}
      </>
    )
  }
  return (
    <main className="workspace wrap">
      <div className="labIntro">
        <div className="labTitle">
          <div className="labMeta">
            <button onClick={() => go('challenges')}>Challenges</button>
            <span>/</span>
            <code>{c.code}</code>
            <Status
              ok={s.verified}
              label={s.verified ? 'Resolved' : expired ? 'Timed out' : up ? 'Verify repair' : 'Critical'}
            />
          </div>
          <h1>{c.service}</h1>
        </div>
        <div className="labButtons">
          <span className="labTime">
            {limit ? <Timer size={16} /> : <Clock3 size={16} />}
            {s.mode} · {stamp(limit ? Math.max(0, limit - s.seconds) : s.seconds)}
          </span>
          <button
            className="icon mini"
            title="Reset incident"
            aria-label="Reset incident"
            onClick={() => show('restart')}
          >
            <RotateCcw />
          </button>
          <button className="icon mini" title="Settings" aria-label="Settings" onClick={settings}>
            <Settings2 />
          </button>
          {!s.verified && !expired && s.mode !== 'Interview' && (
            <button className="btn mentor" onClick={() => show('mentor')}>
              <i className="orb" />
              AIZEN
            </button>
          )}
          {s.verified ? (
            <button className="btn positive" onClick={() => show('restored')}>
              <CircleCheck size={17} />
              View report
            </button>
          ) : expired ? (
            <button className="btn primary" onClick={restart}>
              Retry
            </button>
          ) : (
            <button className={'btn ' + (up ? 'positive' : '')} onClick={() => runCmd(verifyCmd)}>
              <ShieldCheck size={17} />
              Verify service
            </button>
          )}
        </div>
      </div>
      <p className="labBrief">{c.brief}</p>
      <div
        ref={workspace}
        className="labGrid"
        style={{ gridTemplateColumns: left + '% 14px minmax(0,1fr) 14px ' + right + '%' }}
      >
        <HostMap
          s={s}
          select={(name) => {
            selectNode(name)
            show('node')
          }}
        />
        <div className="resizer" onPointerDown={(e) => drag(e, 'left')} />
        <section className={'panel console ' + (full ? 'maxed' : '')}>
          <div className="terminalTabs">
            {tabs.map((t) => (
              <button key={t} onClick={() => setTab(t)} className={t === tab ? 'chosen' : ''}>
                {t === 'Terminal' ? <SquareTerminal /> : t === 'Config' ? <FileCode2 /> : <Globe />}
                {t}
                {t === 'Config' && draft !== s.config ? ' •' : ''}
              </button>
            ))}
            <button
              className="icon"
              aria-label={full ? 'Exit fullscreen' : 'Fullscreen terminal'}
              title={full ? 'Exit fullscreen' : 'Fullscreen terminal'}
              onClick={() => expand(!full)}
            >
              {full ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
          {tab === 'Terminal' ? (
            renderConsole()
          ) : tab === 'Config' ? (
            <>
              <div className="fileBar">
                <FileCode2 size={15} />
                {c.file}
              </div>
              <textarea
                className="configEditor"
                spellCheck={false}
                aria-label="Edit configuration"
                value={draft}
                onChange={(e) => edit(e.target.value)}
                readOnly={s.verified || expired}
                maxLength={4500}
                style={{ fontSize }}
              />
              {!s.verified && !expired && (
                <div className="configActions">
                  <button className="btn" onClick={() => edit(c.before || '')}>
                    Reset file
                  </button>
                  <button
                    className="btn primary"
                    onClick={() => {
                      set(saveConfig(s, draft))
                      setTab('Terminal')
                      focus()
                    }}
                  >
                    <Save size={16} />
                    Save file
                  </button>
                </div>
              )}
            </>
          ) : (
            <SitePreview s={s} />
          )}
        </section>
        <div className="resizer" onPointerDown={(e) => drag(e, 'right')} />
        <MetricPanel session={s} />
      </div>
      <button className="btn mobileTools" onClick={() => toggleTools(!showTools)}>
        <Activity size={18} />
        Infrastructure & monitoring <ChevronDown size={17} />
      </button>
      {showTools && (
        <div className="mobilePanels">
          <HostMap
            s={s}
            select={(name) => {
              selectNode(name)
              show('node')
            }}
          />
          <MetricPanel session={s} />
        </div>
      )}
      <Timeline c={c} s={s} />
      {overlay === 'node' && (
        <Modal title={node} close={close}>
          <Status
            ok={up || node !== c.node}
            label={up || node !== c.node ? 'Responding' : 'Attention required'}
          />
          <p className="subtext">{nodeInfo[node]}</p>
          <div className="hintBlock">
            <b>
              {s.host} · {node === c.node ? 'Service log' : 'Dependency trace'}
            </b>
            <pre>
              {node === c.node
                ? logsFor(s).slice(-4).join('\n')
                : 'Client → Gateway → ' +
                  c.service +
                  ' → Data tier\n' +
                  (up ? 'Request succeeded in 122 ms' : c.status)}
            </pre>
          </div>
          {!s.verified && !expired && (
            <button
              className="btn"
              onClick={() =>
                fill(
                  node === 'Storage'
                    ? 'df -h'
                    : node === 'Nginx'
                      ? 'systemctl status nginx'
                      : node === 'Docker'
                        ? 'docker ps -a'
                        : c.probe[0],
                )
              }
            >
              <Terminal size={16} />
              Inspect in terminal
            </button>
          )}
        </Modal>
      )}
      {overlay === 'mentor' && <Aizen s={s} set={set} close={close} fill={fill} />}
      {overlay === 'reference' && (
        <Modal title="Command reference" close={close}>
          <p className="subtext">Select a command to put it in the terminal. Review it before running.</p>
          <input
            className="searchBox"
            aria-label="Search commands"
            placeholder="Search commands"
            autoFocus
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <div className="suggestList">
            {commands(c)
              .filter((cmd) => !c.repair.includes(cmd) && cmd.toLowerCase().includes(search.toLowerCase()))
              .map((cmd) => (
                <button key={cmd} onClick={() => fill(cmd)}>
                  <Terminal />
                  <code>{cmd}</code>
                </button>
              ))}
            {!commands(c).some(
              (cmd) => !c.repair.includes(cmd) && cmd.toLowerCase().includes(search.toLowerCase()),
            ) && <p>No matching commands.</p>}
          </div>
        </Modal>
      )}
      {overlay === 'restart' && (
        <Modal title="Restart this incident?" close={close}>
          <p className="subtext">
            Reset the terminal, files and timer for {c.code}. Completed reports and earned XP will stay in
            your profile.
          </p>
          <div className="buttonRow">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={() => {
                close()
                restart()
              }}
            >
              Restart incident
            </button>
          </div>
        </Modal>
      )}
      {overlay === 'restored' && (
        <Modal title="Service restored" close={close}>
          <div className="success">
            <MonitorCheck size={21} />
            {c.service} · HTTP 200 OK
          </div>
          <RunSummary run={run} />
          <div className="buttonRow footerActions">
            <button
              className="btn"
              onClick={() => {
                setTab('Preview')
                close()
              }}
            >
              View service
            </button>
            <button className="btn primary" onClick={next}>
              Next incident
            </button>
          </div>
        </Modal>
      )}
    </main>
  )
}

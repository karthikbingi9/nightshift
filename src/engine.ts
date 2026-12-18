import { spec, type Spec } from './incidents.ts'

export type Mode = 'Practice' | 'Timed' | 'Interview'
export type Entry = {
  cmd: string
  output: string
  at: number
  type: 'read' | 'error' | 'change' | 'success' | 'hint'
}
export type Session = {
  id: number
  mode: Mode
  seconds: number
  cwd: string
  host: string
  config: string
  stage: number
  hints: number
  mistakes: number
  seen: string[]
  history: Entry[]
  clearAt: number
  verified: boolean
  edited: boolean
}
export type RecordRun = Session & { date: number; score: number }
export const launch = (id: number, mode: Mode = 'Practice'): Session => ({
  id,
  mode,
  seconds: 0,
  cwd: '/home/ops',
  host: spec(id).host,
  config: spec(id).before || '',
  stage: 0,
  hints: 0,
  mistakes: 0,
  seen: [],
  history: [],
  clearAt: 0,
  verified: false,
  edited: false,
})
export const active = (s: Session) => s.stage >= spec(s.id).repair.length
export const verifyCmd = 'curl http://localhost/health'
export const stamp = (time: number) =>
  [Math.floor(time / 60), time % 60].map((v) => String(v).padStart(2, '0')).join(':')
export const elapsed = (sec: number) => new Date((8220 + sec) * 1000).toISOString().slice(11, 19)
export const rankPoints = (s: Session) => {
  const max = [0, 300, 500, 750][Math.ceil(s.id / 5)]
  const accuracy = Math.min(2, s.seen.length) * 15
  return Math.max(
    50,
    max -
      30 +
      accuracy -
      s.hints * 35 -
      s.mistakes * 10 -
      (s.mode === 'Practice' ? 0 : Math.floor(s.seconds / 30) * 3),
  )
}
export function record(s: Session, cmd: string, output: string, type: Entry['type'] = 'read'): Session {
  const history = [...s.history, { cmd, output, at: s.seconds, type }].slice(-250)
  return { ...s, history, clearAt: Math.max(0, s.clearAt - (s.history.length >= 250 ? 1 : 0)) }
}
export function saveConfig(s: Session, config: string): Session {
  const c = spec(s.id)
  if (!c.file || s.verified) return s
  if (config === s.config) return record(s, 'save ' + c.file, 'No changes made.')
  return record(
    { ...s, config, stage: 0, edited: true },
    'save ' + c.file,
    'File saved. ' +
      (s.id === 1
        ? 'Run nginx -t before reloading.'
        : s.id === 5
          ? 'Reload systemd units before restarting.'
          : [10, 14].includes(s.id)
            ? 'Review the change with terraform plan.'
            : 'Apply the updated configuration to the running service.'),
    'change',
  )
}
const original: Record<number, string> = {
  1: '3000',
  4: 'PORT=8081',
  5: 'ExecStart=/opt/mail/sender',
  6: "branch: 'master'",
  7: 'DB_HOST=db-old',
  9: '9001:3000',
  10: '"sg-old"',
  13: 'POOL_MAX=40',
  14: '"/health"',
}
export function corrected(c: Spec) {
  return c.before?.replace(original[c.id], c.after || '') || ''
}
const normalize = (v: string) =>
  v
    .replace(/localhost:/g, '127.0.0.1:')
    .replace(/\s*([{};=,:])\s*/g, '$1')
    .replace(/"/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
export const matches = (s: Session) => normalize(s.config) === normalize(corrected(spec(s.id)))
export function hintsFor(s: Session) {
  const c = spec(s.id)
  if (active(s))
    return [
      'The repair is live. Test the public entry point.',
      'Verify the request through the gateway, without a backend port.',
      'Run ' + verifyCmd + ' or select Verify service.',
    ]
  const second =
    s.stage > 0
      ? 'The current step is complete. Continue with ' + c.repair[s.stage] + '.'
      : s.edited && !matches(s)
        ? 'Check for a missed value or extra edits. Only the affected setting should change.'
        : 'Compare the output from ' + c.probe[0] + ' and ' + c.probe[c.probe.length - 1] + '.'
  return [c.clue, second, c.fix + '\n\n' + c.repair.slice(s.stage).join('\n') + '\n' + verifyCmd]
}
export function requestHint(s: Session) {
  if (s.mode === 'Interview' || s.hints >= 3 || s.verified) return s
  return record({ ...s, hints: s.hints + 1 }, 'AIZEN · Hint ' + (s.hints + 1), hintsFor(s)[s.hints], 'hint')
}
export function commands(c: Spec) {
  return [
    ...new Set([
      ...c.probe,
      ...(c.file ? ['nano ' + c.file] : []),
      ...c.repair,
      verifyCmd,
      'help',
      'ls',
      'ls -la',
      'cd /var/log',
      'pwd',
      'whoami',
      'top',
      'htop',
      'df -h',
      'free -m',
      'ps aux',
      'ss -tulpn',
      'systemctl status ' + c.unit,
      'journalctl -u ' + c.unit,
      'docker ps -a',
      'history',
      'clear',
      'exit',
    ]),
  ]
}
export const logsFor = (s: Session) => {
  const c = spec(s.id)
  return [
    c.change,
    ...c.logs,
    ...s.history
      .filter((e) => e.type === 'change' || e.type === 'success')
      .map((e) => e.cmd + ' — ' + e.output),
  ].map((l, i) => elapsed(i < 1 ? -120 : i < 2 ? -2 : i - 2) + ' ' + l)
}
const pathFrom = (cwd: string, path: string) => {
  const parts: string[] = []
  for (const part of (path.startsWith('/') ? path : cwd + '/' + path).split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return '/' + parts.join('/')
}
export const pathOf = (s: Session, p: string) => pathFrom(s.cwd, p.replace(/^~/, '/home/ops'))
export function fileMap(s: Session): Record<string, string> {
  const c = spec(s.id)
  const logs = logsFor(s).join('\n')
  return {
    '/home/ops/brief.txt': c.brief,
    '/var/log/syslog': logs,
    ['/var/log/' + c.unit + '.log']: logs,
    '/etc/hostname': s.host,
    '/etc/os-release': 'NAME="Ubuntu"\nVERSION_ID="24.04"',
    ...(s.id === 1
      ? {
          '/var/log/nginx/error.log': logs,
          '/var/log/nginx/access.log': active(s) ? 'POST /checkout 200' : 'POST /checkout 502',
        }
      : {}),
    ...(s.id === 2
      ? { '/var/log/collector/debug.log': s.stage ? '' : '[DEBUG] polling upstream (repeated messages, 27G)' }
      : {}),
    ...(s.id === 5 ? { '/opt/mail/mailer': '[executable]' } : {}),
    ...(c.file ? { [c.file]: s.config } : {}),
  } as Record<string, string>
}
export const editorCommand = (s: Session, input: string) => {
  const m = input.trim().match(/^(?:sudo )?(?:nano|vim?|edit)(?: (.+))?$/)
  return !!m && !!spec(s.id).file && (!m[1] || pathOf(s, m[1]) === spec(s.id).file)
}
export const timeLimit = (s: Session) => (s.mode === 'Timed' ? 600 : 0)
export function execute(s: Session, input: string): Session {
  const raw = input.trim().slice(0, 500)
  if (!raw || s.verified || (timeLimit(s) && s.seconds >= timeLimit(s))) return s
  const c = spec(s.id),
    up = active(s),
    main = s.host === c.host
  let cmd = raw
    .replace(/^\$\s*/, '')
    .replace(/^sudo\s+/, '')
    .replace(/\s+/g, ' ')
  if (cmd.startsWith('systemctl ')) cmd = cmd.replace(/\.service$/, '')
  const files = fileMap(s)
  const out = (output: string, type: Entry['type'] = 'read', patch: Partial<Session> = {}) =>
    record({ ...s, ...patch }, raw, output, type)
  const error = (message: string, penalty = false) =>
    out(message, 'error', { mistakes: s.mistakes + Number(penalty) })
  const read = (value: string) => out(value, 'read', { seen: [...new Set([...s.seen, cmd])].slice(-25) })
  const logs = logsFor(s).join('\n')
  const ok = 'HTTP/1.1 200 OK\n{"status":"healthy","service":"' + c.unit + '"}'
  const unhealthy = 'HTTP/1.1 ' + c.status + '\n{"status":"unavailable","service":"' + c.unit + '"}'
  const unitName = (name: string) => (name === 'nginx' ? 'NGINX reverse proxy' : name + ' service')
  if (cmd === 'clear') return { ...out(''), clearAt: Math.min(s.history.length + 1, 250) }
  if (cmd === 'history')
    return out(s.history.map((e, i) => String(i + 1).padStart(3, ' ') + '  ' + e.cmd).join('\n'))
  if (cmd === 'help' || cmd === 'man')
    return out(
      'INCIDENT  ' +
        c.code +
        '  /  ' +
        c.service +
        '\n' +
        c.brief +
        '\n\nInspect\n  ' +
        c.probe.join('\n  ') +
        '\n\nTools\n  ls, cd, pwd, cat, tail, grep, top, df, ps, free, ss\n  systemctl, journalctl, docker, curl, ssh, exit' +
        (c.file ? '\n  nano ' + c.file : '') +
        '\n  history, clear, help\n\nUse Tab to complete a command. Verify with ' +
        verifyCmd +
        '.',
    )
  if (cmd === 'whoami') return out('ops')
  if (cmd === 'hostname') return out(s.host)
  if (cmd === 'pwd') return out(s.cwd)
  if (cmd === 'date') return out(elapsed(s.seconds) + ' UTC · simulated')
  if (cmd === 'exit' || cmd === 'logout' || cmd === 'ssh ' + c.host || cmd === 'ssh ops@' + c.host)
    return out('Connected to ' + c.host, 'read', { host: c.host, cwd: '/home/ops' })
  if (/^ssh (ops@)?observer-01$/.test(cmd))
    return out('Connected to observer-01 · read-only telemetry host. Use exit to return.', 'read', {
      host: 'observer-01',
      cwd: '/home/ops',
    })
  if (cmd.startsWith('ssh ')) return error('Only ' + c.host + ' and observer-01 are connected in this lab.')
  if (cmd.includes('|')) {
    const chunks = cmd.split('|').map((v) => v.trim())
    if (
      chunks.length !== 2 ||
      !/^grep /.test(chunks[1]) ||
      !/^((sudo )?(cat|ls|tail|ps|ss|journalctl|docker (ps|logs)|kubectl (get|logs)))\b/.test(chunks[0])
    )
      return error('Only read commands piped to grep are supported.')
    const first = execute(s, chunks[0]).history.at(-1)
    if (!first || first.type === 'error') return error(first?.output || 'Cannot read input')
    const term = chunks[1]
      .replace(/^grep (-i )?/, '')
      .replace(/["']/g, '')
      .toLowerCase()
    return read(
      first.output
        .split('\n')
        .filter((l) => l.toLowerCase().includes(term))
        .join('\n') || '(no matches)',
    )
  }
  const tokens = cmd.split(' '),
    end = tokens.at(-1)!,
    path = pathOf(s, end)
  if (/^(ls|cd)( |$)/.test(cmd)) {
    const name = tokens.slice(1).find((t) => !t.startsWith('-')) || (tokens[0] === 'cd' ? '~' : '.')
    const dir = pathOf(s, name)
    const prefix = dir === '/' ? '/' : dir + '/'
    const list = [
      ...new Set(
        [...Object.keys(files), '/usr/bin/', '/tmp/', '/opt/', '/var/lib/']
          .filter((f) => f.startsWith(prefix))
          .map((f) => f.slice(prefix.length).split('/')[0]),
      ),
    ].filter(Boolean)
    if (!list.length && !['/tmp', '/opt', '/usr/bin', '/var/lib'].includes(dir))
      return error(dir + ': no such directory')
    if (tokens[0] === 'cd') return out('', 'read', { cwd: dir })
    if (dir === '/var/log/collector' && cmd.includes('-'))
      return read('-rw-r----- collector ' + (s.stage ? '0' : '27G') + ' debug.log')
    return read(list.join('   ') || '(empty)')
  }
  if (/^(cat|tail|head|less|grep) /.test(cmd)) {
    if (!(path in files)) return error(end + ': no such file')
    let val = files[path]
    if (tokens[0] === 'grep')
      val =
        val
          .split('\n')
          .filter((l) => l.toLowerCase().includes(tokens.at(-2)!.replace(/["']/g, '').toLowerCase()))
          .join('\n') || '(no matches)'
    if (cmd.startsWith('tail'))
      val = val
        .split('\n')
        .slice(-(Number(cmd.match(/-n (\d+)/)?.[1]) || 10))
        .join('\n')
    return read(val)
  }
  if (/^(nano|edit|vim?)\b/.test(cmd))
    return error(c.file ? 'Editable file: ' + c.file : 'This incident has no editable configuration.')
  if (/^curl\s/.test(cmd)) {
    const target = tokens.slice(1).find((t) => !t.startsWith('-')) || ''
    const host = target.replace(/^https?:\/\//, '').replace(/^127\.0\.0\.1/, 'localhost')
    if (/^(localhost|checkout\.local|gateway\.local)(:80)?(\/(health|checkout)?)?$/.test(host)) {
      if (!up) return error(unhealthy)
      if (!/\/health$/.test(host)) return read(ok + '\nVerify recovery at /health.')
      return out(ok + '\nService restored. External health check passed.', 'success', { verified: true })
    }
    if (
      (c.id === 1 && /^localhost:3001(\/health)?\/?$/.test(host)) ||
      (c.id === 4 && host === 'localhost:' + (up ? '8080' : '8081') + '/health') ||
      (c.id === 14 && host === 'localhost:8080/ready') ||
      (c.id === 9 && host === 'localhost:' + (up ? '9000' : '9001') + '/health')
    )
      return read(ok + '\nDirect backend probe only.')
    if (c.id === 14 && host === 'localhost:8080/health') return read('HTTP/1.1 404 Not Found')
    return read('curl: (7) Failed to connect to ' + host + ' in this lab')
  }
  if (/^df\b/.test(cmd))
    return read(
      'Filesystem      Size  Used  Avail  Use%  Mounted on\n/dev/vda1        50G   ' +
        (c.id === 2 && !s.stage ? '50G     0  100%' : '23G   27G   46%') +
        '  /',
    )
  if (cmd.startsWith('du '))
    return read((c.id === 2 && !s.stage ? '27G' : '0B') + '   /var/log/collector\n14M   /var/log/journal')
  if (/^free\b/.test(cmd))
    return read(
      '        total    used    free    available\nMem:     8192    5120    3072         3440\nSwap:    2048       0    2048',
    )
  if (/^(top|htop|ps)( |$)/.test(cmd))
    return read(
      '  PID   USER      %CPU   %MEM   COMMAND\n' +
        (c.id === 8 && !up ? ' 7421   jobs      96.1    9.2   batch-indexer\n' : '') +
        ([2, 3, 5, 11, 15].includes(c.id) && !up ? '' : '  814   app        3.1    4.8   ' + c.unit + '\n') +
        '  503   www-data   1.4    2.2   nginx\n    1   root       0.5    0.1   systemd',
    )
  if (/^(ss|netstat)( |$)/.test(cmd)) {
    const port =
      c.id === 4
        ? up
          ? 8080
          : 8081
        : c.id === 10
          ? 8443
          : c.id === 9
            ? up
              ? 9000
              : 9001
            : c.id === 14
              ? 8080
              : 3001
    return read(
      'Netid  State    Local Address       Process\ntcp    LISTEN   0.0.0.0:80          nginx\n' +
        ([2, 3, 5, 11, 15].includes(c.id) && !up
          ? ''
          : 'tcp    LISTEN   ' + (c.id === 1 ? '127.0.0.1' : '0.0.0.0') + ':' + port + '     ' + c.unit),
    )
  }
  if (/^(journalctl|dmesg)\b/.test(cmd)) return read(logs)
  if (/^systemctl (status|is-active)\b/.test(cmd)) {
    const unit = tokens[2] || c.unit
    if (![c.unit, 'nginx', 'mysql', 'docker', 'batch-indexer', 'jenkins'].includes(unit))
      return error('Unit ' + unit + '.service could not be found.')
    const fail = !up && [2, 5].includes(c.id) && unit === c.unit
    const state = fail
      ? 'failed'
      : unit === 'batch-indexer' && (up || c.id !== 8)
        ? 'inactive (dead)'
        : 'active (running)'
    return read(
      '● ' +
        unit +
        '.service — ' +
        unitName(unit) +
        '\n  Loaded: loaded\n  Active: ' +
        state +
        '\n' +
        (c.id === 1 && unit === 'checkout'
          ? '  Listening on 127.0.0.1:3001'
          : unit === c.unit || unit === 'nginx'
            ? logs
            : ''),
    )
  }
  if (/^docker (ps|container ls)\b/.test(cmd)) {
    const names = c.id === 15 ? ['redis', 'worker', 'storefront'] : [c.unit]
    const rows = names
      .map((n, i) => {
        const live = c.id === 15 ? s.stage > i : c.id !== 3 || up
        if (!live && !cmd.includes('-a')) return ''
        return (
          n.padEnd(16) +
          (live ? 'Up          ' : 'Exited (0)  ') +
          (c.id === 9 ? '0.0.0.0:' + (up ? 9000 : 9001) + '->3000/tcp' : live ? 'internal' : '')
        )
      })
      .filter(Boolean)
    return read('NAMES           STATUS      PORTS\n' + rows.join('\n'))
  }
  if (/^docker (logs|inspect)\b/.test(cmd)) return read(logs + (up ? '\nHealthy' : ''))
  if (cmd === 'git branch -r' || cmd === 'git branch -a')
    return read('origin/HEAD -> origin/main\norigin/main')
  if (cmd.startsWith('mysqladmin '))
    return read(
      cmd.endsWith('status')
        ? 'Threads: ' + (up ? 80 : 100) + '   Max connections: 100   Replicas: 4'
        : 'mysqld is alive',
    )
  if (cmd.startsWith('aws ec2 describe'))
    return read('ALB group: sg-alb\nDestination: sg-api   TCP/8443   Source: ' + (up ? 'sg-alb' : 'sg-old'))
  if (cmd.startsWith('aws elbv2 describe'))
    return read(up ? 'healthy: 4/4' : 'unhealthy: 4/4   Target.ResponseCodeMismatch [404]')
  if (cmd.startsWith('kubectl get pods'))
    return read(
      'NAME             READY  STATUS\n' +
        (c.unit + '-7dc').padEnd(17) +
        (s.stage ? '1/1    Running' : c.id === 11 ? '0/1    CrashLoopBackOff' : '0/1    Running (not ready)'),
    )
  if (cmd.startsWith('kubectl get svc'))
    return read('cache      ClusterIP      6379/TCP\nreviews    ClusterIP      80/TCP')
  if (/^kubectl (logs|describe|rollout history) /.test(cmd)) return read(logs)
  if (!main) return error('Read-only host. Type exit to return to ' + c.host + '.')
  if (cmd === 'service nginx reload' || cmd === 'nginx -s reload' || cmd === 'systemctl restart nginx')
    cmd = 'systemctl reload nginx'
  if (c.id === 3 && cmd === 'docker restart inventory') cmd = 'docker start inventory'
  if (c.id === 8 && ['kill 7421', 'kill -15 7421'].includes(cmd)) cmd = 'systemctl stop batch-indexer'
  if (c.id === 15)
    cmd = cmd
      .replace('docker restart redis', 'docker start redis')
      .replace(/^docker start (worker|storefront)$/, 'docker restart $1')
  if (c.id === 2)
    cmd = cmd
      .replace('truncate -s0 ', 'truncate -s 0 ')
      .replace('systemctl start collector', 'systemctl restart collector')
  if (c.id === 5) cmd = cmd.replace('systemctl start mailer', 'systemctl restart mailer')
  cmd = cmd
    .replace(' deployment ', ' deployment/')
    .replace('docker-compose ', 'docker compose ')
    .replace(/ -auto-approve$/, '')
  if (c.repair.includes(cmd)) {
    if (up) return out('Already applied. Verify the service with ' + verifyCmd + '.')
    if (c.repair.indexOf(cmd) < s.stage) return out('This step has already succeeded.')
    if (c.repair[s.stage] !== cmd)
      return error(
        c.id === 1
          ? 'Validate the saved configuration with nginx -t before reloading.'
          : 'Prerequisite missing. Review the log and restore the dependency first.',
        true,
      )
    if (c.file && !matches(s)) {
      if (c.id === 1 && cmd === 'nginx -t') {
        if (
          !/^server\s*\{[^{}]*location\s*\/\s*\{\s*proxy_pass\s+http:\/\/(?:127\.0\.0\.1|localhost):\d+;\s*\}\s*\}\s*$/s.test(
            s.config,
          )
        )
          return error(
            'nginx: [emerg] invalid checkout configuration. Check the directives, semicolons and braces.',
            true,
          )
        return out(
          'nginx: syntax is ok\nPreflight failed: the route does not reach the checkout listener. Compare the upstream with ss -tulpn.',
          'error',
        )
      }
      return error(
        'Preflight failed. Check the affected setting and preserve the rest of the file. The running service is unchanged.',
        true,
      )
    }
    const stage = s.stage + 1
    const text: Record<string, string> = {
      'nginx -t': 'nginx: syntax is ok\nnginx: configuration file test is successful',
      'terraform plan': 'Plan: 0 to add, 1 to change, 0 to destroy.',
      'systemctl daemon-reload': 'Systemd unit files reloaded.',
      'docker start redis': 'redis · healthy on port 6379',
      'docker restart worker': 'worker · connected to redis',
      'jenkins build release': 'origin/main checked out · build #43 SUCCESS',
    }
    return out(
      (text[cmd] ||
        (cmd.startsWith('truncate')
          ? 'Debug log cleared. 27G available.'
          : cmd.startsWith('kubectl')
            ? 'Deployment ' + c.unit + ' updated.'
            : 'OK · ' + cmd)) +
        (stage === c.repair.length ? '\nChange applied. Verify the service with ' + verifyCmd + '.' : ''),
      'change',
      { stage },
    )
  }
  if (/^(systemctl|docker|kubectl|aws|terraform|truncate|service|kill|nginx|jenkins)\b/.test(cmd))
    return error(
      'No change applied. Check the target and action for this incident. Type help to inspect the service.',
      true,
    )
  return error('Command unavailable in this simulation. Type help for supported diagnostics.')
}

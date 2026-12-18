import test from 'node:test'
import assert from 'node:assert/strict'
import { incidents, spec } from '../src/incidents.ts'
import {
  active,
  corrected,
  editorCommand,
  execute,
  launch,
  requestHint,
  saveConfig,
  verifyCmd,
} from '../src/engine.ts'
import { begin, empty, storeSession, restore, stats } from '../src/progress.ts'

for (const c of incidents) {
  test(c.code + ' — ' + c.title + ' requires a verified repair', () => {
    let s = launch(c.id)
    assert.equal(execute(s, verifyCmd).verified, false)
    for (const cmd of c.probe) {
      s = execute(s, cmd)
      assert.equal(s.history.at(-1).type, 'read', cmd)
      assert.ok(s.history.at(-1).output, cmd)
      assert.equal(active(s), false)
    }
    if (c.file) {
      const invalid = saveConfig(s, 'broken')
      assert.equal(execute(invalid, c.repair[0]).stage, 0)
      assert.equal(execute(s, c.repair[0]).stage, 0)
      s = saveConfig(s, corrected(c))
    }
    if (c.repair.length > 1) assert.equal(execute(s, c.repair.at(-1)).stage, 0)
    for (const [i, cmd] of c.repair.entries()) {
      assert.equal(execute(s, verifyCmd).verified, false)
      s = execute(s, cmd)
      assert.equal(s.stage, i + 1, cmd)
    }
    assert.equal(active(s), true)
    assert.equal(s.verified, false)
    const done = execute(s, verifyCmd)
    assert.equal(done.verified, true)
    assert.match(done.history.at(-1).output, /HTTP\/1.1 200 OK/)
    assert.deepEqual(execute(done, cmdOrHelp(c)), done)
  })
}
function cmdOrHelp(c) {
  return c.repair[0] || 'help'
}
test('a healthy application socket is not proof of gateway recovery', () => {
  let s = execute(launch(1), 'curl http://localhost:3001/health')
  assert.match(s.history.at(-1).output, /200 OK/)
  assert.match(execute(s, verifyCmd).history.at(-1).output, /502/)
  assert.equal(s.verified, false)
  assert.equal(execute(s, 'systemctl reload nginx').stage, 0)
  s = saveConfig(s, s.config.replace('3000', '3001'))
  s = execute(s, 'sudo nginx -t')
  assert.equal(s.stage, 1)
  const bad = saveConfig(s, s.config.replace('3001', '3002'))
  assert.equal(execute(bad, 'systemctl reload nginx').stage, 0)
  s = execute(s, 'sudo systemctl reload nginx')
  assert.equal(execute(s, 'curl http://localhost:3001/health').verified, false)
  assert.equal(execute(s, 'curl -i http://127.0.0.1/health').verified, true)
})
test('the shell resolves .service as a file suffix and systemd unit alias', () => {
  const s = launch(5)
  assert.match(execute(s, 'cat /etc/systemd/system/mailer.service').history.at(-1).output, /ExecStart=/)
  assert.match(execute(s, 'systemctl status mailer.service').history.at(-1).output, /failed/)
  assert.ok(editorCommand(s, 'nano ' + spec(5).file))
})
test('shell supports paths, history and simple read-only filters', () => {
  let s = execute(launch(1), 'cd /var/log/nginx')
  assert.match(execute(s, 'tail -n 50 error.log | grep 3000').history.at(-1).output, /3000/)
  assert.equal(execute(s, 'cd ..').cwd, '/var/log')
  assert.equal(execute(s, 'clear').clearAt, 2)
  assert.equal(execute(s, 'not-a-command').history.at(-1).type, 'error')
  assert.equal(execute(execute(launch(3), 'ssh observer-01'), 'docker start inventory').stage, 0)
})
test('timed and interview constraints are enforced', () => {
  const s = launch(3, 'Interview')
  assert.equal(requestHint(s).hints, 0)
  assert.equal(execute({ ...launch(3, 'Timed'), seconds: 600 }, 'docker start inventory').stage, 0)
  assert.equal(requestHint(requestHint(requestHint(requestHint(launch(3))))).hints, 3)
})
test('restoring progress preserves files, steps, and reports without duplicate XP', () => {
  let p = begin(empty(), 1, 'Practice')
  const s = execute(saveConfig(p.labs[1], corrected(spec(1))), 'nginx -t')
  p = restore(JSON.stringify(storeSession(p, s)))
  assert.deepEqual(p.labs[1], s)
  const solved = execute(execute(p.labs[1], 'systemctl reload nginx'), verifyCmd)
  p = storeSession(storeSession(p, solved), solved)
  assert.equal(p.runs.length, 1)
  const xp = stats(p).xp
  const replay = storeSession(begin(p, 1, 'Practice', true), solved)
  assert.equal(stats(replay).xp, xp)
  assert.equal(replay.runs.length, 2)
  assert.deepEqual(restore('corrupted'), empty())
})

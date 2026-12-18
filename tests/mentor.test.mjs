import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { mentorHandler } from '../server/mentor.mjs'

async function simulate(handler, body, origin = 'http://localhost:5173') {
  const req = Readable.from([JSON.stringify(body)])
  req.method = 'POST'
  req.headers = { host: 'localhost:5173', origin, 'content-type': 'application/json' }
  const response = {}
  await handler(req, {
    writeHead(code) {
      response.code = code
    },
    end(b) {
      response.data = JSON.parse(b)
    },
  })
  return response
}
const question = {
  incident: 1,
  question: 'What can I inspect?',
  actions: [{ action: 'my-private-string', result: 'error' }],
}
test('mentor accepts local questions and strips free-form commands', async () => {
  const handler = mentorHandler({
    model: 'fake-model',
    apiKey: 'test-only',
    request: async (url, init) => {
      assert.equal(url.includes('test-only'), false)
      assert.equal(init.body.includes('my-private-string'), false)
      assert.equal(init.headers['x-goog-api-key'], 'test-only')
      return Response.json({ candidates: [{ content: { parts: [{ text: 'Check the listener.' }] } }] })
    },
  })
  assert.deepEqual(await simulate(handler, question), { code: 200, data: { answer: 'Check the listener.' } })
  assert.equal((await simulate(handler, question, 'https://unrelated.invalid')).code, 403)
  assert.equal((await simulate(handler, { incident: 55, question: 'hello' })).code, 400)
})
test('mentor handles missing setup and upstream failures without exposing details', async () => {
  assert.equal((await simulate(mentorHandler({}), question)).code, 503)
  const fail = mentorHandler({
    apiKey: 'test-only',
    model: 'fake',
    request: async () => {
      throw new Error('sensitive')
    },
  })
  assert.deepEqual(await simulate(fail, question), { code: 502, data: { error: 'Local hints available' } })
})

/*
 * Learning Studio, coding exercises: Python in the learner's browser (Pyodide), in this Web Worker.
 * Started only by a coding lesson (src/lib/lms-coding-runtime.ts). Nothing runs on our server.
 *
 * Messages in:   { type: 'load', indexURL, runner }          download Python once, define the runner
 *                { type: 'run',  id, payload }                run the tests      -> { type: 'result', id, json }
 *                { type: 'live', id, payload, provider, key } "Try it live"      -> { type: 'live-result', id, json }
 * Messages out:  { type: 'ready' } | { type: 'load-error', message } | { type: 'run-error', id, message }
 *
 * A run that never ends cannot be interrupted from inside: the page terminates this worker after a time limit
 * and starts a new one. The learner's key lives only in `liveKey` while one live run lasts, and is never logged.
 */
'use strict'
importScripts('/lms/coding-live.js')

var pyodide = null
var liveKey = null
var liveProvider = null
var PYODIDE_CDN = /^https:\/\/cdn\.jsdelivr\.net\/pyodide\/v\d+\.\d+\.\d+\/full\/$/

// Called from Python (gennoor_live.chat): body is JSON text; answers JSON text.
self.gennoorLiveCall = function (body) {
  return JSON.stringify(self.GennoorLive.call({ provider: liveProvider, key: liveKey, body: String(body), timeoutMs: 45000 }))
}

function quiet() {}

async function load(indexURL, runner) {
  if (pyodide) return
  if (!PYODIDE_CDN.test(String(indexURL))) throw new Error('Unexpected Python address')
  importScripts(indexURL + 'pyodide.js')
  // stdout/stderr go nowhere: the runner captures what the code prints, and nothing reaches the console.
  pyodide = await self.loadPyodide({ indexURL: indexURL, stdout: quiet, stderr: quiet })
  pyodide.setStdin({ error: true })
  pyodide.runPython(runner)
}

function call(fnName, payload) {
  var fn = pyodide.globals.get(fnName)
  try {
    return fn(JSON.stringify(payload))
  } finally {
    fn.destroy()
  }
}

self.onmessage = async function (e) {
  var m = e.data || {}
  if (m.type === 'load') {
    try {
      await load(m.indexURL, m.runner)
      self.postMessage({ type: 'ready' })
    } catch (err) {
      self.postMessage({ type: 'load-error', message: String((err && err.message) || err).slice(0, 300) })
    }
    return
  }
  if (!pyodide) {
    self.postMessage({ type: 'run-error', id: m.id, message: 'Python is not loaded yet.' })
    return
  }
  if (m.type === 'run') {
    try {
      self.postMessage({ type: 'result', id: m.id, json: call('_gennoor_run', m.payload) })
    } catch (err) {
      self.postMessage({ type: 'run-error', id: m.id, message: String((err && err.message) || err).slice(0, 2000) })
    }
    return
  }
  if (m.type === 'live') {
    liveKey = typeof m.key === 'string' ? m.key : null
    liveProvider = typeof m.provider === 'string' ? m.provider : null
    try {
      self.postMessage({ type: 'live-result', id: m.id, json: call('_gennoor_live', m.payload) })
    } catch (err) {
      self.postMessage({ type: 'run-error', id: m.id, message: String((err && err.message) || err).slice(0, 2000) })
    } finally {
      liveKey = null
      liveProvider = null
    }
  }
}

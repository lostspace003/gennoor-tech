/*
 * Learning Studio, coding exercises: the one real model call of "Try it live".
 * Runs inside the coding worker (public/lms/coding-worker.js), with the learner's own key, straight from the
 * browser to the provider. Our server never sees the key. Nothing here logs anything.
 *
 * The providers a live block may name are fixed here; src/lib/lms-coding.ts (LIVE_PROVIDERS) lists the same
 * names, and scripts/coding-check.ts checks that the two agree.
 * Plain script, no build step: the worker loads it with importScripts, the checks with require().
 */
;(function (root) {
  'use strict'

  var PROVIDERS = {
    openai: { label: 'OpenAI', endpoint: 'https://api.openai.com/v1/chat/completions' },
  }

  // A provider's error text can carry part of a key ("Incorrect API key provided: sk-ab***yz"): never pass that on.
  function scrub(text) {
    return String(text || '').replace(/sk-[A-Za-z0-9_*.-]+/g, '[key]').replace(/Bearer\s+\S+/gi, 'Bearer [key]').slice(0, 300)
  }

  function providerMessage(text) {
    try {
      var j = JSON.parse(text)
      return scrub((j && j.error && (j.error.message || j.error.code)) || '')
    } catch {
      return ''
    }
  }

  /** status + body of the provider's answer -> { ok, text } or { ok: false, kind, message } (plain words) */
  function classify(provider, status, body, model) {
    var p = PROVIDERS[provider] || { label: 'The provider' }
    var name = p.label
    if (status === 0) {
      return { ok: false, kind: 'network', message: 'Could not reach ' + name + '. Check your internet connection. A company network, a VPN or a browser extension can also block the call (CORS).' }
    }
    if (status >= 200 && status < 300) {
      try {
        var j = JSON.parse(body)
        var choice = j && j.choices && j.choices[0]
        var text = choice && choice.message && choice.message.content
        if (typeof text !== 'string') return { ok: false, kind: 'format', message: name + ' answered, but without a text reply.' }
        var u = (j && j.usage) || {}
        return {
          ok: true,
          text: text,
          finish_reason: String((choice && choice.finish_reason) || ''),
          usage: { prompt_tokens: Number(u.prompt_tokens) || 0, completion_tokens: Number(u.completion_tokens) || 0 },
        }
      } catch {
        return { ok: false, kind: 'format', message: name + ' answered with something that is not JSON.' }
      }
    }
    if (status === 401) return { ok: false, kind: 'key', message: name + ' did not accept the key. Check that you pasted the whole key and that it is still active.' }
    if (status === 403) return { ok: false, kind: 'forbidden', message: name + ' refused the call for this key (project, organisation or region settings). ' + providerMessage(body) }
    if (status === 404) return { ok: false, kind: 'model', message: name + ' does not offer the model "' + scrub(model) + '" to this key.' }
    if (status === 429) return { ok: false, kind: 'rate', message: name + ' says too many requests, or no credit left on the account. Wait a minute and try again, or check your plan. ' + providerMessage(body) }
    if (status === 408 || status === 504) return { ok: false, kind: 'timeout', message: name + ' took too long to answer. Try again.' }
    if (status >= 500) return { ok: false, kind: 'provider', message: name + ' had a problem on its side (' + status + '). Try again in a minute.' }
    return { ok: false, kind: 'request', message: name + ' refused the request (' + status + '). ' + providerMessage(body) }
  }

  /**
   * One synchronous call (a worker may block; the Python of the exercise expects a plain return value).
   * opts: { provider, key, body (JSON text, includes "model"), timeoutMs, XHR (tests pass a fake) }
   */
  function call(opts) {
    var p = PROVIDERS[opts.provider]
    if (!p) return { ok: false, kind: 'provider', message: 'This exercise names a provider the site does not call.' }
    if (!opts.key) return { ok: false, kind: 'key', message: 'Paste your API key first.' }
    var model = ''
    try { model = JSON.parse(opts.body).model || '' } catch { /* the provider will say */ }
    var X = opts.XHR || root.XMLHttpRequest
    var xhr = new X()
    try {
      xhr.open('POST', p.endpoint, false)
      xhr.timeout = opts.timeoutMs || 45000
      xhr.setRequestHeader('Content-Type', 'application/json')
      xhr.setRequestHeader('Authorization', 'Bearer ' + opts.key)
      xhr.send(opts.body)
    } catch (e) {
      if (e && e.name === 'TimeoutError') return { ok: false, kind: 'timeout', message: p.label + ' took too long to answer. Try again.' }
      return classify(opts.provider, 0, '', model)
    }
    return classify(opts.provider, xhr.status, xhr.responseText, model)
  }

  var api = { PROVIDERS: PROVIDERS, classify: classify, call: call, scrub: scrub }
  root.GennoorLive = api
  if (typeof module !== 'undefined' && module.exports) module.exports = api
})(typeof self !== 'undefined' ? self : globalThis)

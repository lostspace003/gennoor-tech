'use client'

import { useEffect, useRef } from 'react'

/**
 * The code editor of a coding exercise: CodeMirror 6 with Python highlighting, in the site's light paper look.
 * CodeMirror is loaded here, on demand, so its code reaches only people who open a coding lesson.
 * Keyboard: Tab indents; Esc then Tab leaves the editor (CodeMirror's own rule); Ctrl or Cmd + Enter runs the tests.
 * To put new text in (Reset, Show solution), the parent gives the editor a new `key`.
 */
export default function CodeEditor({
  initial,
  onChange,
  onRun,
  label,
  readOnly = false,
}: {
  initial: string
  onChange?: (text: string) => void
  onRun?: () => void
  label: string
  readOnly?: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const changeRef = useRef(onChange)
  const runRef = useRef(onRun)
  changeRef.current = onChange
  runRef.current = onRun

  useEffect(() => {
    let view: { destroy: () => void } | null = null
    let cancelled = false
    ;(async () => {
      const [{ EditorState }, v, cmd, lang, { python }] = await Promise.all([
        import('@codemirror/state'),
        import('@codemirror/view'),
        import('@codemirror/commands'),
        import('@codemirror/language'),
        import('@codemirror/lang-python'),
      ])
      if (cancelled || !host.current) return
      const theme = v.EditorView.theme({
        '&': { fontSize: '13.5px', backgroundColor: 'rgb(var(--raised))', color: 'rgb(var(--gray-900))', borderRadius: '12px' },
        '&.cm-focused': { outline: '2px solid rgb(var(--primary-600))', outlineOffset: '1px' },
        '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.6', minHeight: '260px', maxHeight: '560px' },
        '.cm-content': { caretColor: 'rgb(var(--gray-900))', padding: '10px 0' },
        '.cm-gutters': { backgroundColor: 'rgb(var(--gray-50))', color: 'rgb(var(--gray-400))', border: 'none', borderRight: '1px solid rgb(var(--gray-200))', borderRadius: '12px 0 0 12px' },
        '.cm-activeLine': { backgroundColor: 'rgb(var(--primary-50) / 0.55)' },
        '.cm-activeLineGutter': { backgroundColor: 'rgb(var(--primary-50))', color: 'rgb(var(--gray-600))' },
        '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgb(var(--primary-100))' },
      })
      const extensions = [
        v.lineNumbers(),
        v.highlightActiveLine(),
        v.highlightActiveLineGutter(),
        v.drawSelection(),
        cmd.history(),
        lang.indentOnInput(),
        lang.bracketMatching(),
        lang.syntaxHighlighting(lang.defaultHighlightStyle, { fallback: true }),
        python(),
        theme,
        EditorState.tabSize.of(4),
        lang.indentUnit.of('    '),
        v.EditorView.contentAttributes.of({ 'aria-label': label }),
        v.keymap.of([
          { key: 'Mod-Enter', run: () => { runRef.current?.(); return true } },
          cmd.indentWithTab,
          ...cmd.defaultKeymap,
          ...cmd.historyKeymap,
        ]),
        v.EditorView.updateListener.of(u => { if (u.docChanged) changeRef.current?.(u.state.doc.toString()) }),
        ...(readOnly ? [EditorState.readOnly.of(true), v.EditorView.editable.of(false)] : []),
      ]
      view = new v.EditorView({ parent: host.current, state: EditorState.create({ doc: initial, extensions }) })
    })()
    return () => { cancelled = true; view?.destroy() }
    // a new text comes with a new key; label and readOnly do not change during a lesson
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={host} className="rounded-xl border border-gray-200 overflow-hidden min-h-[260px] bg-raised" />
}

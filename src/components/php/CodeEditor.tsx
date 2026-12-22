"use client";
/** The code editor (CodeMirror), loaded only when a reader starts editing. */
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { css, html, php } from "./languages";
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { useEffect, useRef } from "react";

const theme = EditorView.theme({
  "&": { color: "var(--code-fg)", backgroundColor: "transparent", fontSize: "0.875rem" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.6" },
  ".cm-content": { padding: "0.875rem 0", caretColor: "var(--accent)" },
  ".cm-line": { padding: "0 1rem 0 0.75rem" },
  ".cm-gutters": { backgroundColor: "transparent", color: "var(--fg-subtle)", border: "0" },
  ".cm-lineNumbers .cm-gutterElement": { minWidth: "2.75rem", padding: "0 0.5rem 0 0" },
  ".cm-activeLine": { backgroundColor: "var(--bg-sunken)" },
  ".cm-cursor": { borderLeftColor: "var(--accent)", borderLeftWidth: "2px" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "var(--accent-soft) !important" },
  ".cm-matchingBracket": { backgroundColor: "var(--accent-soft)", outline: "0" },
});

const colors = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword, t.definitionKeyword, t.processingInstruction], color: "var(--code-keyword)" },
  { tag: [t.string, t.special(t.string), t.attributeValue], color: "var(--code-string)" },
  { tag: [t.number, t.bool, t.null, t.atom, t.constant(t.name), t.attributeName], color: "var(--code-constant)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.className, t.typeName], color: "var(--code-function)" },
  { tag: [t.tagName], color: "var(--code-tag)" },
  { tag: [t.comment, t.meta], color: "var(--code-comment)" },
  { tag: [t.operator, t.compareOperator, t.arithmeticOperator, t.logicOperator], color: "var(--code-keyword)" },
]);

export type CodeEditorProps = {
  value: string;
  lang: string;
  label: string;
  readOnly?: boolean;
  onChange: (value: string) => void;
  onRun: () => void;
  /** Where to put the cursor on mount: a click position or a line. */
  at?: { x: number; y: number } | { line: number };
};

export default function CodeEditor({ value, lang, label, readOnly, onChange, onRun, at }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const handlers = useRef({ onChange, onRun });
  useEffect(() => {
    handlers.current = { onChange, onRun };
  });

  useEffect(() => {
    const language = lang === "css" ? css() : lang === "html" ? html() : php();
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(),
          language, indentUnit.of("    "), syntaxHighlighting(colors), theme,
          EditorView.contentAttributes.of({ "aria-label": label, autocapitalize: "off", spellcheck: "false" }),
          EditorState.readOnly.of(!!readOnly),
          keymap.of([
            { key: "Mod-Enter", run: () => (handlers.current.onRun(), true) },
            // Escape first, then Tab leaves the editor: keyboard users are not trapped.
            ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab,
          ]),
          EditorView.updateListener.of((u) => u.docChanged && handlers.current.onChange(u.state.doc.toString())),
        ],
      }),
    });
    view.current = v;
    if (at && "line" in at) {
      const line = v.state.doc.line(Math.min(at.line, v.state.doc.lines));
      v.dispatch({ selection: { anchor: line.to }, scrollIntoView: true });
    } else if (at) {
      const pos = v.posAtCoords(at);
      if (pos !== null) v.dispatch({ selection: { anchor: pos } });
    }
    if (!readOnly) v.contentDOM.focus({ preventScroll: true });
    return () => v.destroy();
    // The editor owns the text after mounting; a new file or a reset remounts it by key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={host} data-php-editor />;
}

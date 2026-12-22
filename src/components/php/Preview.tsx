"use client";
/**
 * The page a sandbox returns, in an isolated frame (no access to Clar, its
 * storage or cookies). Links and forms inside it do not leave the frame: they
 * come back as requests for the simulated server.
 */
import { useEffect, useRef, useState } from "react";
import { resolveUrl, type HttpRequest } from "@/php/browser";
import type { FileMap } from "@/php/types";

/** Neutral page defaults with zero specificity: any CSS in the page wins. */
const BASE_CSS =
  ":where(html){color-scheme:light}:where(body){margin:1rem;font:16px/1.5 system-ui,sans-serif;color:#1d1d1f;white-space:normal}" +
  ":where(input,select,textarea,button){font:inherit;padding:.3rem .55rem;max-width:100%;box-sizing:border-box}:where(input[type=radio],input[type=checkbox]){padding:0}" +
  ":where(table){border-collapse:collapse}:where(td,th){border:1px solid #d2d2d7;padding:.3rem .6rem;text-align:left}:where(pre){overflow-x:auto}";

/** Runs inside the frame: reports size, clicks and submits. */
const BRIDGE = `(function(){
var send=function(m){parent.postMessage(Object.assign({clar:1},m),"*")};
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a||e.defaultPrevented)return;var h=a.getAttribute("href");if(h[0]==="#")return;e.preventDefault();send({url:h})});
document.addEventListener("submit",function(e){if(e.defaultPrevented)return;e.preventDefault();var f=e.target,s=e.submitter,d=new FormData(f,s||undefined),p=[];d.forEach(function(v,k){p.push([k,typeof v==="string"?v:v.name])});
send({url:(s&&s.getAttribute("formaction"))||f.getAttribute("action")||"",method:((s&&s.getAttribute("formmethod"))||f.getAttribute("method")||"get").toUpperCase(),form:p})});
var h=function(){send({height:Math.ceil(document.documentElement.getBoundingClientRect().height)})};
new ResizeObserver(h).observe(document.documentElement);h();
})();`;

/** Stylesheets of the project are inlined; the frame has no server to ask. */
function inlineStyles(html: string, files: FileMap, url: string, root: string) {
  return html.replace(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/gi, (tag) => {
    const href = /href=["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href) return tag;
    const file = files[`${root ? `${root}/` : ""}${resolveUrl(url, href).slice(1).split("?")[0]}`];
    return file === undefined ? tag : `<style>${file}</style>`;
  });
}

export function Preview({ html, url, files, root, title, onNavigate }: { html: string; url: string; files: FileMap; root: string; title: string; onNavigate: (r: HttpRequest) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(120);
  const navigate = useRef(onNavigate);
  useEffect(() => {
    navigate.current = onNavigate;
  });

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || !e.data?.clar) return;
      const m = e.data as { height?: number; url?: string; method?: string; form?: [string, string][] };
      if (typeof m.height === "number") return setHeight(Math.min(560, Math.max(96, m.height)));
      if (typeof m.url !== "string") return;
      if (/^[a-z][a-z0-9+.-]*:/i.test(m.url) && !m.url.startsWith("http://localhost:8000")) return; // outside the sandbox
      const target = resolveUrl(url, m.url || url);
      if (m.method === "POST") navigate.current({ method: "POST", url: target, form: m.form });
      else if (m.form) navigate.current({ url: `${target.split("?")[0]}?${new URLSearchParams(m.form)}` });
      else navigate.current({ url: target });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [url]);

  const doctype = /^\s*<!doctype[^>]*>/i.exec(html)?.[0] ?? "<!doctype html>";
  const srcDoc = `${doctype}<style>${BASE_CSS}</style>${inlineStyles(html.slice(html.startsWith(doctype) ? doctype.length : 0), files, url, root)}<script>${BRIDGE}</script>`;
  return (
    <iframe
      ref={frame}
      title={title}
      srcDoc={srcDoc}
      // No allow-same-origin: whatever the page runs stays in an anonymous origin.
      sandbox="allow-scripts allow-forms"
      style={{ height, colorScheme: "light" }}
      className="block w-full bg-white"
    />
  );
}

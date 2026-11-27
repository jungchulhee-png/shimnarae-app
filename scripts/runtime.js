// 쉼,나래 앱 런타임: 디자인 파일(Main.dc.html)의 템플릿 문법을 그대로 해석해 화면을 그립니다.
// 지원 문법: {{ 경로 }}, <sc-if value>, <sc-for list as>, onClick/onChange 등 이벤트 속성.
import { h, render } from './vendor/preact.module.js';

const HOLE_ONLY = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
const SKIP_ATTR = /^hint-/;

function literal(p) {
  if (p === 'true') return true;
  if (p === 'false') return false;
  if (p === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(p)) return Number(p);
  if (/^(['"]).*\1$/.test(p)) return p.slice(1, -1);
  return undefined;
}

function resolve(path, scopes) {
  const lit = literal(path);
  if (lit !== undefined || path === 'null') return lit;
  const parts = path.split('.');
  let base;
  for (let i = scopes.length - 1; i >= 0; i--) {
    if (scopes[i] && parts[0] in scopes[i]) { base = scopes[i][parts[0]]; break; }
  }
  for (let j = 1; j < parts.length && base != null; j++) base = base[parts[j]];
  return base;
}

function interpolate(str, scopes) {
  return str.replace(HOLE, (_, p) => {
    const v = resolve(p, scopes);
    return v == null ? '' : String(v);
  });
}

function attrValue(raw, scopes) {
  const m = raw.match(HOLE_ONLY);
  if (m) return resolve(m[1], scopes);
  if (raw.indexOf('{{') !== -1) return interpolate(raw, scopes);
  return raw;
}

function children(node, scopes) {
  const out = [];
  node.childNodes.forEach((c) => {
    if (c.nodeType === 3) {
      const t = c.nodeValue;
      out.push(t.indexOf('{{') !== -1 ? interpolate(t, scopes) : t);
    } else if (c.nodeType === 1) {
      const v = element(c, scopes);
      if (Array.isArray(v)) out.push(...v); else if (v != null) out.push(v);
    }
  });
  return out;
}

function element(el, scopes) {
  const tag = el.localName;
  if (tag === 'sc-if') {
    const v = attrValue(el.getAttribute('value') || '', scopes);
    return v ? children(el, scopes) : null;
  }
  if (tag === 'sc-for') {
    const list = attrValue(el.getAttribute('list') || '', scopes) || [];
    const as = el.getAttribute('as') || 'item';
    const out = [];
    list.forEach((item, i) => out.push(...children(el, scopes.concat([{ [as]: item, $index: i }]))));
    return out;
  }
  const props = {};
  for (const a of Array.from(el.attributes)) {
    let name = a.name;
    if (SKIP_ATTR.test(name)) continue;
    const val = attrValue(a.value, scopes);
    if (name.startsWith('on')) {
      if (typeof val !== 'function') continue;
      if (name === 'onchange' && (tag === 'textarea' || tag === 'input')) name = 'oninput';
      props[name] = val;
      continue;
    }
    if (name.startsWith('aria-') && typeof val === 'boolean') { props[name] = String(val); continue; }
    if (val === undefined || val === null || val === false) continue;
    props[name] = val;
  }
  return h(tag, props, ...(tag === 'textarea' ? [] : children(el, scopes)));
}

export class DCLogic {
  constructor(props) { this.props = props || {}; this.state = {}; }
  setState(update) {
    const patch = typeof update === 'function' ? update(this.state, this.props) : update;
    this.state = Object.assign({}, this.state, patch);
    if (this.__schedule) this.__schedule();
  }
  forceUpdate() { if (this.__draw) this.__draw(); }
}

export function boot(templateHtml, Component, mountEl) {
  const tpl = document.createElement('template');
  tpl.innerHTML = templateHtml;
  const root = tpl.content;
  const inst = new Component({});
  let queued = false;
  const draw = () => {
    const vals = inst.renderVals();
    render(h('div', { style: 'display: contents' }, ...children(root, [vals])), mountEl);
  };
  inst.__draw = draw;
  inst.__schedule = () => {
    if (queued) return;
    queued = true;
    Promise.resolve().then(() => { queued = false; draw(); });
  };
  draw();
  if (inst.componentDidMount) inst.componentDidMount();
  window.addEventListener('pagehide', () => { if (inst.componentWillUnmount) inst.componentWillUnmount(); });
  return inst;
}

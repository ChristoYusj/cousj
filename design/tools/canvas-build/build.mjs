// CoUSJ canvas build (Step 0).
//   node build.mjs            -> design/canvas/project/<Name>.dc.html from design/canvas-src/<Name>.src.html
//   node build.mjs --preview  -> also <scratch>/preview/<Name>.html for local review (assets as local files,
//                                templates expanded in the page), rendered with headless Chrome by shotf.sh
// Sources use two shorthands, both resolved here so the published boards are plain .dc.html:
//   <i-con name="home-outline" size="24" color="#007A74" [label="Home"]></i-con>  -> inline Material Design Icon
//   src="asset:hero-commute"                                                         -> src="/_blob/<id>"
import { homedir } from 'node:os';
import * as mdi from '@mdi/js';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const UI = join(here, '..', '..', '..');                 // ui-design/
const SRC = join(UI, 'design', 'canvas-src');
const OUT = join(UI, 'design', 'canvas', 'project');
const SCRATCH = process.env.COUSJ_SCRATCH ||
  `${homedir().replace(/\\/g, '/')}/AppData/Local/cousj-design`;
const preview = process.argv.includes('--preview');
// --only Name1,Name2 builds just those boards (parallel workers never rewrite each other's files)
const onlyArg = process.argv.indexOf('--only');
const only = onlyArg > -1 ? new Set(process.argv[onlyArg + 1].split(',')) : null;
// assets.json plus one fragment per board in canvas-src/assets.d/*.json (so parallel work never edits one file).
// A fragment's id may be "pending-<name>" until the file is uploaded; previews still resolve it to the local file.
const assets = { ...JSON.parse(readFileSync(join(SRC, 'assets.json'), 'utf8')).assets };
const FRAG = join(SRC, 'assets.d');
if (existsSync(FRAG)) for (const f of readdirSync(FRAG).filter((n) => n.endsWith('.json'))) {
  const extra = JSON.parse(readFileSync(join(FRAG, f), 'utf8')).assets || {};
  for (const [k, v] of Object.entries(extra)) {
    if (assets[k] && assets[k].id !== v.id) throw new Error(`asset "${k}" defined twice (assets.d/${f})`);
    assets[k] = v;
  }
}

const camel = (n) => 'mdi' + n.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('');
const attrs = (s) => Object.fromEntries([...s.matchAll(/([a-z-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const errors = [];

function icon(tag) {
  const a = attrs(tag);
  const d = mdi[camel(a.name || '')];
  if (!d) { errors.push(`unknown icon "${a.name}"`); return tag; }
  const size = a.size || '24';
  const color = a.color || 'currentColor';
  const extra = a.style ? `; ${a.style}` : '';
  const a11y = a.label ? `role="img" aria-label="${a.label}"` : 'aria-hidden="true"';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" ${a11y} style="display: block; flex-shrink: 0${extra}"><path d="${d}" fill="${color}"></path></svg>`;
}

function build(text) {
  let out = text.replace(/<i-con\b[^>]*><\/i-con>/g, icon);
  out = out.replace(/asset:([a-z0-9-]+)/g, (m, name) => {
    if (!assets[name]) { errors.push(`unknown asset "${name}"`); return m; }
    return `/_blob/${assets[name].id}`;
  });
  // "@mdi:name" inside the logic script -> the icon's path string, for data-driven boards (<path d="{{item.icon}}">)
  out = out.replace(/"@mdi:([a-z0-9-]+)"/g, (m, n) => {
    const d = mdi[camel(n)];
    if (!d) { errors.push(`unknown icon "${n}"`); return m; }
    return JSON.stringify(d);
  });
  if (/<i-con\b/.test(out)) errors.push('an <i-con> tag was not closed as <i-con ...></i-con>');
  return out;
}

const EXPANDER = `<script>
(function(){
  var src=document.querySelector('script[data-dc-script]'); if(!src) return;
  var DCLogic=function(){this.props={};this.state={};}; DCLogic.prototype.setState=function(){};
  var Component=new Function('DCLogic', src.textContent+'\\nreturn Component;')(DCLogic);
  var vals=new Component().renderVals();
  function get(ctx,p){p=p.trim(); if(p==='true')return true; if(p==='false')return false; return p.split('.').reduce(function(o,k){return o==null?undefined:o[k];},ctx);}
  function interp(s,ctx){return s.replace(/\\{\\{([^}]+)\\}\\}/g,function(_,p){var v=get(ctx,p);return v==null?'':String(v);});}
  function expand(node,ctx){
    if(node.nodeType===3){node.textContent=interp(node.textContent,ctx);return [node];}
    if(node.nodeType!==1)return [node];
    var tag=node.tagName.toLowerCase(), out=[];
    if(tag==='sc-for'){var list=get(ctx,node.getAttribute('list').replace(/[{}]/g,''))||[], as=node.getAttribute('as');
      list.forEach(function(item,i){[].slice.call(node.childNodes).forEach(function(ch){var c={};for(var k in ctx)c[k]=ctx[k];c[as]=item;c.$index=i;out.push.apply(out,expand(ch.cloneNode(true),c));});});return out;}
    if(tag==='sc-if'){if(!get(ctx,node.getAttribute('value').replace(/[{}]/g,'')))return [];
      [].slice.call(node.childNodes).forEach(function(ch){out.push.apply(out,expand(ch.cloneNode(true),ctx));});return out;}
    [].slice.call(node.attributes).forEach(function(a){if(a.value.indexOf('{{')>=0)node.setAttribute(a.name,interp(a.value,ctx));});
    var kids=[].slice.call(node.childNodes); kids.forEach(function(k){node.removeChild(k);});
    kids.forEach(function(k){expand(k,ctx).forEach(function(n){node.appendChild(n);});}); return [node];
  }
  var root=document.querySelector('x-dc'); [].slice.call(root.children).forEach(function(c){ if(c.tagName.toLowerCase()!=='helmet') expand(c,vals); });
})();
// measurement for the review: the board root's set height vs its natural content height
(document.fonts ? document.fonts.ready : Promise.resolve()).then(function(){
  var b=document.querySelector('x-dc > div'); if(!b) return;
  var set=b.getBoundingClientRect().height, h=b.style.height; b.style.height='auto';
  var nat=b.getBoundingClientRect().height; b.style.height=h;
  var over=[]; var r=b.getBoundingClientRect();
  b.querySelectorAll('*').forEach(function(el){ var q=el.getBoundingClientRect(); if(q.width && q.right>r.right+0.5) over.push((el.textContent||'').trim().slice(0,30)); if(el.scrollWidth>el.clientWidth+1 && el.clientWidth>0 && getComputedStyle(el).overflow!=='visible') over.push('scroll:'+(el.textContent||'').trim().slice(0,30)); });
  document.body.setAttribute('data-measure', JSON.stringify({set:Math.round(set), natural:Math.round(nat), pastRight:over.slice(0,5)}));
});
</script>`;

mkdirSync(OUT, { recursive: true });
if (preview) mkdirSync(join(SCRATCH, 'preview'), { recursive: true });
const built = [];
for (const f of readdirSync(SRC).filter((n) => n.endsWith('.src.html'))) {
  const name = f.replace(/\.src\.html$/, '');
  if (only && !only.has(name)) continue;
  const html = build(readFileSync(join(SRC, f), 'utf8'));
  writeFileSync(join(OUT, `${name}.dc.html`), html);
  built.push(name);
  if (preview) {
    let p = html;
    for (const [, a] of Object.entries(assets)) {
      const local = a.file.startsWith('SCRATCH/') ? `${SCRATCH}/upload/${a.file.slice(8)}` : `${UI.replace(/\\/g, '/')}/${a.file}`;
      p = p.split(`/_blob/${a.id}`).join(`file:///${local}`);
    }
    p = p.replace('<script src="./support.js"></script>', '').replace('</body>', `${EXPANDER}\n</body>`);
    writeFileSync(join(SCRATCH, 'preview', `${name}.html`), p);
  }
}
if (errors.length) { console.error('BUILD FAILED:\n- ' + [...new Set(errors)].join('\n- ')); process.exit(1); }
console.log(`built ${built.length}: ${built.join(', ')}${preview ? ' (+ previews)' : ''}`);

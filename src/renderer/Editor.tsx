import React, { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { StreamLanguage } from '@codemirror/language';
import { EditorView, Decoration, ViewPlugin, WidgetType } from '@codemirror/view';
import { search, openSearchPanel } from '@codemirror/search';
import{actionIcon}from'./SpellIcon';
import{FALLBACK_ARTWORK}from'../core/artwork-fallback.mjs';
import{ItemModeContext,ArtworkClassContext}from'./ArtworkContext';
import{CLASS_IDS}from'../core/loot-filter.mjs';
import { Search, Copy, Maximize2, Minimize2 } from 'lucide-react';

class ActionWidget extends WidgetType{constructor(readonly action:string,readonly ptr:boolean,readonly characterClass:string){super();}eq(other:ActionWidget){return other.action===this.action&&other.ptr===this.ptr&&other.characterClass===this.characterClass;}toDOM(){const span=document.createElement('span'),img=document.createElement('img');span.className='apl-icon';span.title=prettyAction(this.action)+' — no spell artwork';span.dataset.artwork='fallback';img.src=FALLBACK_ARTWORK;img.alt='';span.append(img);actionIcon(undefined,this.action,this.ptr,this.characterClass).then(src=>{if(src&&span.isConnected){img.src=src;span.dataset.artwork='resolved';span.title=prettyAction(this.action);}});img.onerror=()=>{if(span.dataset.artwork==='fallback')return;span.dataset.artwork='fallback';img.src=FALLBACK_ARTWORK;};return span;}ignoreEvent(){return true;}}

function prettyAction(name:string){return name.replaceAll('_',' ');}
const actionDecorations=(view:EditorView,ptr:boolean,characterClass:string)=>{const ranges:any[]=[];let activeClass=characterClass;for(let n=1;n<=view.state.doc.lines;n++){const line=view.state.doc.line(n),actor=line.text.match(/^\s*([a-z]+)\s*=/);if(actor&&Object.hasOwn(CLASS_IDS,actor[1]))activeClass=actor[1];const m=line.text.match(/^\s*actions(?:\.[\w]+)?\+?=\s*\/?([a-z_][\w]*)/);if(m)ranges.push(Decoration.widget({widget:new ActionWidget(m[1],ptr,activeClass),side:-1}).range(line.from));}return Decoration.set(ranges);};
const actionIcons=(ptr:boolean,characterClass:string)=>ViewPlugin.fromClass(class{decorations:any;constructor(view:EditorView){this.decorations=actionDecorations(view,ptr,characterClass);}update(update:any){if(update.docChanged)this.decorations=actionDecorations(update.view,ptr,characterClass);}},{decorations:v=>v.decorations});

const simcLanguage = StreamLanguage.define({
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match(/^#.*/)) return 'comment';
    if (stream.match(/^"[^"\n]*"/)) return 'string';
    if (stream.match(/^(?:warrior|mage|warlock|rogue|priest|druid|deathknight|demonhunter|evoker|hunter|paladin|monk|shaman)(?==)/)) return 'typeName';
    if (stream.match(/^[\w.]+(?=\+?=)/)) return 'propertyName';
    if (stream.match(/^\d+(?:\.\d+)?/)) return 'number';
    if (stream.match(/^[=+<>!&|/*]/)) return 'operator';
    stream.next(); return null;
  },
});
const editorTheme = EditorView.theme({
  '&': { backgroundColor: '#0d131c', color: '#cbd6e5', fontSize: '12px' },
  '.cm-content': { fontFamily: "'Cascadia Code', 'Consolas', monospace", caretColor: '#54ddcd', padding: '16px 0' },
  '.cm-gutters': { backgroundColor: '#0d131c', color: '#4e6076', border: 'none', paddingRight: '8px' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#ffffff04' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: '#2d627e55' },
  '.cm-cursor': { borderLeftColor: '#54ddcd' },
  '.cm-searchMatch': { backgroundColor: '#cfa44b50' },
  '.cm-panels': { backgroundColor: '#18222e', color: '#d2deeb' },
  '.cm-textfield': { backgroundColor: '#0d131c', color: '#e9eff8', border: '1px solid #33445a' },
  '.cm-button': { background: '#26364b', color: '#e9eff8', border: '1px solid #33445a' },
  '.cm-error-line': { backgroundColor: '#ed657524', borderLeft: '2px solid #ed6575' },
}, { dark: true });

export function SimcEditor({ value, onChange, height = '420px', readOnly = false, errorLine }: { value: string; onChange?: (value: string) => void; height?: string; readOnly?: boolean; errorLine?: number }) {
  const contextPtr=React.useContext(ItemModeContext),characterClass=React.useContext(ArtworkClassContext),mode=[...value.matchAll(/^\s*ptr\s*=\s*([01])(?:\s*#.*)?\s*$/gm)].at(-1),ptr=mode?mode[1]==='1':contextPtr;
  const[expanded,setExpanded]=React.useState(false),[copyState,setCopyState]=React.useState('Copy');
  const viewRef = React.useRef<EditorView | null>(null);
  const counts = useMemo(()=>{
    if(readOnly) return null;
    const profiles = new Set<string>();
    let copies=0, iterations='';
    for (const line of value.split(/\r?\n/)) {
      const match=line.match(/^\s*(copy|iterations|profileset\.(?:"[^"]+"|[^=+]+?))\s*\+?=\s*([^#]+)/i);
      if(!match) continue;
      const key=match[1].toLowerCase();
      if(key==='copy') copies++;
      else if(key==='iterations') iterations=match[2].trim();
      else profiles.add(match[1].slice(11).replace(/^"|"$/g,''));
    }
    return {copies,iterations,profiles:profiles.size};
  },[value,readOnly]);
  const extensions = useMemo(() => {
    const list: any[] = [simcLanguage, editorTheme, EditorView.contentAttributes.of({'aria-label':readOnly?'Recorded SimulationCraft input':'SimulationCraft script'}), actionIcons(ptr,characterClass), search({ top: true }), EditorView.lineWrapping];
    if (errorLine) list.push(ViewPlugin.fromClass(class {
      decorations: any;
      constructor(view: EditorView) {
        const line = Math.min(Math.max(1, errorLine), view.state.doc.lines);
        this.decorations = Decoration.set([Decoration.line({ class: 'cm-error-line' }).range(view.state.doc.line(line).from)]);
      }
    }, { decorations: instance => instance.decorations }));
    return list;
  }, [errorLine,ptr,characterClass,readOnly]);
  return <div className={`code-editor ${expanded?'editor-expanded':''}`}>
    {counts&&<div className="script-counts">
      <span>Iterations · {counts.iterations||'Engine default'}</span>
      <span>Copies · {counts.copies}</span><span>Profilesets · {counts.profiles}</span>
    </div>}
    <div className="editor-toolbar">{errorLine&&<button className="text-button" onClick={()=>{
      const view=viewRef.current;
      if(!view) return;
      const line=view.state.doc.line(Math.min(view.state.doc.lines,errorLine));
      view.dispatch({selection:{anchor:line.from},scrollIntoView:true});
      view.focus();
    }}>Go to error · line {errorLine}</button>}<span><span className="code-dot" /> SimulationCraft <span className="muted">· .simc</span></span><div className="button-group"><button className="text-button" onClick={async()=>{try{await navigator.clipboard.writeText(value);setCopyState('Copied');}catch{setCopyState('Copy failed');}}}><Copy size={13}/>{copyState}</button><button className="text-button" onClick={()=>setExpanded(v=>!v)}>{expanded?<Minimize2 size={13}/>:<Maximize2 size={13}/>} {expanded?'Exit full screen':'Full screen'}</button><button className="text-button" onClick={() => viewRef.current && openSearchPanel(viewRef.current)} title="Search and replace (Ctrl+F)"><Search size={13} /> Find / replace</button></div></div>
    <CodeMirror value={value} height={expanded?'calc(100vh - 125px)':height} readOnly={readOnly} extensions={extensions} theme="dark" onChange={onChange} onCreateEditor={view => { viewRef.current = view; }} basicSetup={{ lineNumbers: true, foldGutter: false, highlightActiveLine: true, autocompletion: false, bracketMatching: true, searchKeymap: true }} />
    <div className="editor-status"><span>{value.split('\n').length} lines · UTF-8</span><span>{readOnly ? 'Read only' : 'Unknown directives are preserved'}</span></div>
  </div>;
}

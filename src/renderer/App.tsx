import DataProvenance from './DataProvenance';
import HistoryTable from './HistoryTable';
import {exportedCatalystCharges} from '../core/catalyst.mjs';
import SpecializedBuffs from './SpecializedBuffs';
import {hasPrecisionOverride,iterationLimit,PRECISION_PRESETS} from '../core/precision.mjs';
import {PrecisionPresets,precisionSummary} from './PrecisionControls';
import GeneratedInput from './GeneratedInput';
import EncounterControls from './EncounterControls';
import{simulationDefaults,effectiveEncounter,RAID_BUFF_LABELS}from'../core/encounter.mjs';
import{useDialogFocus,TabButtons}from'./AccessibleUI';
import ArtworkSettings from './ArtworkSettings';
import{ArtworkClassContext}from'./ArtworkContext';
import{invalidateArtwork}from'./ArtworkImage';
import {requestUsesPtr} from '../core/item-catalog.mjs';
import CharacterImport from './CharacterImport';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowRight, Bell, BookOpen, Box, Braces, Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Clock3, Code2, Cpu, Database, Download, ExternalLink, FileCode2, FlaskConical, FolderOpen, Gauge, GitBranch, HardDrive, History, Home, Info, Layers3, LoaderCircle, Monitor, MoreHorizontal, PackageCheck, Play, Plus, RefreshCw, Save, Search, Settings2, ShieldCheck, SlidersHorizontal, Sparkles, Square, Swords, Target, Terminal, Trash2, Trophy, Upload, UserRound, Users, WandSparkles, WifiOff, X, Zap, AlertTriangle, Pencil } from 'lucide-react';
import { SimcEditor } from './Editor';
import {ItemIcon,ItemHover,ItemEditor,ConsumablePicker,ItemModeContext,ItemInspectionContext} from './ItemTools';
import TalentTree from './TalentTree';
import TopGearSlots from './TopGearSlots';
import GearWorkshop,{StatOptimizer}from'./GearWorkshop';
import EnhancementPicker from './EnhancementPicker';
import DroptimizerPicker from './DroptimizerPicker';
import CharacterPortrait from './CharacterPortrait';
import Results, { Empty, JobStatus, number, pretty, date } from './Results';

const MODES: Record<string, any> = {
  topgear: { title: 'Top Gear', eyebrow: 'FIND YOUR BEST LOADOUT', description: 'Compare the gear in your bags and vault. Let the numbers choose your next upgrade.', icon: Layers3, short: 'Compare gear, enhancements and talents.', color: 'purple' },
  droptimizer: { title: 'Droptimizer', eyebrow: 'MAKE YOUR NEXT RUN COUNT', description: 'Simulate one-item replacements from the offline loot catalog or your own item list.', icon: Target, short: 'Find upgrades by boss or dungeon.', color: 'gold' },
  quick: { title: 'Quick Sim', eyebrow: 'KNOW YOUR CHARACTER', description: 'Find your baseline. Understand your damage. Make every change count.', icon: Zap, short: 'Check DPS and damage sources.', color: 'teal' },
  advanced: { title: 'Advanced', eyebrow: 'THEORYCRAFT WITHOUT LIMITS', description: 'Your complete SimulationCraft workspace. Custom APLs, profiles, and fight scripts.', icon: Code2, short: 'Run a custom SimulationCraft script.', color: 'blue' },
  optimize: {title:'Stat Optimizer',eyebrow:'FIND YOUR STAT BALANCE',description:'Measure rating distributions within your total stat budget.',icon:Gauge,short:'Find your best stat distribution.',color:'teal'},
  compare: { title: 'Gear Compare', eyebrow: 'EXPLORE YOUR OPTIONS', description: 'Build named equipment setups and compare them against your current character.', icon: Swords, short: 'Put your gear choices to the test.', color: 'blue' },
  statweights: { title: 'Stat Weights', eyebrow: 'UNDERSTAND YOUR SCALING', description: 'Measure the DPS gained per stat point using native SimulationCraft scale factors.', icon: Gauge, short: 'See how your character scales.', color: 'rose' },
};
const BUFFS: Record<string,string> = RAID_BUFF_LABELS;
const CONSUMABLES: Record<string, string> = { flask: 'Flask', food: 'Food', potion: 'Combat potion', augmentation: 'Augment rune', temporary_enchant: 'Weapon enhancement' };
const SLOT_ORDER = ['head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet', 'finger1', 'finger2', 'trinket1', 'trinket2', 'main_hand', 'off_hand'];
const CLASS_COLORS: Record<string, string> = { warrior: '#c79c6e', paladin: '#f58cba', hunter: '#abd473', rogue: '#fff569', priest: '#eeeeee', deathknight: '#e34b5d', shaman: '#4396ed', mage: '#69ccf0', warlock: '#a69bed', monk: '#49e0b2', druid: '#ff9b4b', demonhunter: '#c56de8', evoker: '#50bfa6' };
const initialOptions = simulationDefaults();
const local = (key: string) => { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } };
const persist = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Native character saving remains available if draft storage is full. */ } };

function Button({ children, icon: Icon, onClick, primary, small, danger, disabled, ...props }: any) { return <button className={`button ${primary ? 'primary' : danger ? 'danger' : 'secondary'} ${small ? 'small-button' : ''}`} onClick={onClick} disabled={disabled} {...props}>{Icon && <Icon size={small ? 13 : 15} />}{children}</button>; }
function Field({ label, hint, children }: any) { return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>; }
function Toggle({ label, description, checked, onChange }: any) { return <label className="toggle-row"><span><strong>{label}</strong>{description && <small>{description}</small>}</span><input type="checkbox" checked={!!checked} onChange={e => onChange(e.target.checked)} /><span className="switch" /></label>; }
function Notice({ children, error, icon: Icon = Info }: any) { return <div className={`notice ${error ? 'error' : ''}`}><Icon size={17} /><div>{children}</div></div>; }
function PageTitle({ eyebrow, title, description, action }: any) { return <div className="page-title"><div>{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>; }

export default function App() {
  const [page, setPage] = useState('home');
  const lastPage=useRef(page);
  React.useLayoutEffect(()=>{
    if(lastPage.current===page)return;
    lastPage.current=page;
    document.getElementById(page==='topgear'?'topgear-paste':'main-content')?.focus({preventScroll:true});
  },[page]);
  const [nerd,setNerd]=useState(local('simlabs.uiMode')==='nerd');
  const [heroDismissed,setHeroDismissed]=useState(local('simlabs.heroDismissed')==='true');
  const [catalog,setCatalog]=useState<any>(null);
  const[craftedItems,setCraftedItems]=useState<any[]>([]),[craftedPreviews,setCraftedPreviews]=useState<any[]>([]),[statSearch,setStatSearch]=useState<any>({total:1000,step:200,minimum:{}});
  const [variants,setVariants]=useState<any[]>([]);
  const [editingItem,setEditingItem]=useState<any>(null);
  const [enhancements,setEnhancements]=useState<any>({enhancementPolicy:{replaceExisting:false}});
  const [consumableChoices,setConsumableChoices]=useState<Record<string,string[]>>({});
  useEffect(()=>persist('simlabs.uiMode',nerd?'nerd':'casual'),[nerd]);
  const [bootstrap, setBootstrap] = useState<any>(null);
  useEffect(()=>{window.simlabs?.invoke('customization').then(setCatalog);},[bootstrap?.dataset?.version]);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState<any>(null);
  const [profile, setProfile] = useState(local('simlabs.profile'));
  const [scriptError, setScriptError] = useState<{text:string,line:number}>();
  const [script, setScript] = useState(local('simlabs.script'));
  const [character, setCharacter] = useState<any>(null);
  const [parseError, setParseError] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState('profile');


  const [options, setOptions] = useState<any>(initialOptions);
  const encounter=effectiveEncounter(options);
  const ptrMode=requestUsesPtr({options}),importedProfile=useRef('');
  const [selection, setSelection] = useState<Record<string, string[]>>({});
  const [talents, setTalents] = useState<string[]>([]);
  const [extraTalents, setExtraTalents] = useState('');
  const [consumableVariants, setConsumableVariants] = useState('');

  const [strategy, setStrategy] = useState({ screen: false, screenIterations: 100, finalists: 10, shortlist:false, progressive:false });
  const [setups, setSetups] = useState<any[]>([{ name: 'Alternative setup', overrides: '' }]);
  const [loot, setLoot] = useState<any>(null);
  const [lootFilter, setLootFilter] = useState({ query: '', source: '', slot: '', difficulty: '', minIlvl: '' });
  const [selectedDrops, setSelectedDrops] = useState<string[]>([]);
  const [customDrops, setCustomDrops] = useState('');
  const [dropConfig,setDropConfig]=useState<any>(null);
  const dropDrafts=useRef(new Map<string,any>());
  const [dropLoadout,setDropLoadout]=useState<{profile:string;value:string}|null>(null);
  const activeDropLoadout=dropLoadout?.profile===profile?dropLoadout.value:'';
  const chooseDropSource=(next:any)=>{
    const key=(source:any)=>JSON.stringify([source.category,source.category==='raid'?source.instance:null]);
    if(dropConfig?.category)dropDrafts.current.set(key(dropConfig),dropConfig);
    setDropConfig({...next,...dropDrafts.current.get(key(next)),previous:dropConfig?.previous??false});
  };
  const[estimate,setEstimate]=useState<any>(null),[previewPending,setPreviewPending]=useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [previewError, setPreviewError] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<any>(null);
  const [submitting, setSubmitting] = useState<'preparing' | 'cancelling' | null>(null);
  const preparationRef = useRef<{id: string; cancelled: boolean} | null>(null);
  const [historySearch, setHistorySearch] = useState('');
  const [historyType, setHistoryType] = useState('');
  const [dialog, setDialog] = useState<any>(null);
  const drawerRef=useDialogFocus(()=>setDrawer(false),drawer),modalRef=useDialogFocus(()=>setDialog(null),!!dialog);
  const [health, setHealth] = useState<any>(null);
  const [healthRunning, setHealthRunning] = useState(false);
  const [showUpdateLogs, setShowUpdateLogs] = useState(false);
  const jobRef = useRef<string | null>(null);
  const loadedSettings = useRef(false);
  const invoke = useCallback(async (action: string, payload?: any) => {
    try {
      if (!window.simlabs) throw new Error('The desktop bridge is unavailable. Launch SimLabs through its desktop application.');
      return await window.simlabs.invoke(action, payload);
    } catch (e: any) { setToast({ message: e.message ?? String(e), error: true }); return undefined; }
  }, []);
  const refresh = useCallback(async () => {
    try {
      if (!window.simlabs) throw new Error('Launch the SimLabs desktop application to connect to its bundled local engine.');
      const state = await window.simlabs.invoke('bootstrap'); setBootstrap(state); setLoadError('');
      if (!loadedSettings.current) { setOptions((o: any) => ({ ...o, threads: state.settings?.threads ?? 2 })); loadedSettings.current = true; }
      if (jobRef.current) setJob(await window.simlabs.invoke('job', { id: jobRef.current }));
    } catch (e: any) { setLoadError(e.message); }
  }, []);
  useEffect(() => {
    refresh(); let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = window.simlabs?.subscribe(() => { if (!timer) timer = setTimeout(() => { timer = null; refresh(); }, 200); });
    return () => { unsub?.(); if (timer) clearTimeout(timer); };
  }, [refresh]);
  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(null), toast.error ? 9000 : 4500); return () => clearTimeout(timer); } }, [toast]);
  useEffect(() => {
    persist('simlabs.profile', profile);
    // Reset the prior export's workshop before the new profile can be edited.
    if(importedProfile.current!==profile){
      importedProfile.current=profile;
      setVariants([]);
      setCraftedItems([]);
      setCraftedPreviews([]);
      setEnhancements(value=>({...value,catalystCharges:undefined,
        upgradePolicy:{...value.upgradePolicy,budgets:undefined}}));
    }
    if (!profile.trim()) { setCharacter(null); setParseError(''); setSelection({}); return; }
    let retry:ReturnType<typeof setTimeout>|undefined;
    let valid = true;setCharacter(null);setParseError('');
    const timer = setTimeout(async () => {
      try {
        if (!window.simlabs) return;
        const checked = await window.simlabs.invoke('validateCharacterImport', { text: profile,ptr:ptrMode });
        if(!checked.valid)throw Error(checked.error);
        const parsed=checked.character;
        if (!valid) return;
        setCharacter(parsed); setParseError('');
        const inspect=async(delay=600)=>{
          if(!valid)return;
          try {
            const {gear}=await window.simlabs.invoke('inspectGear',{profile,ptr:ptrMode});
            if(valid)setCharacter((current:any)=>current?{...current,items:current.items.map((item:any)=>{
              const detail=item.section==='Equipped'&&gear[item.slot];
              return detail?{...item,ilvl:detail.ilevel??item.ilvl,nativeStats:detail}:item;
            })}:current);
          } catch(error:any) {
            if(valid&&/Exact stat preview is available when|Wait for component installation/.test(error.message)){
              retry=setTimeout(()=>inspect(Math.min(5000,delay*2)),delay);
            }
          }
        };
        void inspect();
        const restored=pendingSelection.current;
        pendingSelection.current=null;
        setSelection(previous => {
          if(restored?.profile===profile) return restored.selection;
          const keys = new Set((parsed.items ?? []).map((i: any) => i.key));
          const next: Record<string, string[]> = {};
          for (const slot of SLOT_ORDER) {
            const kept = previous[slot]?.filter(k => keys.has(k));
            const defaults = (parsed.items ?? []).filter((i: any) => i.slot === slot && i.section === 'Equipped').map((i: any) => i.key);
            if (kept?.length || defaults.length) next[slot] = kept?.length ? kept : defaults;
          }
          return next;
        });
      } catch (e: any) { if (valid) { setParseError(e.message); setCharacter(null); } }
    }, 350);
    return () => { valid = false; clearTimeout(timer); clearTimeout(retry); };
  }, [profile,ptrMode,bootstrap?.engine?.commit]);
  useEffect(() => persist('simlabs.script', script), [script]);
  useEffect(() => { if (page === 'droptimizer') invoke('loot', {}).then(data => data && setLoot(data)); }, [page, bootstrap?.dataset?.version]);
  const dropKey = (item: any) => `${item.id}:${item.slot}:${item.source ?? ''}:${item.boss ?? ''}:${item.difficulty ?? ''}:${item.line ?? ''}`;
  const customDropItems = useMemo(() => customDrops.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map((line, i) => ({ name: `Custom item ${i + 1}`, id: Number(line.match(/(?:^|,)id=(\d+)/)?.[1]) || null, slot: line.split('=')[0], line, source: 'Custom item list', section: 'Custom' })), [customDrops]);
  const gearItems=useMemo(()=>[...(character?.items||[]),...craftedPreviews,...variants],[character,craftedPreviews,variants]);
  const importedCatalystCharges=useMemo(()=>exportedCatalystCharges(profile,catalog?.season),[profile,catalog?.season]);
  const settings = bootstrap?.settings ?? {};
  const topGearStrategy = useMemo(() => settings.adaptiveTopGear
    ? {...strategy,screen:true,shortlist:true,progressive:true}
    : strategy, [strategy,settings.adaptiveTopGear]);
  const request = useMemo(() => ({
    type: page, mode:nerd?'nerd':'casual', name: undefined, profile: page === 'advanced' ? script : page==='droptimizer'&&activeDropLoadout?profile+'\ntalents='+activeDropLoadout+'\n':profile, options, selection,
    dropConfig:page==='droptimizer'&&dropConfig?.category?dropConfig:undefined,
    talents: [...talents, ...extraTalents.split('\n').map(l => l.trim()).filter(Boolean)],
    craftedItems,statSearch,
    itemVariants: variants.map(({sourceKey,itemId,changes,catalyst,recraft})=>({sourceKey,itemId,changes,catalyst,recraft})),
    groupPairs:page==='topgear', selectionSemantics: 'reference', consumableChoices:page==='topgear'&&!encounter.dummy?consumableChoices:{},
    ...enhancements,
    catalystCharges:page==='topgear'?enhancements.catalystCharges??importedCatalystCharges??0:undefined,
    consumableVariants: (page==='topgear'&&!encounter.dummy?consumableVariants:'').split('\n').map(l => l.trim()).filter(Boolean),
    setups: setups.filter(s => s.overrides.trim()),
    drops: [...(loot?.items ?? []).filter((i: any) => selectedDrops.includes(dropKey(i))), ...customDropItems], strategy:page==='topgear'?topGearStrategy:page==='droptimizer'&&settings.adaptiveDrops?{adaptiveDrops:true}:undefined,
  }), [page, nerd, script, profile, options, selection, talents, extraTalents, consumableVariants, consumableChoices, enhancements, importedCatalystCharges, craftedItems,statSearch,variants, setups, loot, selectedDrops, customDropItems, topGearStrategy,settings.adaptiveDrops,dropConfig,activeDropLoadout]);
  useEffect(() => {
    if (!['quick','topgear', 'compare', 'droptimizer','optimize'].includes(page) || !profile.trim() || (page==='droptimizer'&&!dropConfig?.category&&!customDrops.trim())) { setPreview(null);setPreviewPending(false); setPreviewError(''); return; }
    let valid = true; setPreview(null);setPreviewPending(true); setPreviewError('');
    const timer = setTimeout(async () => { try { const value = await window.simlabs.invoke('preview', request); if (valid&&!value.stale){setPreview(value);setPreviewPending(false);} } catch (e: any) { if (valid){setPreviewError(e.message);setPreviewPending(false);} } }, 60);
    return () => { valid = false; clearTimeout(timer); };
  }, [request]);
  useEffect(()=>{if(!MODES[page]||page==='advanced'||!profile.trim()||previewPending||previewError||(['topgear','droptimizer','compare','optimize'].includes(page)&&(!preview||previewPending))){setEstimate(null);return;}let valid=true,timer:any;setEstimate(null);const calculate=async()=>{try{const value=await window.simlabs.invoke('estimate',{request,count:preview?.count||0});if(valid){if(value.pending)timer=setTimeout(calculate,1000);else setEstimate(value);}}catch{if(valid)setEstimate({unavailable:true});}};timer=setTimeout(calculate,400);return()=>{valid=false;clearTimeout(timer);};},[request,preview?.count,previewPending,previewError]);
  const navigate = (next: string) => { if(next==='topgear'&&page===next)focusPaste();setPage(next); window.scrollTo({ top: 0 }); };
  const openJob = async (id: string) => { jobRef.current = id; setJobId(id); setJob(null); navigate('result'); const value = await invoke('job', { id }); if (value) setJob(value); };
  const loadExample = async () => { const text = await invoke('example'); if (typeof text === 'string') { setProfile(text); setToast({ message: 'Example character loaded.' }); } };
  const importProfile = async (advanced = false) => { const file = await invoke('importFile'); if (file?.text != null) advanced ? setScript(file.text) : setProfile(file.text); };
  const selectAlternative=(item:any,slot=item.slot,swap?:any)=>setSelection(current=>{
    const next={...current};
    const include=(target:string,key:string)=>{
      const equipped=(character?.items||[]).filter((entry:any)=>entry.section==='Equipped'&&entry.slot===target);
      next[target]=[...new Set<string>([...(current[target]??equipped.map((entry:any)=>entry.key)),key])];
    };
    include(slot,item.key);
    if(swap)include(item.slot,swap.key);
    return next;
  });
  const removeAlternative=(item:any)=>{const removed=new Set([item.key,...((item.createdCrafted||item.createdSearchItem)?variants.filter(v=>v.sourceKey===item.key).map(v=>v.key):[])]);setVariants(v=>v.filter(i=>!removed.has(i.key)));if(item.createdCrafted||item.createdSearchItem){setCraftedItems(v=>v.filter(spec=>`crafted-${spec.token}`!==item.key));setCraftedPreviews(v=>v.filter(i=>i.key!==item.key));}setSelection(v=>Object.fromEntries(Object.entries(v).map(([slot,keys])=>[slot,keys.filter(key=>!removed.has(key))]).filter(([,keys])=>keys.length)));};
  const prepareRun = async (action:'run'|'rerun',payload:any) => {
    if(preparationRef.current)return;
    const preparation={id:crypto.randomUUID(),cancelled:false};
    preparationRef.current=preparation;
    setSubmitting('preparing');
    const created=await invoke(action,{...payload,preparationId:preparation.id});
    const cancelled=preparation.cancelled&&(created===null||(created?.id&&await invoke('cancel',{id:created.id})));
    preparationRef.current=null;
    setSubmitting(null);
    if(cancelled){setToast({message:created?'Simulation cancelled.':'Preparation cancelled.'});return;}
    return created;
  };
  const run=async()=>{
    const created=await prepareRun('run',{...request,runtimeEstimate:estimate});
    if(created?.id){if(page==='topgear')setConsumableChoices({});await refresh();await openJob(created.id);}
  };
  const rerun=async(id:string,shortlist=false)=>{
    const created=await prepareRun('rerun',{id,shortlist:shortlist===true});
    if(created?.id)await openJob(created.id);
  };
  const cancelPreparation=()=>{
    const preparation=preparationRef.current;
    if(!preparation||preparation.cancelled)return;
    preparation.cancelled=true;
    setSubmitting('cancelling');
    void invoke('cancelPreparation',{id:preparation.id});
  };
  const saveSettings = async (values: any) => { const settings = await invoke('settings', values); if (settings) { setBootstrap((b: any) => ({ ...b, settings })); setToast({ message: 'Settings saved.' });if('onlineArtwork' in values)invalidateArtwork(); } };
  const external = (url: string) => invoke('external', { url });
  const jobs = bootstrap?.jobs ?? [];
  const activeJobs = jobs.filter((j: any) => !['completed', 'failed', 'cancelled'].includes(j.status));
  const engine = bootstrap?.engine ?? {};
  const updates = bootstrap?.updates ?? {};

  const repo = bootstrap?.repositoryUrl;
  const mode = MODES[page];
  const isSimulation = !!mode;
  const classColor = CLASS_COLORS[character?.class] ?? '#50d4c4';
  const filteredLoot = (loot?.items ?? []).filter((i: any) => `${i.name} ${i.id} ${i.boss ?? ''}`.toLowerCase().includes(lootFilter.query.toLowerCase()) && (!lootFilter.source || String(i.source) === lootFilter.source) && (!lootFilter.slot || i.slot === lootFilter.slot) && (!lootFilter.difficulty || i.difficulty === lootFilter.difficulty) && (!lootFilter.minIlvl || Number(i.ilvl) >= Number(lootFilter.minIlvl)));
  const changeOption = (key: string, value: any) => setOptions((o: any) => ({ ...o, [key]: value }));
  const applyPreset = (preset: typeof PRECISION_PRESETS[number]) => {
    setOptions((current: any) => ({...current, iterations:preset.iterations, targetError:preset.targetError}));
  };
  const sources = Array.from(new Set((loot?.items ?? []).map((i: any) => String(i.source ?? 'Unknown source')))).sort() as string[];

  const roster=(bootstrap?.characters || []).filter((entry:any)=>entry.text || entry.profile);
  const currentSnapshot=roster.find((entry:any)=>(entry.text || entry.profile)===profile);
  const [switching,setSwitching]=useState(false);
  const characterDrafts=useRef(new Map<string,any>());
  const pendingSelection=useRef<{profile:string,selection:Record<string,string[]>} | null>(null);
  useEffect(()=>{
    const saved=new Set((bootstrap?.characters||[]).map((entry:any)=>entry.text||entry.profile));
    for(const key of characterDrafts.current.keys()){
      if(!saved.has(key)) characterDrafts.current.delete(key);
    }
  },[bootstrap?.characters]);

  function activateProfile(text:string) {
    if(text===profile) return;
      if(currentSnapshot) characterDrafts.current.set(profile,{
        selection,talents,extraTalents,enhancements,consumableChoices,consumableVariants,
        variants,craftedItems,craftedPreviews,customDrops,selectedDrops,dropLoadout,
        sources:dropDrafts.current,dropConfig,adaptiveDrops:!!settings.adaptiveDrops,setups,consumables:options.consumables
      });
      const saved=characterDrafts.current.get(text);
      characterDrafts.current.delete(text);
      pendingSelection.current=saved ? {profile:text,selection:saved.selection} : null;
      importedProfile.current=text;
      setCharacter(null);
      setSelection(saved?.selection ?? {});
      setVariants(saved?.variants ?? []);
      setCraftedItems(saved?.craftedItems ?? []);
      setCraftedPreviews(saved?.craftedPreviews ?? []);
      setTalents(saved?.talents ?? []);
      setExtraTalents(saved?.extraTalents ?? '');
      setEnhancements(saved?.enhancements ?? {enhancementPolicy:{replaceExisting:false}});
      setConsumableChoices(saved?.consumableChoices ?? {});
      setConsumableVariants(saved?.consumableVariants ?? '');
      changeOption('consumables',saved?.consumables ?? initialOptions.consumables);
      setCustomDrops(saved?.customDrops ?? '');
      setSelectedDrops(saved?.selectedDrops ?? []);
      setDropLoadout(saved?.dropLoadout ?? null);
      dropDrafts.current=saved?.sources ?? new Map();
      setDropConfig(saved?.dropConfig ?? null);
      setSetups(saved?.setups ?? [{name:'Alternative setup',overrides:''}]);
      setProfile(text);
  }

  const [pasteText,setPasteText]=useState('');
  const [pasteError,setPasteError]=useState('');
  const [pasteEditing,setPasteEditing]=useState(false);
  const pasteBox=useRef<HTMLTextAreaElement>(null);
  const pasteVersion=useRef(0);
  const clearPaste=()=>{
    pasteVersion.current++;
    setPasteText('');
    setPasteError('');
    setPasteEditing(false);
  };
  const focusPaste=()=>{
    pasteBox.current?.scrollIntoView({block:'center'});
    pasteBox.current?.focus({preventScroll:true});
    pasteBox.current?.select();
  };
  React.useLayoutEffect(()=>{clearPaste();},[page,profile,drawer,switching,ptrMode]);
  const acceptPaste=async(text:string)=>{
    const version=++pasteVersion.current;
    setPasteText(text);
    setPasteError('');
    setPasteEditing(false);
    if(!text.trim()){clearPaste();return;}
    try {
      const checked=await window.simlabs.invoke('validateCharacterImport',{text,ptr:ptrMode});
      if(version!==pasteVersion.current)return;
      if(!checked.valid)throw Error(checked.error);
      if(!checked.summary?.equipped)throw Error('No equipped gear found. Paste a complete /simc export.');
      if(text.replace(/\r\n/g,'\n').trim()!==profile.replace(/\r\n/g,'\n').trim()){
        activateProfile(text);
      }
      clearPaste();
    } catch(error:any) {
      if(version!==pasteVersion.current)return;
      setPasteError(error.message);
      if(document.activeElement===pasteBox.current)pasteBox.current?.select();
    }
  };

  async function switchCharacter(id:string) {
    const entry=roster.find((saved:any)=>saved.id===id);
    if(!entry || switching) return;
    const text=entry.text || entry.profile;
    if(text===profile) return;
    setSwitching(true);
    try {
      const checked=await window.simlabs.invoke('validateCharacterImport',{text,ptr:ptrMode});
      if(!checked.valid) throw Error(checked.error);
      activateProfile(text);
      setDrawer(false);
      if(!isSimulation || page==='advanced') navigate('topgear');
    } catch(error:any) {
      setToast({message:error.message,error:true});
    } finally {
      setSwitching(false);
    }
  }
  const sectionCounts: Record<string,number> = {
    'enhancement-gems': Object.values(enhancements.gemChoices || {}).flat().length,
    'enhancement-enchants': Object.values(enhancements.enchantChoices || {}).flat().length,
    'topgear-consumables': encounter.dummy ? 0 : Object.values(consumableChoices).flat().length,
    'topgear-talents': talents.length + extraTalents.split(/\r?\n/).filter(line=>line.trim()).length,
  };
  const historyMatches = page === 'history' ? jobs.filter((j:any) => {
    if (historyType && j.type !== historyType) return false;
    const fields = [j.name, j.type, MODES[j.type]?.title, j.status, date(j.createdAt),
      typeof j.character === 'string' ? j.character : [j.character?.name,j.character?.spec,j.character?.class,j.character?.realm].join(' ')];
    const text = fields.join(' ').toLowerCase();
    return historySearch.trim().toLowerCase().split(/\s+/).every(term=>text.includes(term));
  }) : [];
  return <ArtworkClassContext.Provider value={(page==='result'?job?.character?.class:character?.class)||''}><ItemInspectionContext.Provider value={{jobId:page==='result'?job?.id:null,engineCommit:page==='result'?job?.engine?.commit:bootstrap?.engine?.commit,cacheKey:JSON.stringify([bootstrap?.engine?.sha256,bootstrap?.dataset?.version])}}><ItemModeContext.Provider value={page==='result'&&job?requestUsesPtr(job.request):ptrMode}><div className={`app-shell ${nerd?'nerd-mode':'casual-mode'}`}>
    <a className="skip-link" href="#main-content" onClick={()=>document.getElementById('main-content')?.focus()}>Skip to main content</a>
    <aside className="sidebar" aria-label="SimLabs navigation">
      <button className="brand" onClick={() => navigate('home')} aria-label="SimLabs home"><span className="brand-mark"><FlaskConical size={23} strokeWidth={1.7} /></span><span>Sim<span className="brand-light">Labs</span></span></button>
      <div className="nav-group-label">WORKSPACE</div>
      <nav aria-label="Simulation tools"><button aria-label="Overview" title="Overview" aria-current={page==='home'?'page':undefined} className={`nav-item ${page === 'home' ? 'active' : ''}`} onClick={() => navigate('home')}><Home size={17} /><span>Overview</span></button>{Object.entries(MODES).filter(([key])=>!['compare','statweights'].includes(key)).map(([key, m]) => <button aria-label={m.title} title={m.title} aria-current={page===key?'page':undefined} className={`nav-item ${page === key ? 'active' : ''}`} key={key} onClick={() => navigate(key)}><m.icon size={17} /><span>{m.title}</span></button>)}</nav>
      <div className="nav-group-label">YOUR LAB</div>
      <nav aria-label="Library and settings"><button aria-label="Simulation History" title="Simulation History" aria-current={page==='history'?'page':undefined} className={`nav-item ${page === 'history' ? 'active' : ''}`} onClick={() => navigate('history')}><History size={17} /><span>Simulation History</span>{jobs.length > 0 && <span className="nav-count">{jobs.length}</span>}</button><button aria-label="Update Center" title="Update Center" aria-current={page==='updates'?'page':undefined} className={`nav-item ${page === 'updates' ? 'active' : ''}`} onClick={() => navigate('updates')}><Download size={17} /><span>Update Center</span>{Object.values(updates).some((v: any) => v?.status === 'Update available') && <span className="update-dot" />}</button><button aria-label="Settings" title="Settings" aria-current={page==='settings'?'page':undefined} className={`nav-item ${page === 'settings' ? 'active' : ''}`} onClick={() => navigate('settings')}><Settings2 size={17} /><span>Settings</span></button><button aria-label="About SimLabs" title="About SimLabs" aria-current={page==='about'?'page':undefined} className={`nav-item ${page === 'about' ? 'active' : ''}`} onClick={() => navigate('about')}><Info size={17} /><span>About SimLabs</span></button></nav>
      <div className="sidebar-bottom"><div className="local-engine"><span className={`engine-led ${engine.path ? '' : 'warning'}`} /><div><strong>{engine.path ? 'Powered by your PC' : 'Engine status unavailable'}</strong><small>SimulationCraft {engine.version || 'local engine'}</small></div><Cpu size={17} /></div><button aria-label="Open source project" className="source-link" onClick={() => repo ? external(repo) : navigate('about')}><GitBranch size={16} /><span>{repo ? 'View on GitHub' : 'Open source project'}</span><ExternalLink size={12} /></button><div className="sidebar-footer"><small>SimLabs {bootstrap?.appVersion ?? ''}</small></div></div>
    </aside>
    <div className="main-shell"><header className="topbar"><div className="breadcrumb"><FlaskConical size={14} /><span>{window.simlabs?.windowsToolbar ? 'SimLabs' : 'Workspace'}</span><ChevronRight size={12} /><strong>{mode?.title ?? ({ home: 'Overview', result: 'Simulation Report', history: 'History', updates: 'Update Center', settings: 'Settings', about: 'About' } as any)[page]}</strong></div><div className="topbar-right"><div className="mode-switch" role="group" aria-label="Interface mode"><button aria-pressed={!nerd} className={!nerd?'active':''} onClick={()=>setNerd(false)}>Casual</button><button aria-pressed={nerd} className={nerd?'active':''} onClick={()=>setNerd(true)}>Nerd mode</button></div><button className="update-indicator" onClick={() => navigate('updates')}><span className={`status-dot ${Object.values(updates).some((v: any) => v?.status === 'Update available') ? 'available' : ''}`} />{updates.checking ? 'Checking for updates…' : updates.summary ?? 'Update status not checked'}</button><span className="topbar-divider" />
      {roster.length>0&&<select className="roster-switch" aria-label="Switch saved character"
        value={currentSnapshot?.id || ''} disabled={switching||!!submitting}
        onChange={event=>switchCharacter(event.target.value)}>
        {!currentSnapshot&&<option value="" disabled>{character?.name || 'Choose character'}</option>}
        {roster.map((entry:any)=><option value={entry.id} key={entry.id}>
          {[entry.name || entry.character?.name,pretty(entry.spec || entry.character?.spec),entry.realm,entry.region?.toUpperCase()].filter(Boolean).join(' · ')}
        </option>)}
      </select>}<button className="icon-button" title="Character library" aria-label="Character library" onClick={() => { setDrawerTab(roster.length ? "saved" : "profile"); setDrawer(true); }}><UserRound size={17} />{!roster.length&&<span className="toolbar-character">{character?.name || "Characters"}</span>}</button></div></header>
    <main id="main-content" tabIndex={-1} aria-label="Simulation workspace" className={`main-content ${page === 'advanced' ? 'wide-content' : ''}`}>{bootstrap?.recoveryWarnings?.map((text:string)=><Notice key={text}>{text} <button className="text-button" onClick={()=>invoke('openDataFolder')}>Open local data</button></Notice>)}
      {submitting&&!isSimulation&&<Notice>Preparing a simulation <span className="preparation-action"><Button danger disabled={submitting==='cancelling'} onClick={cancelPreparation}>{submitting==='cancelling'?'Cancelling…':'Cancel preparation'}</Button></span></Notice>}
      {loadError && <Notice error>{loadError}<button className="text-button" onClick={refresh}>Retry connection</button></Notice>}
      {page === 'home' && <div className="page-enter">
        {!heroDismissed&&<section className="hero"><button className="icon-button hero-dismiss" aria-label="Dismiss welcome banner" onClick={()=>{setHeroDismissed(true);persist('simlabs.heroDismissed','true');}}><X size={19}/></button><div className="hero-copy"><h1>SimLabs</h1><div className="hero-actions"><Button primary icon={Plus} onClick={() => { setDrawerTab('profile'); setDrawer(true); navigate('quick'); }}>Start a simulation</Button><button className="text-button" onClick={() => { loadExample(); navigate('quick'); }}>Try an example <ArrowRight size={14} /></button></div></div><div className="hero-art" aria-hidden="true"><div className="orbit orbit-1" /><div className="orbit orbit-2" /><div className="orbit orbit-3" /><div className="orbit-star star-1" /><div className="orbit-star star-2" /><div className="art-core"><FlaskConical size={67} strokeWidth={1.1} /></div><div className="art-line line-1" /><div className="art-line line-2" /><div className="art-node node-1"><Cpu size={20} /></div><div className="art-node node-2"><Activity size={20} /></div></div></section>}
        <div className="section-heading dashboard-title"><h2>Simulation tools</h2>
          <button className="text-button" onClick={()=>{setDrawerTab('profile');setDrawer(true);}}>
            <Upload size={14}/> {character ? 'Edit '+character.name : 'Import character'}
          </button>
        </div>
        <div className="tool-grid">{Object.entries(MODES).map(([key, m]) => <button className={`tool-card ${m.color}`} key={key} onClick={() => navigate(key)}><span className="tool-icon"><m.icon size={23} strokeWidth={1.6} /></span><span className="tool-card-arrow"><ArrowRight size={17} /></span><h3>{m.title}{['compare','statweights'].includes(key)&&<span className="legacy-tag">Legacy</span>}</h3><p>{m.short}</p></button>)}</div>
        <div className="dashboard-bottom"><div className="panel recent-panel"><div className="panel-heading"><div><h2>Recent simulations</h2></div><button className="text-button" onClick={() => navigate('history')}>View all <ArrowRight size={13} /></button></div>{jobs.length ? <div className="recent-list">{jobs.slice(0, 4).map((j: any) => <button className="recent-row" key={j.id} onClick={() => openJob(j.id)}><span className="recent-icon">{React.createElement(MODES[j.type]?.icon ?? Activity, { size: 16 })}</span><div><strong>{j.name ?? MODES[j.type]?.title ?? 'Simulation'}</strong><small>{date(j.createdAt)}</small></div><span className="recent-dps">{(j.dps ?? j.result?.dps) != null ? `${number(j.dps ?? j.result?.dps)} DPS` : <JobStatus job={j} />}</span><ChevronRight size={14} /></button>)}</div> : <div className="recent-empty"><Clock3 size={25} /><div><p>No simulations yet.</p></div></div>}</div><div className="panel getting-started"><h2>Setup guide</h2><ol><li><span>1</span><div>In World of Warcraft, type <code>/simc</code>.</div></li><li><span>2</span><div>Copy the complete addon export.</div></li><li><span>3</span><div>Paste it into SimLabs and run.</div></li></ol><button className="text-button" onClick={() => external('https://github.com/simulationcraft/simc-addon')}>Get the SimulationCraft addon <ExternalLink size={13} /></button></div></div>
      </div>}

      {isSimulation && <div className="page-enter simulation-page"><div className="page-title"><h1>{mode.title}</h1>{page==="compare"&&<button className="text-button" onClick={()=>navigate("topgear")}>Open Top Gear with this character <ArrowRight size={14}/></button>}</div>
        {page==='topgear'&&<>
          <nav className="topgear-section-tabs" aria-label="Top Gear sections"><button className="input-shortcut" aria-controls="topgear-paste" onClick={focusPaste}>Input</button>{[['Gear','topgear-items'],['Gems','enhancement-gems'],['Enchants','enhancement-enchants'],['Consumables','topgear-consumables'],['Omnium Folio','enhancement-folio'],['Item Options','enhancement-trinkets'],['Talents','topgear-talents'],['Options','simulation-options']].map(([label,id])=><button key={id} onClick={()=>{const node=document.getElementById(id);if(node instanceof HTMLDetailsElement)node.open=true;node?.scrollIntoView({behavior:'smooth',block:'start'});}}>{label}{sectionCounts[id]>0&&<span aria-hidden="true" className="selection-number">{sectionCounts[id]}</span>}</button>)}</nav>
          <section className="topgear-input" aria-label="Top Gear input">
            <div><label htmlFor="topgear-paste">SimulationCraft Input</label><button className="text-button" onClick={()=>{setEnhancements({enhancementPolicy:{replaceExisting:false}});setConsumableChoices({});setVariants([]);setCraftedItems([]);setCraftedPreviews([]);setConsumableVariants('');setExtraTalents('');setTalents([]);setSelection(Object.fromEntries(SLOT_ORDER.map(slot=>[slot,(character?.items||[]).filter((i:any)=>i.section==='Equipped'&&i.slot===slot).map((i:any)=>i.key)]).filter(([,keys])=>keys.length)));}}>Reset All Top Gear Settings</button></div>
            <textarea ref={pasteBox} id="topgear-paste" rows={2} spellCheck={false}
              disabled={switching||!!submitting} aria-invalid={!!pasteError} aria-describedby="paste-hint"
              placeholder={character?'Paste a new /simc export here to switch gear…':'Paste your /simc export here…'}
              value={pasteText}
              onPaste={event=>{event.preventDefault();void acceptPaste(event.clipboardData.getData('text/plain'));}}
              onChange={event=>{pasteVersion.current++;setPasteText(event.target.value);setPasteError('');setPasteEditing(!!event.target.value);}}
              onKeyDown={event=>{if(event.key==='Escape')clearPaste();}}/>
            <div><span id="paste-hint" role="status" className={pasteError?'paste-error':''}>
              {pasteError||(pasteEditing?'Choose Apply to check this export.':pasteText?'Checking export…':'Paste the full export to import automatically.')}
            </span>
            {pasteText&&<div className="button-group">
              {pasteEditing&&<button className="text-button" onClick={()=>void acceptPaste(pasteText)}>Apply</button>}
              <button className="text-button" onClick={()=>{clearPaste();focusPaste();}}>Discard</button>
            </div>}</div>
          </section>
        </>}
        {page !== 'advanced' && <div className={`character-strip ${character ? 'has-character' : ''}`}><CharacterPortrait character={character} color={classColor}/><div className="character-summary"><h3 style={character ? { color: classColor } : {}}>{character?.name ?? 'Character'}</h3><p>{character ? [character.level ? `Level ${character.level}` : null, pretty(character.race), pretty(character.spec), pretty(character.class)].filter(Boolean).join(' · ') : 'Paste a /simc export.'}</p></div>{character ? <><button className="text-button" onClick={() => { setDrawerTab('gear'); setDrawer(true); }}>Inspect character <ChevronRight size={13} /></button><Button small icon={Pencil} onClick={() => { setDrawerTab('profile'); setDrawer(true); }}>Edit import</Button></> : <Button primary icon={Upload} onClick={() => {setDrawerTab('profile');setDrawer(true);}}>Import character</Button>}</div>}
        {parseError && page !== 'advanced' && <Notice error>{parseError}</Notice>}
        {character?.warnings?.map((warning: string, i: number) => <Notice key={i} icon={AlertTriangle}>{warning}</Notice>)}
        {page === 'advanced' && <>
          <div className="panel editor-intro"><div><h2><Terminal size={18} /> SimulationCraft editor</h2></div><div className="button-group"><Button small icon={UserRound} onClick={() => { if (profile.trim()) setScript(profile); else { setDrawer(true); setToast({ message: 'Import a character, then load it into the editor.' }); } }}>Load character</Button><Button small icon={FolderOpen} onClick={() => importProfile(true)}>Open .simc</Button><Button small icon={Save} onClick={() => invoke('saveScript', { text: script, name: 'simlabs-script.simc' })}>Save script</Button></div></div>
          <SimcEditor value={script} errorLine={scriptError?.text===script?scriptError.line:undefined} onChange={setScript} height="520px" />
          <div className="editor-hints"><span><Code2 size={14} /> Custom APLs, profilesets, raid events, and arbitrary engine options</span><button className="text-button" onClick={() => external('https://github.com/simulationcraft/simc/wiki')}>SimC documentation <ExternalLink size={12} /></button></div>
          <p className="small muted">SimLabs controls CPU usage and report locations.</p>
        </>}
        {page === 'topgear' && <>
          <GearWorkshop importedCatalystCharges={importedCatalystCharges} request={request} gearItems={gearItems} character={character} catalog={catalog} profile={profile} value={enhancements} onChange={setEnhancements} onAdd={async(spec:any)=>{const item=await window.simlabs.invoke('searchItem',{profile,spec});setCraftedItems(v=>[...v,spec]);setCraftedPreviews(v=>[...v,item]);selectAlternative(item);}}/><TopGearSlots key={profile} slots={SLOT_ORDER} items={gearItems} character={character}
            selection={selection} setSelection={setSelection} profile={profile} catalog={catalog} nerd={nerd}
            onEdit={(item:any,slot:string,swap:any)=>setEditingItem({item,slot,swap})} onRemove={removeAlternative}/>
          <EnhancementPicker scout={preview?.execution?.scout} gemSummary={preview?.gemSummary} strategy={topGearStrategy} setStrategy={settings.adaptiveTopGear?undefined:setStrategy} character={character} catalog={catalog} gearItems={gearItems} selection={selection} value={enhancements} onChange={setEnhancements}/><ConsumablePicker maxRankOnly={settings.maxRankOnly} engineCommit={bootstrap?.engine?.commit} catalog={{...catalog,foodUsage:bootstrap?.foodUsage}} options={options.consumables} onChange={(consumables:any)=>changeOption('consumables',consumables)} selected={consumableChoices} onSelected={setConsumableChoices} nerd={nerd} disabled={encounter.dummy}/>{nerd&&page!=='topgear'&&<details className="panel advanced-options"><summary>Raw consumable variants</summary><textarea className="mono compact-textarea" value={consumableVariants} onChange={e=>setConsumableVariants(e.target.value)} disabled={encounter.dummy} aria-label="Consumable variants" placeholder="potion=disabled;food=disabled"/></details>}<div className="two-col"><div id="topgear-talents" className="panel"><div className="panel-heading"><div><h2>Talent loadouts</h2></div></div>{character?.loadouts?.length ? <div className="checkbox-grid">{character.loadouts.map((l: any, i: number) => <label key={i}><input type="checkbox" checked={talents.includes(l.value)} onChange={e => setTalents(t => e.target.checked ? [...t, l.value] : t.filter(v => v !== l.value))} />{l.name}</label>)}</div> : <p className="muted small">Using current talents. No saved loadouts found.</p>}<textarea className="mono compact-textarea" value={extraTalents} onChange={e => setExtraTalents(e.target.value)} aria-label="Additional talent builds" placeholder="Paste one talent export per line…" /></div><div className="panel"><TalentTree character={character} extra={extraTalents} ptr={ptrMode}/></div><div className={`panel span-two ${settings.adaptiveTopGear ? "adaptive-strategy" : "strategy-panel"}`}><div className="panel-heading"><div><h2>Simulation strategy</h2></div></div>{settings.adaptiveTopGear
              ? <p className="small muted">Adaptive Top Gear is on. Close upgrades may be missed. <button className="text-button" onClick={()=>navigate('settings')}>Manage in Settings</button></p>
              : <><Toggle label="Screen before final precision" description="Retest promising setups at final precision. Screening can miss close upgrades." checked={strategy.screen} onChange={(screen: boolean) => setStrategy(s => ({ ...s, screen, shortlist:screen&&s.shortlist }))} />{strategy.screen&&<Toggle label="Limit final pass to top contenders" description="Advance the highest scores even when error ranges overlap." checked={strategy.shortlist} onChange={(shortlist:boolean)=>setStrategy(s=>({...s,shortlist}))}/>}{strategy.screen&&strategy.shortlist&&<Toggle label="Progressive shortlist" description="For large searches, retest the top 20% or four times the finalist count, whichever is larger." checked={!!strategy.progressive} onChange={(progressive:boolean)=>setStrategy(s=>({...s,progressive}))}/>}</>}{topGearStrategy.screen && <div className="form-grid two"><Field label="Fights per screening setup"><input type="number" min={20} max={10000} value={strategy.screenIterations} onChange={e => setStrategy(s => ({ ...s, screenIterations: Number(e.target.value) }))} /></Field><Field label={topGearStrategy.shortlist?"Alternatives to refine":"Minimum alternatives to refine"}><input type="number" min={1} value={strategy.finalists} onChange={e => setStrategy(s => ({ ...s, finalists: Number(e.target.value) }))} /></Field></div>}{preview?.execution&&<div className="strategy-summary small muted" aria-live="polite">{preview.execution.screening?<p>{preview.execution.scout?<>Start {number(preview.count)} alternatives at {number(preview.execution.scout.iterations)} fights each. Retest the best {number(preview.execution.scout.advance)} at {number(preview.execution.screenIterations)} fights each.</>:<>{topGearStrategy.shortlist&&topGearStrategy.progressive?'Preliminary pass skipped. It requires at least 80 screening fights and eight alternatives per finalist. ':''}Screen {number(preview.count)} alternatives at {number(preview.execution.screenIterations)} fights each.</>} {topGearStrategy.shortlist?<>Refine the top {number(preview.execution.minimumFinalists)} only.</>:<>Refine at least {number(preview.execution.minimumFinalists)}. Alternatives with overlapping or unavailable DPS ranges can also advance.</>}</p>:topGearStrategy.screen&&<p>{preview.count<2?"Screening starts with at least two alternatives.":(preview.execution.skipReason||"No screening needed")+". Running at final precision."}</p>}{preview.count>0&&<p>{number(preview.execution.batches)} {preview.execution.batches===1?"batch":"batches"} {preview.execution.scout?"in the preliminary pass":preview.execution.screening?"in the screening pass":"at final precision"} · Up to {number(preview.execution.batchSize)} alternatives per batch. The equipped setup is measured in each batch.</p>}{preview.execution.rankingsStored&&<p>Rankings are saved to disk to limit memory use.</p>}</div>}</div></div>
        </>}
        {page==='optimize'&&<StatOptimizer value={statSearch} onChange={setStatSearch}/>}
        {page === 'droptimizer' && <><DroptimizerPicker profile={request.profile} ptr={ptrMode} loot={loot} character={character} catalog={catalog} config={dropConfig} onChange={setDropConfig} onSource={chooseDropSource} loadout={activeDropLoadout} onLoadout={(value:string)=>setDropLoadout(value?{profile,value}:null)}/><details className="panel advanced-options"><summary>Custom item list</summary><p>Add one SimC equipment line per item.</p><textarea className="mono compact-textarea" value={customDrops} onChange={e=>setCustomDrops(e.target.value)} aria-label="Custom dropped item list" placeholder="finger1=,id=123456,ilevel=330"/></details></>}
        {page === 'compare' && <div className="panel"><div className="panel-heading"><div><h2>Your comparison setups</h2><p>Enter full equipment lines for the slots you want to change.</p></div><Button small icon={Plus} onClick={() => setSetups(s => [...s, { name: `Setup ${s.length + 1}`, overrides: '' }])}>Add setup</Button></div><div className="setup-grid">{setups.map((setup, i) => <div className="setup-card" key={i}><div className="setup-heading"><span className="setup-number">{String(i + 1).padStart(2, '0')}</span><input aria-label={`Setup ${i + 1} name`} value={setup.name} onChange={e => setSetups(s => s.map((v, n) => n === i ? { ...v, name: e.target.value } : v))} /><button className="icon-button" title="Remove setup" onClick={() => setSetups(s => s.filter((_, n) => n !== i))}><Trash2 size={14} /></button></div><textarea aria-label={`${setup.name} equipment overrides`} className="mono" value={setup.overrides} onChange={e => setSetups(s => s.map((v, n) => n === i ? { ...v, overrides: e.target.value } : v))} placeholder={'# Full SimC equipment directives\n# Item IDs, bonus IDs, item levels, gems, enchants\nhead=,id=123456,ilevel=300\n'} /><select aria-label="Add an existing item" value="" onChange={e => { const item = character?.items?.find((x: any) => x.key === e.target.value); if (item) setSetups(s => s.map((v, n) => n === i ? { ...v, overrides: `${v.overrides}${v.overrides ? '\n' : ''}${item.line}` } : v)); }}><option value="">Add item from your character…</option>{character?.items?.map((item: any) => <option key={item.key} value={item.key}>{pretty(item.slot)} · {item.name} ({item.section})</option>)}</select></div>)}</div></div>}

        {page === 'statweights' && <Notice icon={Gauge}>Scale factors are calculated by additional native SimulationCraft passes. Gear comparisons usually give more reliable equipment decisions, especially for items with special effects.</Notice>}
        {page !== 'advanced' && <div id="simulation-options" className="panel fight-panel"><div className="panel-heading"><div><h2>Simulation Options</h2></div><PrecisionPresets options={options} onPreset={applyPreset}/></div><EncounterControls options={options} onChange={changeOption} cpuCount={bootstrap?.cpuCount}/><button className="text-button restore-options" onClick={()=>setOptions(simulationDefaults(bootstrap?.settings?.threads??options.threads))}>Restore default options</button><details className="advanced-options"><summary><SlidersHorizontal size={14} /> Precision & advanced settings <ChevronDown size={14} /></summary><p className="small muted">Each setup runs until it reaches the target error or iteration limit. A smaller error usually takes longer.</p><button className="text-button precision-help-link" onClick={()=>external('https://github.com/simulationcraft/simc/wiki/StatisticalBehaviour')}>How target error and iterations work</button><div className="form-grid"><Field label="Iteration limit" hint="0 uses the default cap of 1,000,000 per setup."><input type="number" min={0} max={10000000} value={options.iterations} onChange={e => changeOption('iterations', Number(e.target.value))} /></Field><Field label="Target error (%)" hint="0 runs the full iteration limit."><input type="number" min={0} max={10} step="any" value={options.targetError} onChange={e => changeOption('targetError', Number(e.target.value))} /></Field><Field label="Fight length variation" hint="Fraction: 0.2 = ±20%"><input type="number" min={0} max={1} step={0.05} value={options.varyCombatLength} onChange={e => changeOption('varyCombatLength', Number(e.target.value))} /></Field><Field label="Random seed" hint="Recorded for reproducibility"><input type="number" min={1} value={options.seed} onChange={e => changeOption('seed', Number(e.target.value))} /></Field></div><Toggle label="Use PTR data" description="Only works when this engine includes compatible test-realm data." checked={options.ptr} onChange={(v: boolean) => changeOption('ptr', v)} /><Field label="Additional SimC options / raid events" hint="Appended to this simulation; use Advanced for complete control of the script."><textarea className="mono compact-textarea" value={options.extraOptions} onChange={e => changeOption('extraOptions', e.target.value)} placeholder={'# Optional custom encounter directives\n# enemy_fixed_health_percentage=100\n# raid_events+=/movement,first=30,cooldown=60,duration=5'} /></Field></details><details className="advanced-options"><summary><Users size={14} /> Show More Options · {page==='quick'||page==='topgear'?'Raid buffs':'Raid buffs & consumables'} <ChevronDown size={14} /></summary><div className="buff-toolbar"><span>Raid buffs</span><button className="text-button" disabled={encounter.dummy} onClick={() => changeOption('buffs', Object.fromEntries(Object.keys(BUFFS).map(k => [k, true])))}>Optimal</button><button className="text-button" disabled={encounter.dummy} onClick={() => setOptions((o:any)=>({...o,buffs:Object.fromEntries(Object.keys(BUFFS).map(k=>[k,false])),powerInfusionTimes:''}))}>No Buffs</button></div><p className="small muted">Your class may provide its own buffs even when external buffs are disabled.</p>{encounter.dummy&&<p className="notice">Target Dummy disables external buffs and consumables. Your other encounter choices are kept for when you switch back.</p>}<div className="checkbox-grid">{Object.entries(BUFFS).map(([key, label]) => <label key={key}><input type="checkbox" disabled={encounter.dummy} checked={encounter.dummy?false:options.buffs?.[key]!==false} onChange={e => changeOption('buffs', { ...options.buffs, [key]: e.target.checked })} />{label}</label>)}</div>{nerd&&<SpecializedBuffs options={options} encounter={encounter} onChange={changeOption}/>}{page!=='quick'&&page!=='topgear'&&<ConsumablePicker maxRankOnly={settings.maxRankOnly} engineCommit={bootstrap?.engine?.commit} catalog={{...catalog,foodUsage:bootstrap?.foodUsage}} options={options.consumables} onChange={(consumables:any)=>changeOption('consumables',consumables)} nerd={nerd} disabled={encounter.dummy}/>}</details></div>}{page==='quick'&&<ConsumablePicker maxRankOnly={settings.maxRankOnly} engineCommit={bootstrap?.engine?.commit} catalog={{...catalog,foodUsage:bootstrap?.foodUsage}} options={options.consumables} onChange={(consumables:any)=>changeOption('consumables',consumables)} nerd={nerd} disabled={encounter.dummy}/>}
        {previewError && <Notice error>{previewError}</Notice>}{preview?.warnings?.map((warning: string, i: number) => <Notice key={i} icon={AlertTriangle}>{warning}</Notice>)}
        {page!=='advanced'&&<div className="configuration-summary" aria-live="polite"><span>{previewPending?'Calculating valid configurations…':`${number(preview?.total||1)} ${(preview?.total||1)===1?'setup':'setups'} · ${hasPrecisionOverride(options)?'Custom SimC precision':`${preview?.execution?.scout?'Three passes · ':preview?.execution?.screening?'Two passes · ':''}${options.targetError>0?(estimate?.iterationsPerSetup?`about ${number(estimate.iterationsPerSetup)}`:`up to ${number(iterationLimit(options.iterations))}`):number(iterationLimit(options.iterations))} fights per setup${preview?.execution?.screening?' in the final pass':''}`}`}</span><span>{estimate&&!estimate.unavailable?`Estimated ${formatRuntime(estimate.lowSeconds)} to ${formatRuntime(estimate.highSeconds)}`:estimate?.unavailable?'Runtime estimate unavailable':'Estimating runtime…'}{estimate?.source&&<small>{estimate.source}</small>}</span></div>}
        {page==='quick'&&<GeneratedInput profile={profile} options={options}/>}<div className="run-bar"><div><div className="run-bar-label"><span className="status-dot" /> {page === 'advanced' ? 'Ready for your script' : page==='topgear'&&pasteText ? (pasteEditing?'Apply or discard the export above':pasteError?'Fix or discard the export above':'Checking export…') : previewPending ? 'Calculating configurations…' : preview ? `${number(preview.total)} ${preview.total===1?'setup':'setups'} including equipped baseline` : 'Your computer. Your simulation.'}</div><small>{page === 'advanced' ? 'Full native input · live output · saved reports' : `${encounter.fightStyle === 'Dummy' ? 'Target Dummy' : encounter.fightStyle} · ${encounter.fightLength}s · ${encounter.numEnemies} ${Number(encounter.numEnemies)===1?'boss':'bosses'} · ${precisionSummary(options)} · ${options.threads} threads`}</small></div><div className="button-group">{submitting&&<Button danger disabled={submitting==='cancelling'} onClick={cancelPreparation}>{submitting==='cancelling'?'Cancelling…':'Cancel preparation'}</Button>}<Button primary icon={submitting ? LoaderCircle : Play} disabled={!!submitting || (page==='topgear'&&(!!pasteText||!character||switching)) || (page!=='advanced'&&(previewPending||!!previewError)) || !(page === 'advanced' ? script.trim() : profile.trim())} onClick={run}>{submitting ? 'Preparing…' : 'Run Simulation'}<span className="button-key" aria-hidden="true">↵</span></Button></div></div>
      </div>}

      {page === 'history' && <div className="page-enter"><PageTitle title="Simulation History" action={<Button icon={FolderOpen} onClick={() => invoke('openDataFolder')}>Open data folder</Button>} /><div className="panel"><div className="history-toolbar"><div className="search-box"><Search size={16} /><input value={historySearch} onChange={e => setHistorySearch(e.target.value)} placeholder="Search character, tool, date or status…" /></div><select value={historyType} onChange={e => setHistoryType(e.target.value)} aria-label="Filter history by type"><option value="">All simulation types</option>{Object.entries(MODES).map(([key, m]) => <option value={key} key={key}>{m.title}</option>)}</select></div>{jobs.length ? <HistoryTable filterKey={JSON.stringify([historyType,historySearch])} jobs={jobs} matches={historyMatches} modes={MODES} invoke={invoke} rerun={rerun} openJob={openJob} submitting={submitting}
        resetFilters={()=>{setHistorySearch('');setHistoryType('')}}
        onRename={(j:any)=>setDialog({type:'rename',job:j,value:j.name??''})}
        onDelete={async(ids:string[])=>{
          if(jobRef.current&&ids.includes(jobRef.current)){jobRef.current=null;setJobId(null);setJob(null)}
          let removed=0;
          for(const id of ids)if(await invoke('deleteJob',{id}))removed++;
          await refresh();
          return removed;
        }}/> : <Empty title="A clean slate for your next breakthrough" text="Run a simulation to start your local history. Completed reports include the full input, JSON, and native HTML." icon={History} />}</div></div>}
      {page === 'result' && (job ? <Results catalog={catalog} nerd={nerd} job={job} invoke={invoke} onBack={() => navigate('history')} onJob={openJob} onRerun={rerun} submitting={!!submitting} onEditInput={(text:string,line?:number)=>{setScriptError(line?{text,line}:undefined);setScript(text);navigate('advanced');}} /> : <div className="loading-panel"><span className="spinner" /> Opening saved simulation…</div>)}

      {page === 'settings' && <div className="page-enter"><PageTitle title="Settings" /><DataProvenance engine={engine} dataset={bootstrap?.dataset} mode={options.ptr?"ptr":"live"}/><div className="panel"><Toggle label="Online artwork and item descriptions" description="Fetches item IDs/modifiers from Wowhead and public character identity from Raider.IO. Your full SimC profile is never sent. Artwork is cached for offline use." checked={settings.onlineArtwork!==false} onChange={(onlineArtwork:boolean)=>saveSettings({onlineArtwork})}/><Toggle label="Only show max-rank consumables" description="Applies to Quick Sim and Top Gear. Existing selections stay visible." checked={!!settings.maxRankOnly} onChange={(maxRankOnly:boolean)=>saveSettings({maxRankOnly})}/></div><section className="panel interface-settings"><div className="panel-heading"><div><h2>Readability</h2></div></div><Field label="Interface size"><select aria-label="Interface size" value={settings.uiScale??1} onChange={e=>saveSettings({uiScale:Number(e.target.value)})}>{[[.8,'80%'],[1,'100%'],[1.1,'110%'],[1.25,'125%'],[1.5,'150%'],[2,'200%']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field></section><ArtworkSettings items={gearItems} profile={profile} catalog={catalog} online={settings.onlineArtwork!==false} ptr={ptrMode} characterClass={character?.class}/><div className="settings-grid"><section className="panel"><h2>Simulation strategy</h2><Toggle label="Adaptive Droptimizer" checked={!!settings.adaptiveDrops} onChange={(adaptiveDrops:boolean)=>saveSettings({adaptiveDrops})} description="Screen 24 or more drops at high precision settings. Close upgrades may be missed."/><Toggle label="Adaptive Top Gear" checked={!!settings.adaptiveTopGear} onChange={(adaptiveTopGear:boolean)=>saveSettings({adaptiveTopGear})} description="Refine a fixed number of top setups. Large searches start with a shorter pass. Close upgrades may be missed."/></section><section className="panel"><div className="panel-heading"><div><h2><Cpu size={17} /> Local compute</h2><p>{bootstrap?.cpuCount ?? '—'} logical CPU threads detected. One job can use its full thread setting. Concurrent jobs share available threads at batch boundaries.</p></div></div><div className="form-grid two"><Field label="Default CPU threads"><input type="number" min={1} max={bootstrap?.cpuCount ?? 256} defaultValue={settings.threads} key={`threads-${settings.threads}`} onBlur={e => { const threads = Math.min(bootstrap?.cpuCount??256,Math.max(1,Math.round(Number(e.currentTarget.value)||settings.threads))); e.currentTarget.value=String(threads); saveSettings({ threads }); changeOption('threads', threads); }} /></Field><Field label="Simultaneous simulation jobs" hint="Up to 4 jobs. Extra jobs wait for free CPU threads."><input type="number" min={1} max={Math.min(4,bootstrap?.cpuCount??4)} defaultValue={settings.maxJobs} key={`jobs-${settings.maxJobs}`} onBlur={e => {const maxJobs=Math.min(4,bootstrap?.cpuCount??4,Math.max(1,Math.round(Number(e.currentTarget.value)||settings.maxJobs)));e.currentTarget.value=String(maxJobs);saveSettings({maxJobs});}} /></Field><Field label="Profile-set batch size"><input type="number" min={1} max={500} defaultValue={settings.batchSize} key={`batch-${settings.batchSize}`} onBlur={e => saveSettings({ batchSize: Number(e.target.value) })} /></Field><Field label="Job timeout (minutes)"><input type="number" min={1} max={1440} defaultValue={settings.timeoutMinutes} key={`timeout-${settings.timeoutMinutes}`} onBlur={e => saveSettings({ timeoutMinutes: Number(e.target.value) })} /></Field></div><label className="checkbox-label"><input type="checkbox" checked={settings.parallelSets!==false} onChange={e=>saveSettings({parallelSets:e.target.checked})}/> Run compatible setups in parallel</label><p className="small muted">Large batches can split your CPU threads across setups. Each setup keeps the same precision settings. Parallel runs can use more memory.</p><p className="small muted">CPU limits and batching control work and memory growth. A strict operating-system memory limit is not enforced.</p></section><section className="panel"><div className="panel-heading"><div><h2><PackageCheck size={17} /> Engine health</h2><p>Verify the executable and run a small real simulation.</p></div></div><dl className="metadata-list"><dt>Installed</dt><dd>{engine.version ?? 'Not detected'}</dd><dt>Commit</dt><dd className="mono">{engine.commit ?? 'Not recorded'}</dd><dt>Game patch</dt><dd>{engine.patch ?? engine.gameVersion ?? 'See engine report'}</dd><dt>Executable</dt><dd className="mono path-text">{engine.path ?? 'Unavailable'}</dd></dl><Button icon={healthRunning ? LoaderCircle : Activity} disabled={healthRunning} onClick={async () => { setHealthRunning(true); const result = await invoke('health'); if (result) setHealth(result); setHealthRunning(false); }}>{healthRunning ? 'Running validation…' : 'Run engine health check'}</Button>{health && <pre className="health-output">{typeof health === 'string' ? health : JSON.stringify(health, null, 2)}</pre>}</section><section className="panel span-two"><div className="panel-heading"><div><h2><Download size={17} /> Update preferences</h2><p>Application, engine, and loot data are versioned independently.</p></div><button className="text-button" onClick={() => navigate('updates')}>Open Update Center <ArrowRight size={13} /></button></div><div className="two-col settings-columns"><div><Toggle label="Automatically check for updates" description="Checks at startup and at the interval below. Offline simulations remain available." checked={settings.autoCheck !== false} onChange={(autoCheck: boolean) => saveSettings({ autoCheck })} /><Toggle label="Download verified updates automatically" description="Downloads only artifacts accepted by the configured trust policy." checked={settings.autoDownload} onChange={(autoDownload: boolean) => saveSettings({ autoDownload })} /><Toggle label="Install verified updates automatically" description="Activates compatible components when simulations are idle." checked={settings.autoInstall} onChange={(autoInstall: boolean) => saveSettings({ autoInstall })} /><Toggle label="Notify about new game patches" description="Shows compatibility information when upstream metadata is available." checked={settings.notifyPatches !== false} onChange={(notifyPatches: boolean) => saveSettings({ notifyPatches })} /></div><div className="form-grid two"><Field label="Check every"><select value={settings.checkHours ?? 24} onChange={e => saveSettings({ checkHours: Number(e.target.value) })}><option value={6}>6 hours</option><option value={12}>12 hours</option><option value={24}>24 hours (daily)</option><option value={72}>3 days</option><option value={168}>7 days</option></select></Field><Field label="Engine update channel"><select value={settings.channel ?? 'recommended'} onChange={e => saveSettings({ channel: e.target.value })}><option value="recommended">Recommended</option><option value="nightly">Latest Nightly</option></select></Field><Field label="Previous engine versions to keep"><input type="number" min={1} max={10} defaultValue={settings.keepEngines ?? 2} key={`keep-${settings.keepEngines}`} onBlur={e => saveSettings({ keepEngines: Number(e.target.value) })} /></Field><div className="small muted setting-description">Recommended builds are validated by SimLabs. Nightly builds may include regressions; rollback remains available.</div></div></div></section></div></div>}

      {page === 'updates' && <div className="page-enter"><PageTitle title="Update Center" action={<div className="button-group"><Button icon={RefreshCw} disabled={updates.checking || updates.busy} onClick={async () => { await invoke('updates.check'); refresh(); }}>{updates.checking ? 'Checking…' : 'Check for updates'}</Button><Button primary icon={Download} disabled={updates.busy||!updates.configured} title={!updates.configured?'Install a newer downloaded build; automatic updates are not connected.':undefined} onClick={() => invoke('updates.install', { component: 'all' })}>Update All</Button></div>} />{!updates.configured&&<Notice>Automatic updates are not connected for this build. To update, run a newer downloaded installer or extract a newer portable ZIP. Your saved characters and reports are kept separately. Upstream version checks can still show project information.</Notice>}<div className="update-summary"><span className={updates.checking || updates.busy ? 'spinner' : 'summary-icon'}>{!updates.checking && !updates.busy && <ShieldCheck size={19} />}</span><div><strong>{updates.summary ?? 'Update status not checked'}</strong><small>{updates.checkedAt ? `Last checked ${date(updates.checkedAt)}` : 'Available versions are verified when the configured sources respond.'}</small></div><button className="text-button" onClick={() => navigate('settings')}>Update settings <Settings2 size={14} /></button></div><div className="update-grid">{[['app', 'SimLabs Application', Monitor, 'Your desktop workspace'], ['engine', 'SimulationCraft Engine', Cpu, 'The simulation and its embedded game data'], ['data', 'WoW Game Data', Database, 'The separate item and loot catalog']].map(([component, label, Icon, description]: any) => { const info = updates[component] ?? {}; return <div className="panel update-card" key={component}><div className="update-card-icon"><Icon size={25} strokeWidth={1.4} /></div><h2>{label}</h2><p>{description}</p><span className={`update-status ${/available/i.test(info.status ?? '') ? 'available' : /failed|unsupported/i.test(info.status ?? '') ? 'error' : /up to date/i.test(info.status ?? '') ? 'current' : ''}`}>{info.status ?? 'Not checked'}</span><dl className="metadata-list"><dt>Installed version</dt><dd>{String(info.installed ?? (component === 'app' ? bootstrap?.appVersion : component === 'engine' ? engine.version : bootstrap?.dataset?.version) ?? 'Unknown')}</dd><dt>Latest compatible</dt><dd>{String(info.latest ?? 'Not verified')}</dd>{component === 'engine' && <><dt>Channel</dt><dd><select className="inline-select" value={settings.channel ?? 'recommended'} onChange={e => saveSettings({ channel: e.target.value })}><option value="recommended">Recommended</option><option value="nightly">Latest Nightly</option></select></dd><dt>Commit</dt><dd className="mono">{String(info.commit ?? engine.commit ?? 'Unknown').slice(0, 12)}</dd><dt>Verified</dt><dd>{date(info.verifiedAt)}</dd></>}{component === 'data' && <><dt>Game patch</dt><dd>{info.patch ?? bootstrap?.dataset?.patch ?? 'Unknown'}</dd><dt>Season</dt><dd>{info.season ?? bootstrap?.dataset?.season ?? 'Unspecified'}</dd></>}</dl>{info.message && <p className="update-message">{info.message}</p>}<div className="update-card-bottom"><Button small icon={component === 'data' ? RefreshCw : Download} disabled={updates.busy||!updates.configured} title={!updates.configured?'Automatic updates are not connected.':undefined} onClick={() => invoke('updates.install', { component })}>{component === 'app' ? 'Update application' : component === 'engine' ? 'Update SimulationCraft' : 'Refresh game data'}</Button>{component === 'engine' && <button className="text-button" onClick={() => invoke('updates.rollback')}>Roll back</button>}</div>{info.releaseNotes && <details className="release-notes"><summary>Release notes</summary><pre>{typeof info.releaseNotes === 'string' ? info.releaseNotes : JSON.stringify(info.releaseNotes, null, 2)}</pre></details>}</div>; })}</div>{settings.channel === 'nightly' && <Notice icon={AlertTriangle}>Latest Nightly tracks newer upstream builds. These can introduce regressions; retain a previous working engine for rollback.</Notice>}<div className="two-col"><div className="panel"><div className="panel-heading"><div><h2>Upstream & addon</h2></div><GitBranch size={19} /></div><dl className="metadata-list"><dt>Upstream commit</dt><dd className="mono">{updates.upstream?.commit?.slice(0, 12) ?? 'Not checked'}</dd><dt>Nightly discovery</dt><dd>{updates.upstream?.nightlyStatus ?? 'Not checked'}</dd><dt>Addon version</dt><dd>{updates.addon?.version ?? 'Not checked'}</dd></dl>{updates.upstream?.message && <p className="small muted">{updates.upstream.message}</p>}<button className="text-button" onClick={() => external(updates.addon?.url ?? 'https://github.com/simulationcraft/simc-addon')}>Official addon downloads <ExternalLink size={13} /></button></div><div className="panel"><div className="panel-heading"><div><h2>Update checks</h2><p>Downloads are staged outside your active installation.</p></div><ShieldCheck size={20} /></div><ul className="check-list"><li><Check size={14} /> Trusted provenance and SHA-256 verification</li><li><Check size={14} /> Engine validation before activation</li><li><Check size={14} /> Previous engine retained for rollback</li><li><Check size={14} /> Local characters and reports preserved</li></ul><button className="text-button" onClick={() => setShowUpdateLogs(v => !v)}>{showUpdateLogs ? 'Hide' : 'Show'} update logs <ChevronDown size={13} /></button></div></div>{showUpdateLogs && <pre className="raw-output update-log">{updates.logs?.map((l: any) => `${date(l.time)}  ${l.message}`).join('\n') || 'No update log entries yet.'}</pre>}</div>}

      {page === 'about' && <div className="page-enter"><PageTitle title="About SimLabs" /><div className="panel about-hero"><span className="brand-mark large"><FlaskConical size={34} strokeWidth={1.5} /></span><div><h2>SimLabs <span>{bootstrap?.appVersion}</span></h2><span className="open-source-badge"><GitBranch size={12} /> GNU GPL v3 · OPEN SOURCE</span></div></div><div className="two-col"><div className="panel"><div className="panel-heading"><h2>Version & provenance</h2></div><dl className="metadata-list"><dt>SimulationCraft</dt><dd>{engine.version ?? 'Unknown'}</dd><dt>Engine commit</dt><dd className="mono path-text">{engine.commit ?? 'Unknown'}</dd><dt>Game version</dt><dd>{engine.patch ?? engine.gameVersion ?? 'See native engine report'}</dd><dt>Loot snapshot</dt><dd>{bootstrap?.dataset?.version ?? 'Unknown'}</dd><dt>Source repository</dt><dd>{repo ? <button className="text-button" onClick={() => external(repo)}>{repo.replace('https://github.com/', '')} <ExternalLink size={12} /></button> : 'A public repository has not been configured in this build.'}</dd></dl></div><div className="panel"><div className="panel-heading"><h2>Upstream acknowledgments</h2></div><div className="acknowledgment"><strong>SimulationCraft contributors</strong><p>The native simulation engine, profiles, and embedded game mechanics. GNU GPL v3.</p><button className="text-button" onClick={() => external('https://github.com/simulationcraft/simc')}>SimulationCraft source <ExternalLink size={12} /></button></div></div></div>{repo&&<div className="panel community-panel"><div className="button-group"><Button icon={GitBranch} onClick={() => external(repo)}>Source code</Button><Button onClick={() => external(`${repo}/issues/new`)}>Report a bug</Button><Button onClick={() => external(`${repo}/issues/new`)}>Request a feature</Button><Button primary onClick={() => external(`${repo}/blob/main/CONTRIBUTING.md`)}>Contribute</Button></div></div>}</div>}

    </main>
    {activeJobs.length > 0 && page !== 'result' && <button className="active-job-banner" onClick={() => openJob(activeJobs[0].id)}><span className="spinner" /><div><strong>{activeJobs.length} simulation{activeJobs.length !== 1 ? 's' : ''} active</strong><small>{activeJobs[0].progress?.phase ?? pretty(activeJobs[0].status)}</small></div><span>{typeof activeJobs[0].progress?.percent === 'number' ? `${Math.round(activeJobs[0].progress.percent)}%` : ''}</span><ArrowRight size={15} /></button>}
    </div>

    {editingItem&&<ItemEditor item={gearItems.find((row:any)=>row.key===editingItem.item.key)??editingItem.item} targetSlot={editingItem.slot} swap={editingItem.swap} profile={profile} craftedItems={craftedItems} character={character} catalog={catalog} nerd={nerd} onClose={()=>setEditingItem(null)} onSave={async(variant:any)=>{const item=await window.simlabs.invoke('itemVariant',{profile,variant,craftedItems,ptr:ptrMode});setVariants(v=>[...v.filter(i=>i.key!==item.key),item]);selectAlternative(item,editingItem.slot,editingItem.swap);}}/>}
    {drawer && <div className="drawer-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setDrawer(false); }}><aside ref={drawerRef as any} tabIndex={-1} className="character-drawer" role="dialog" aria-modal="true" aria-label="Character library"><div className="drawer-heading"><div><h2>Character library</h2></div><button className="icon-button" aria-label="Close character panel" onClick={() => setDrawer(false)}><X size={20} /></button></div><TabButtons items={[["profile","Import / edit"],["gear","Inspect gear"],["saved","Saved characters"]]} value={drawerTab} onChange={setDrawerTab} label="Character library sections" panelId="character-library-panel"/><div className="drawer-body" id="character-library-panel" role="tabpanel" aria-labelledby={"character-library-panel-tab-"+drawerTab} tabIndex={0}>{drawerTab === 'profile' && <CharacterImport profile={profile} onUse={(text:string)=>{setProfile(text);setDrawer(false);setToast({message:'Character ready. Choose your options and run a simulation.'});}} onSaved={async()=>{await refresh();}} onAdvanced={(text:string)=>{setScript(text);setDrawer(false);navigate('advanced');}}/>}{drawerTab === 'gear' && <>{character ? <><div className="inspect-header"><h3 style={{ color: classColor }}>{character.name}</h3><p>{[pretty(character.race), pretty(character.spec), pretty(character.class)].join(' · ')}</p></div><h4 className="section-kicker">EQUIPPED & INVENTORY</h4><div className="inspected-items">{character.items?.map((item: any) => <details key={item.key}><summary><ItemHover item={item} catalog={catalog} profile={profile} nerd={nerd}><ItemIcon id={item.id} quality={item.quality}/></ItemHover><span><strong>{item.name}</strong><small>{pretty(item.slot)} · {item.section}</small></span><span className="item-ilvl">{item.ilvl ?? '—'}</span><ChevronDown size={13} /></summary><pre>{item.line}</pre>{item.stats && <pre>{JSON.stringify(item.stats, null, 2)}</pre>}</details>)}</div><h4 className="section-kicker">CURRENT TALENTS</h4><pre className="talent-string">{character.talents || 'No talent export detected.'}</pre>{character.loadouts?.length > 0 && <><h4 className="section-kicker">SAVED LOADOUTS</h4>{character.loadouts.map((l: any, i: number) => <details className="loadout-detail" key={i}><summary>{l.name}</summary><pre>{l.value}</pre></details>)}</>}</> : <Empty title="No character imported" text="Paste an export in Import / edit to inspect gear and talents." icon={UserRound} />}</>}{drawerTab === 'saved' && <><div className="saved-roster-intro"><p className="small muted">Import a fresh export after changing gear or talents.</p><Button small icon={Upload} onClick={()=>setDrawerTab('profile')}>Import character</Button></div>{bootstrap?.characters?.length ? <div className="saved-characters">{bootstrap.characters.map((c: any) => <div className="saved-character" key={c.id}><span className="character-avatar" style={{ color: CLASS_COLORS[c.class ?? c.character?.class] ?? '#50d4c4' }}><UserRound size={21} /></span><div><strong>{c.name ?? c.character?.name ?? 'Saved character'}</strong><small>{[pretty(c.spec ?? c.character?.spec), pretty(c.class ?? c.character?.class), c.realm, c.region?.toUpperCase()].filter(Boolean).join(' · ')}</small><small>Saved {date(c.savedAt)} · Local snapshot{c.example?' · Example fixture':''}</small></div><Button small onClick={() => { persist('simlabs.importDraft',c.text ?? c.profile ?? ''); setDrawerTab('profile'); }}>Load</Button><button className="icon-button" title="Delete character" onClick={() => setDialog({ type: 'character', character: c })}><Trash2 size={14} /></button></div>)}</div> : <Empty title="Keep your roster close" text="Save an imported character to switch between your characters without leaving the lab." icon={Users} />}</>}</div></aside></div>}
    {dialog && <div className="modal-backdrop"><div ref={modalRef as any} tabIndex={-1} className="modal" role="dialog" aria-modal="true" aria-label={dialog.type==='rename'?'Rename simulation':'Confirm deletion'}><div className="modal-heading"><h2>{dialog.type === 'rename' ? 'Rename simulation' : dialog.type === 'character' ? 'Delete saved character?' : 'Delete simulation?'}</h2><button className="icon-button" aria-label="Close dialog" onClick={() => setDialog(null)}><X size={18} /></button></div>{dialog.type === 'rename' ? <input data-initial-focus value={dialog.value} onChange={e => setDialog((d: any) => ({ ...d, value: e.target.value }))} aria-label="Simulation name" /> : <p>{dialog.type === 'character' ? 'This removes the saved library entry. Your current import and simulation reports remain available.' : `The local input, results, and reports for “${dialog.job.name}” will be removed.`}</p>}<div className="modal-actions"><Button data-initial-focus onClick={() => setDialog(null)}>Cancel</Button><Button primary={dialog.type === 'rename'} danger={dialog.type !== 'rename'} onClick={async () => { if (dialog.type === 'rename') await invoke('renameJob', { id: dialog.job.id, name: dialog.value }); else if (dialog.type === 'character') await invoke('deleteCharacter', { id: dialog.character.id }); else await invoke('deleteJob', { id: dialog.job.id }); setDialog(null); refresh(); }}>{dialog.type === 'rename' ? 'Save name' : 'Delete'}</Button></div></div></div>}
    {toast && <div className={`toast ${toast.error ? 'error' : ''}`}><span>{toast.error ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}</span><p>{toast.message}</p><button className="icon-button" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={15} /></button></div>}
  </div></ItemModeContext.Provider></ItemInspectionContext.Provider></ArtworkClassContext.Provider>;
}


export function formatRuntime(seconds:number){if(seconds<60)return `${Math.ceil(seconds)} sec`;if(seconds<3600)return `${Math.ceil(seconds/60)} min`;return `${(seconds/3600).toFixed(1)} hr`;}

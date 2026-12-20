import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Download, ImagePlus, RotateCcw, CalendarDays, ChevronLeft, ChevronRight, Printer, Check, ArrowLeft, Plus, Trash2, Copy, LayoutTemplate, LayoutGrid, Ruler, SlidersHorizontal, Palette, Upload, FileText, Files, PenLine, ZoomIn, ZoomOut, Minus, RefreshCw, File, Droplet, Type, X, RectangleVertical } from 'lucide-react';
import { MONTHS, WEEKDAYS, monthCells } from './calendar';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

type MonthDesign={color:string; image:string|null; imageX:number; imageY:number; notes:string; accent:string};
type Project={year:number; orientation:'portrait'|'landscape'; width:number;height:number; margin:number;gap:number; cut:boolean;photoHeight:number; layout:'notes-grid'|'photo-header'; designs:MonthDesign[]};
type DesignMeta={id:string;name:string;year:number;createdAt:number;updatedAt:number};
const SHORT_MONTHS=['Ene.','Feb.','Mar.','Abr.','May.','Jun.','Jul.','Ago.','Sep.','Oct.','Nov.','Dic.'];
const LEGACY_KEY='mundo-inicial.calendar.v1';
const INDEX_KEY='mundo-inicial.calendar.v2.index';
const DEFAULT_IMAGE='/image-example.png';
const designKey=(id:string)=>`mundo-inicial.calendar.v2.design.${id}`;
const fresh=(year=new Date().getFullYear()):Project=>({year,orientation:'portrait',width:100,height:110,margin:10,gap:5,cut:true,photoHeight:130,layout:'notes-grid',designs:MONTHS.map((_,i)=>({color:'#fffdf7',image:i===0?DEFAULT_IMAGE:null,imageX:50,imageY:i===0?0:50,notes:'Nota:',accent:'#5697d2'}))});
function newId(){return `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`}
function parseProject(raw:string|null,year:number):Project{
  try{
    const v=raw?JSON.parse(raw):null;
    if(v&&Array.isArray(v.designs)&&v.designs.length===12){
      const base=fresh(year);
      const legacyDefault=v.layout!=='photo-header'&&Number(v.width)===100&&Number(v.height)===75&&(v.photoHeight==null||Number(v.photoHeight)===118);
      return {
        ...base,
        ...v,
        width:legacyDefault?base.width:(Number.isFinite(Number(v.width))&&Number(v.width)>0?Number(v.width):base.width),
        height:legacyDefault?base.height:(Number.isFinite(Number(v.height))&&Number(v.height)>0?Number(v.height):base.height),
        photoHeight:legacyDefault?base.photoHeight:Math.max(60,Math.min(180,Number(v.photoHeight??v.designs[0]?.photoHeight??base.photoHeight))),
        year,
        designs:v.designs.map((d:Partial<MonthDesign>,i:number)=>{
          const rawImage=d.image?.startsWith('/')?d.image:(i===0?DEFAULT_IMAGE:null);
          const merged={...base.designs[i],...d,image:rawImage==='/Enero.png'?DEFAULT_IMAGE:rawImage};
          if(merged.image===DEFAULT_IMAGE&&Number(d.imageX)===50&&Number(d.imageY)===50)merged.imageY=0;
          return merged;
        }),
      };
    }
  }catch{}
  return fresh(year);
}
function serializeProject(project:Project):string{
  return JSON.stringify({...project,designs:project.designs.map(d=>({...d,image:d.image?.startsWith('/')?d.image:null}))});
}
function loadIndex():DesignMeta[]{
  try{
    const v=JSON.parse(localStorage.getItem(INDEX_KEY)||'null');
    if(v&&Array.isArray(v.designs))return v.designs.filter((m:DesignMeta)=>m&&typeof m.id==='string').map((m:DesignMeta)=>({id:m.id,name:String(m.name||`Calendario ${m.year}`),year:Number(m.year)||new Date().getFullYear(),createdAt:Number(m.createdAt)||Date.now(),updatedAt:Number(m.updatedAt)||Number(m.createdAt)||Date.now()}));
  }catch{}
  return [];
}
function saveIndex(designs:DesignMeta[]){localStorage.setItem(INDEX_KEY,JSON.stringify({version:2,designs}))}
function idbPut(key:string,value:Blob){return new Promise<void>((resolve,reject)=>{const req=indexedDB.open('mundo-inicial-calendar',1);req.onupgradeneeded=()=>req.result.createObjectStore('images');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const tx=db.transaction('images','readwrite');tx.objectStore('images').put(value,key);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}})}
function idbGet(key:string){return new Promise<Blob|null>((resolve,reject)=>{const req=indexedDB.open('mundo-inicial-calendar',1);req.onupgradeneeded=()=>req.result.createObjectStore('images');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const tx=db.transaction('images','readonly'),get=tx.objectStore('images').get(key);get.onsuccess=()=>resolve(get.result instanceof Blob?get.result:null);get.onerror=()=>reject(get.error);tx.oncomplete=()=>db.close()}})}
function idbDelete(key:string){return new Promise<void>((resolve,reject)=>{const req=indexedDB.open('mundo-inicial-calendar',1);req.onupgradeneeded=()=>req.result.createObjectStore('images');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const tx=db.transaction('images','readwrite');tx.objectStore('images').delete(key);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}})}
async function migrateLegacy(){
  if(localStorage.getItem(INDEX_KEY)!==null)return;
  const entries:Array<{key:string;year:number;raw:string}>=[];
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(!key||!(key===LEGACY_KEY||key.startsWith(`${LEGACY_KEY}.`)))continue;
    const raw=localStorage.getItem(key);
    if(!raw)continue;
    let year=NaN;
    if(key.startsWith(`${LEGACY_KEY}.`))year=Number(key.slice(LEGACY_KEY.length+1));
    if(!Number.isFinite(year)){try{year=Number(JSON.parse(raw).year)}catch{}}
    if(Number.isFinite(year)&&year>0)entries.push({key,year,raw});
  }
  const metas:DesignMeta[]=[];
  const used=new Set<string>();
  for(const e of entries){
    let id=`legacy-${e.year}`,n=1;
    while(used.has(id))id=`legacy-${e.year}-${++n}`;
    used.add(id);
    const project=parseProject(e.raw,e.year);
    try{localStorage.setItem(designKey(id),serializeProject(project))}catch{}
    for(let i=0;i<12;i++){
      try{const blob=await idbGet(`${e.year}-${i}`);if(blob)await idbPut(`${id}-${i}`,blob)}catch{}
    }
    const now=Date.now();
    metas.push({id,name:`Calendario ${e.year}`,year:e.year,createdAt:now,updatedAt:now});
  }
  saveIndex(metas);
}

function blobToDataUrl(blob:Blob):Promise<string>{
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(new Error('No se pudo leer una fotografía para el PDF.'));
    reader.readAsDataURL(blob);
  });
}
async function imageSrcToDataUrl(src:string):Promise<string>{
  if(src.startsWith('data:'))return src;
  const response=await fetch(src);
  if(!response.ok)throw new Error('No se pudo cargar una fotografía para el PDF.');
  return blobToDataUrl(await response.blob());
}
async function renderPagePng(svg:SVGSVGElement,widthMm:number,heightMm:number):Promise<Uint8Array>{
  const width=Math.round(widthMm/25.4*240),height=Math.round(heightMm/25.4*240);
  const copy=svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
  copy.setAttribute('width',String(width));
  copy.setAttribute('height',String(height));
  // SVG-as-image blocks external resources (http/blob), so replace each foreignObject
  // photo with an equivalent clipped SVG <image> whose source is embedded as a data URL.
  for(const foreign of Array.from(copy.querySelectorAll('foreignObject'))){
    const div=foreign.querySelector('div'),background=div?.style.backgroundImage,match=background?.match(/^url\(["']?(.*?)["']?\)$/);
    if(!match)continue;
    const rawSrc=match[1].startsWith('blob:')||match[1].startsWith('data:')?match[1]:new URL(match[1],window.location.href).href;
    const src=await imageSrcToDataUrl(rawSrc);
    const photo=new Image();
    await new Promise<void>((resolve,reject)=>{photo.onload=()=>resolve();photo.onerror=()=>reject(new Error('No se pudo cargar una fotografía para el PDF.'));photo.src=src});
    const boxW=Number(foreign.getAttribute('width')),boxH=Number(foreign.getAttribute('height'));
    const scale=Math.max(boxW/photo.naturalWidth,boxH/photo.naturalHeight),drawW=photo.naturalWidth*scale,drawH=photo.naturalHeight*scale;
    const pos=div!.style.backgroundPosition.match(/([\d.]+)%\s+([\d.]+)%/),px=pos?Number(pos[1])/100:.5,py=pos?Number(pos[2])/100:.5;
    const clipId=`pdf-photo-${Math.random().toString(36).slice(2)}`,defs=document.createElementNS('http://www.w3.org/2000/svg','defs'),clip=document.createElementNS('http://www.w3.org/2000/svg','clipPath'),clipRect=document.createElementNS('http://www.w3.org/2000/svg','rect'),image=document.createElementNS('http://www.w3.org/2000/svg','image');
    clip.setAttribute('id',clipId);clipRect.setAttribute('width',String(boxW));clipRect.setAttribute('height',String(boxH));clip.append(clipRect);defs.append(clip);
    const x=-Math.max(0,drawW-boxW)*px,y=-Math.max(0,drawH-boxH)*py;
    image.setAttribute('x',String(x));image.setAttribute('y',String(y));image.setAttribute('width',String(drawW));image.setAttribute('height',String(drawH));
    image.setAttribute('href',src);image.setAttribute('preserveAspectRatio','none');image.setAttribute('clip-path',`url(#${clipId})`);
    foreign.replaceWith(defs,image);
  }
  const style=document.createElementNS('http://www.w3.org/2000/svg','style');
  style.textContent='.calendar-svg{width:100%;height:100%;overflow:hidden}';
  copy.insertBefore(style,copy.firstChild);
  const source=new XMLSerializer().serializeToString(copy);
  const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}));
  try{
    const image=new Image();
    await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('No se pudo convertir la vista previa de la hoja.'));image.src=url});
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');if(!context)throw new Error('No se pudo preparar la página del PDF.');
    context.drawImage(image,0,0,width,height);
    const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error('No se pudo codificar la hoja del PDF.')),'image/png'));
    return new Uint8Array(await png.arrayBuffer());
  }finally{URL.revokeObjectURL(url)}
}
function Calendar({project,month,design,small=false}:{project:Project;month:number;design:MonthDesign;small?:boolean}){
  const cells=monthCells(project.year,month);
  const viewHeight=400*Math.max(1,project.height)/Math.max(1,project.width);
  const photoRatio=Math.max(60,Math.min(180,project.photoHeight))/300;
  const photoH=viewHeight*photoRatio;
  const accent=design.accent||'#5697d2';
  const fontBody="'DM Sans', sans-serif";
  const fontHeading="Manrope, 'DM Sans', sans-serif";
  const photo=design.image
    ?<foreignObject x="0" y="0" width="400" height={photoH}><div style={{width:'100%',height:'100%',backgroundImage:`url("${design.image}")`,backgroundSize:'cover',backgroundPosition:`${design.imageX}% ${design.imageY}%`}}/></foreignObject>
    :<rect x="0" y="0" width="400" height={photoH} fill="#e8edf0"/>;
  if(project.layout==='notes-grid'){
    const lower=viewHeight-photoH;
    const f=Math.max(.78,Math.min(1.12,lower/249));
    const gridTop=photoH+lower*.101;
    const gridBottom=photoH+lower*.924;
    const gridLeft=126.8, gridRight=379.2, colW=(gridRight-gridLeft)/7;
    const rows=Math.max(4,Math.ceil(cells.length/7));
    const rowGap=1.8*f;
    const rowH=(gridBottom-gridTop-(rows-1)*rowGap)/rows;
    const notesLeft=16.8, notesRight=117.6, notesTop=photoH+lower*.431;
    const holiday=month===0?{day:1,lines:['Año','Nuevo']}:null;
    return (
      <svg className={'calendar-svg'+(small?' small':'')} viewBox={`0 0 400 ${viewHeight}`} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
        <rect width="400" height={viewHeight} fill={design.color}/>
        {photo}
        <text x="18" y={gridTop} fontFamily={fontHeading} fontWeight="700" fontSize={17.5*f} fill={accent}>{project.year}</text>
        <text x="18" y={photoH+lower*.284} fontFamily={fontBody} fontWeight="300" fontSize={47*f} fill={accent} letterSpacing="-1.6">{SHORT_MONTHS[month]}</text>
        <line x1="10" x2="117.6" y1={photoH+lower*.342} y2={photoH+lower*.342} stroke={accent} strokeWidth="0.9"/>
        <rect x={notesLeft} y={notesTop} width={notesRight-notesLeft} height={gridBottom-notesTop} fill="none" stroke="#d6d6d1" strokeWidth="0.55"/>
        <text x={notesLeft+5.6} y={notesTop+lower*.048} fontFamily={fontBody} fontSize={8.8*f} fill="#5b5b5b">{design.notes||'Nota:'}</text>
        {WEEKDAYS.map((day,i)=><text key={day} x={gridLeft+(i+.5)*colW} y={gridTop-7*f} textAnchor="middle" fontFamily={fontBody} fontSize={9.6*f} fill="#333">{day}</text>)}
        {cells.map((day,i)=>{
          if(day===null)return null;
          const col=i%7,row=Math.floor(i/7),x=gridLeft+col*colW,y=gridTop+row*(rowH+rowGap);
          const sunday=col===0,isHoliday=holiday?.day===day;
          return <g key={i}>
            <rect x={x} y={y} width={colW} height={rowH} fill={sunday?'#ededeb':'#ffffff'} fillOpacity={sunday?1:.72} stroke="#d7d7d3" strokeWidth="0.5"/>
            <text x={x+colW/2} y={y+rowH*.385} textAnchor="middle" fontFamily={fontBody} fontWeight={sunday||isHoliday?'500':'400'} fontSize={9.8*f} fill={sunday||isHoliday?accent:'#333'}>{day}</text>
            {isHoliday&&holiday.lines.map((line,li)=><text key={line} x={x+colW/2} y={y+rowH*(.76+li*.17)} textAnchor="middle" fontFamily={fontBody} fontSize={4.6*f} fill="#777">{line}</text>)}
          </g>;
        })}
      </svg>
    );
  }
  const panelTop=photoH+12,panelBottom=viewHeight-14,panelLeft=165,panelW=210,panelH=panelBottom-panelTop;
  const rows=Math.max(4,Math.ceil(cells.length/7));
  const headH=22,gridH=panelH-headH-8,rowH=gridH/rows;
  const linesTop=photoH+28,lineGap=Math.max(14,(panelBottom-linesTop-14)/4);
  return (
    <svg className={'calendar-svg'+(small?' small':'')} viewBox={`0 0 400 ${viewHeight}`} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
      <rect width="400" height={viewHeight} rx="10" fill={design.color}/>
      {photo}
      <rect x="0" y="0" width="400" height={photoH} fill={design.image?'#162d2d':'#dce8df'} opacity={design.image?0.18:1}/>
      <text x="25" y={photoH*.32} fontFamily={fontHeading} fontWeight="700" fontSize="17" fill="#fff" stroke="#27362c" strokeOpacity="0.25" strokeWidth="1" paintOrder="stroke">{project.year}</text>
      <text x="25" y={photoH*.68} fontFamily={fontHeading} fontWeight="700" fontSize="29" fill="#fff" stroke="#27362c" strokeOpacity="0.3" strokeWidth="1" paintOrder="stroke">{MONTHS[month]}</text>
      <rect x="25" y={photoH*.8} width="64" height="4" rx="2" fill={accent}/>
      <text x="25" y={photoH+22} fontFamily={fontHeading} fontWeight="600" fontSize="11" fill="#55665b">{design.notes||'Notas'}</text>
      {[0,1,2,3].map(i=><line key={i} x1="25" x2="144" y1={linesTop+i*lineGap} y2={linesTop+i*lineGap} stroke="#d8d8d0" strokeWidth="1"/>)}
      <rect x={panelLeft} y={panelTop} width={panelW} height={panelH} rx="6" fill="#fff" opacity="0.85"/>
      {WEEKDAYS.map((d,i)=><text key={d} x={panelLeft+(i+.5)*panelW/7} y={panelTop+15} textAnchor="middle" fontFamily={fontBody} fontWeight="700" fontSize="8" fill="#77857c">{d}</text>)}
      {cells.map((d,i)=>{
        if(d===null)return null;
        const col=i%7,row=Math.floor(i/7);
        const x=panelLeft+col*panelW/7,y=panelTop+headH+row*rowH;
        return <text key={i} x={x+panelW/14} y={y+rowH*.62} textAnchor="middle" fontFamily={fontBody} fontWeight="500" fontSize="9" fill={col===0?accent:'#445249'}>{d}</text>;
      })}
    </svg>
  );
}

function DesignCard({meta,onOpen,onDuplicate,onDelete}:{meta:DesignMeta;onOpen:(id:string)=>void;onDuplicate:(m:DesignMeta)=>void;onDelete:(m:DesignMeta)=>void}){
  const project=useMemo(()=>parseProject(localStorage.getItem(designKey(meta.id)),meta.year),[meta.id,meta.year,meta.updatedAt]);
  const [image,setImage]=useState<string|null>(null);
  useEffect(()=>{
    let alive=true,url:string|null=null;
    idbGet(`${meta.id}-0`).then(blob=>{if(alive&&blob){url=URL.createObjectURL(blob);setImage(url)}}).catch(()=>{});
    return()=>{alive=false;if(url)URL.revokeObjectURL(url)};
  },[meta.id,meta.updatedAt]);
  const preview={...project.designs[0],image:image||project.designs[0].image};
  const open=()=>onOpen(meta.id);
  const onKey=(e:KeyboardEvent<HTMLElement>)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
  return (
    <article className="design-card">
      <div className="design-card-preview" role="button" tabIndex={0} aria-label={`Editar ${meta.name}`} onClick={open} onKeyDown={onKey}>
        <div className="design-card-frame" style={{aspectRatio:`${Math.max(1,project.width)} / ${Math.max(1,project.height)}`}}>
          <Calendar project={project} month={0} design={preview} small/>
        </div>
      </div>
      <div className="design-card-body">
        <div className="design-card-info" role="button" tabIndex={0} onClick={open} onKeyDown={onKey}>
          <strong>{meta.name}</strong>
          <span>{meta.year} · Editado {new Date(meta.updatedAt).toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric'})}</span>
        </div>
        <div className="design-card-actions">
          <button type="button" title="Duplicar diseño" aria-label={`Duplicar ${meta.name}`} onClick={()=>onDuplicate(meta)}><Copy size={14}/></button>
          <button type="button" title="Eliminar diseño" aria-label={`Eliminar ${meta.name}`} className="danger" onClick={()=>onDelete(meta)}><Trash2 size={14}/></button>
        </div>
      </div>
    </article>
  );
}

export default function App(){
  const [ready,setReady]=useState(false);
  const [index,setIndex]=useState<DesignMeta[]>([]);
  const [view,setView]=useState<'home'|'editor'>('home');
  const [activeId,setActiveId]=useState<string|null>(null);
  const [designName,setDesignName]=useState('');
  const [project,setProject]=useState<Project|null>(null);
  const [active,setActive]=useState(0);
  const [zoom,setZoom]=useState(1);
  const [saved,setSaved]=useState(false);
  const [selectedPage,setSelectedPage]=useState<number|null>(null);
  const [tool,setTool]=useState<'photo'|'color'|'notes'|'accent'|null>(null);
  const [headerTool,setHeaderTool]=useState<'layout'|'orientation'|'size'|'grid'|'page'|null>(null);
  const [newYear,setNewYear]=useState(()=>new Date().getFullYear());
  const [newName,setNewName]=useState(()=>`Calendario ${new Date().getFullYear()}`);

  useEffect(()=>{
    let alive=true;
    (async()=>{
      try{await migrateLegacy()}catch{}
      const list=loadIndex();
      if(!alive)return;
      setIndex(list);
      setReady(true);
    })();
    return()=>{alive=false};
  },[]);

  useEffect(()=>{
    if(view!=='editor'||!activeId)return;
    let alive=true;
    const id=activeId;
    Promise.all(MONTHS.map((_,i)=>idbGet(`${id}-${i}`).catch(()=>null))).then(images=>{
      if(!alive)return;
      setProject(p=>p?{...p,designs:p.designs.map((design,i)=>images[i]?{...design,image:URL.createObjectURL(images[i]!)}:design)}:p);
    });
    return()=>{alive=false};
  },[activeId,view]);

  function persistDesign(id:string,p:Project,name:string){
    const clean=name.trim()||`Calendario ${p.year}`;
    const now=Date.now();
    localStorage.setItem(designKey(id),serializeProject(p));
    setIndex(prev=>{
      const exists=prev.some(m=>m.id===id);
      const next=exists?prev.map(m=>m.id===id?{...m,name:clean,year:p.year,updatedAt:now}:m):[...prev,{id,name:clean,year:p.year,createdAt:now,updatedAt:now}];
      saveIndex(next);
      return next;
    });
  }

  useEffect(()=>{
    if(view!=='editor'||!project||!activeId)return;
    const id=activeId;
    setSaved(false);
    const t=window.setTimeout(()=>{
      try{persistDesign(id,project,designName);setSaved(true)}
      catch{alert('No se pudo guardar el diseño en este navegador.')}
    },350);
    return()=>clearTimeout(t);
  },[project,designName,activeId,view]);

  const pages=useMemo(()=>{
    if(!project)return {pw:210,ph:297,cols:0,rows:0,capacity:0};
    const pw=project.orientation==='portrait'?210:297,ph=project.orientation==='portrait'?297:210;
    const margin=Math.max(0,Number.isFinite(project.margin)?project.margin:0),gap=Math.max(0,Number.isFinite(project.gap)?project.gap:0);
    const valid=Number.isFinite(project.width)&&Number.isFinite(project.height)&&project.width>0&&project.height>0;
    const cols=valid?Math.max(0,Math.floor((pw-2*margin+gap)/(project.width+gap))):0;
    const rows=valid?Math.max(0,Math.floor((ph-2*margin+gap)/(project.height+gap))):0;
    return {pw,ph,cols,rows,capacity:cols*rows};
  },[project]);

  function flushSave(){
    if(view==='editor'&&project&&activeId){
      try{persistDesign(activeId,project,designName)}catch{}
    }
  }

  function goHome(){
    flushSave();
    setView('home');
    setActiveId(null);
    setProject(null);
    setSelectedPage(null);
    setTool(null);
    setHeaderTool(null);
    setActive(0);
    setZoom(1);
  }

  function openDesign(id:string){
    const meta=index.find(m=>m.id===id);
    if(!meta)return;
    const p=parseProject(localStorage.getItem(designKey(id)),meta.year);
    setActiveId(id);
    setDesignName(meta.name);
    setProject(p);
    setActive(0);
    setZoom(1);
    setSelectedPage(null);
    setTool(null);
    setHeaderTool(null);
    setSaved(false);
    setView('editor');
  }

  function changeNewYear(value:number){
    setNewYear(value);
    setNewName(prev=>{
      const t=prev.trim();
      return !t||/^Calendario \d{4}$/.test(t)?`Calendario ${Number.isFinite(value)&&value>0?Math.floor(value):''}`.trim():prev;
    });
  }

  function createDesign(e:FormEvent){
    e.preventDefault();
    const year=Math.floor(Number(newYear));
    if(!Number.isFinite(year)||year<1900||year>2200){alert('Ingresa un año válido (entre 1900 y 2200).');return}
    const name=newName.trim()||`Calendario ${year}`;
    const id=newId();
    const p=fresh(year);
    const now=Date.now();
    const meta:DesignMeta={id,name,year,createdAt:now,updatedAt:now};
    try{
      localStorage.setItem(designKey(id),serializeProject(p));
      const next=[meta,...index];
      saveIndex(next);
      setIndex(next);
    }catch{alert('No se pudo guardar el diseño en este navegador.');return}
    setActiveId(id);
    setDesignName(name);
    setProject(p);
    setActive(0);
    setZoom(1);
    setSelectedPage(null);
    setTool(null);
    setHeaderTool(null);
    setSaved(true);
    setView('editor');
  }

  async function duplicateDesign(meta:DesignMeta){
    try{
      const p=parseProject(localStorage.getItem(designKey(meta.id)),meta.year);
      const id=newId(),now=Date.now();
      const copy:DesignMeta={id,name:`${meta.name} (copia)`,year:p.year,createdAt:now,updatedAt:now};
      localStorage.setItem(designKey(id),serializeProject(p));
      for(let i=0;i<12;i++){
        try{const blob=await idbGet(`${meta.id}-${i}`);if(blob)await idbPut(`${id}-${i}`,blob)}catch{}
      }
      setIndex(prev=>{const next=[copy,...prev];saveIndex(next);return next});
    }catch{alert('No se pudo duplicar el diseño.')}
  }

  async function deleteDesign(meta:DesignMeta){
    if(!window.confirm(`¿Eliminar el diseño "${meta.name}"? Esta acción no se puede deshacer.`))return;
    const next=index.filter(m=>m.id!==meta.id);
    try{saveIndex(next);localStorage.removeItem(designKey(meta.id))}catch{}
    setIndex(next);
    for(let i=0;i<12;i++){try{await idbDelete(`${meta.id}-${i}`)}catch{}}
  }

  if(!ready)return <div className="app-shell"><header className="topbar"><div className="brand"><div className="brand-icon"><CalendarDays size={21}/></div><div><strong>Mundo Inicial</strong><span>Generador de calendarios</span></div></div></header><main><div className="home-loading">Cargando diseños…</div></main></div>;

  if(view==='home'||!project||!activeId){
    const years=[...new Set(index.map(m=>m.year))].sort((a,b)=>b-a);
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="brand"><div className="brand-icon"><CalendarDays size={21}/></div><div><strong>Mundo Inicial</strong><span>Generador de calendarios</span></div></div>
          <div className="save-state"><span className="save-dot"/>{index.length} {index.length===1?'diseño guardado':'diseños guardados'}</div>
        </header>
        <main>
          <section className="intro home-intro">
            <div><div className="eyebrow">TUS CALENDARIOS</div><h1>Mis diseños</h1><p>Crea calendarios independientes por año, guárdalos y edítalos cuando quieras.</p></div>
            <form className="new-design-card" onSubmit={createDesign}>
              <div className="new-design-fields">
                <label>NOMBRE<input aria-label="Nombre del nuevo diseño" value={newName} onChange={e=>setNewName(e.target.value)} placeholder={`Calendario ${newYear}`}/></label>
                <label>AÑO<input aria-label="Año del nuevo diseño" type="number" value={newYear} onChange={e=>changeNewYear(Number(e.target.value))}/></label>
              </div>
              <button className="primary" type="submit"><Plus size={16}/> Crear diseño</button>
            </form>
          </section>
          {index.length===0
            ?<section className="empty-designs"><div className="empty-icon"><CalendarDays size={26}/></div><h2>Aún no tienes diseños</h2><p>Crea tu primer calendario con el formulario de arriba para empezar a editarlo.</p></section>
            :years.map(year=>{
              const list=index.filter(m=>m.year===year).sort((a,b)=>b.updatedAt-a.updatedAt);
              return (
                <section className="designs-section" key={year}>
                  <div className="designs-head"><div><div className="eyebrow">CALENDARIOS</div><h2>{year}</h2></div><span>{list.length} {list.length===1?'diseño':'diseños'}</span></div>
                  <div className="designs-grid">{list.map(meta=><DesignCard key={meta.id} meta={meta} onOpen={openDesign} onDuplicate={duplicateDesign} onDelete={deleteDesign}/>)}</div>
                </section>
              );
            })}
        </main>
        <footer><span>MUNDO INICIAL <i>·</i> Hecho para imprimir con cariño</span><span>Tus diseños se guardan en este dispositivo</span></footer>
      </div>
    );
  }

  const d=project.designs[active];
  const previewWidth=Math.min(560,480*Math.max(1,project.width)/Math.max(1,project.height));

  function update<K extends keyof Project>(key:K,value:Project[K]){
    if(key==='year'){
      const y=Math.floor(Number(value));
      if(!Number.isFinite(y)||y<1900||y>2200)return;
      setProject(p=>p?{...p,year:y}:p);
      return;
    }
    setProject(p=>p?{...p,[key]:value}:p);
  }

  function updateMonth(patch:Partial<MonthDesign>){
    setProject(p=>p?{...p,designs:p.designs.map((x,i)=>i===active?{...x,...patch}:x)}:p);
  }

  async function upload(file?:File){
    if(!file||!activeId)return;
    if(!file.type.startsWith('image/')){alert('Selecciona un archivo de imagen.');return}
    const key=`${activeId}-${active}`;
    try{await idbPut(key,file);updateMonth({image:URL.createObjectURL(file),imageX:50,imageY:50})}
    catch{const reader=new FileReader();reader.onload=()=>updateMonth({image:String(reader.result),imageX:50,imageY:50});reader.readAsDataURL(file)}
  }

  async function resetMonth(){
    if(!activeId||!project)return;
    try{await idbDelete(`${activeId}-${active}`)}catch{}
    updateMonth(fresh(project.year).designs[active]);
  }

  async function exportPdf(){
    if(!project)return;
    if(!pages.capacity){alert('El calendario no cabe en la hoja A4 con estas dimensiones. Ajusta tamaño o márgenes.');return}
    try{
      const svgs=Array.from(document.querySelectorAll<SVGSVGElement>('.print-page-svg'));
      if(svgs.length!==Math.ceil(12/pages.capacity))throw new Error('No se encontraron todas las hojas de la vista previa.');
      const pdf=await PDFDocument.create(),mm=72/25.4;
      for(const svg of svgs){
        const png=await renderPagePng(svg,pages.pw,pages.ph),image=await pdf.embedPng(png),page=pdf.addPage([pages.pw*mm,pages.ph*mm]);
        page.drawImage(image,{x:0,y:0,width:pages.pw*mm,height:pages.ph*mm});
      }
      const bytes=await pdf.save(),buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,url=URL.createObjectURL(new Blob([buffer],{type:'application/pdf'})),link=document.createElement('a');
      link.href=url;link.download=`calendario_${project.year}.pdf`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){alert(`No se pudo generar el PDF: ${e instanceof Error?e.message:'error desconocido'}`)}
  }

  const printPageSvg=(pageIndex:number,className='print-page-svg')=><svg className={className} style={className==='print-page-full'?{width:`${Math.min(window.innerWidth*.82,window.innerHeight*.76*pages.pw/pages.ph)}px`}:undefined} viewBox={`0 0 ${pages.pw} ${pages.ph}`} role="img" aria-label={`Vista completa de hoja ${pageIndex+1}`}><rect width={pages.pw} height={pages.ph} fill="#fff"/>{Array.from({length:Math.min(pages.capacity,12-pageIndex*pages.capacity)},(_,localIndex)=>{const index=pageIndex*pages.capacity+localIndex,row=Math.floor(localIndex/pages.cols),col=localIndex%pages.cols,x=project.margin+col*(project.width+project.gap),y=project.margin+row*(project.height+project.gap);return <g key={index}><svg x={x} y={y} width={project.width} height={project.height} viewBox={`0 0 400 ${400*Math.max(1,project.height)/Math.max(1,project.width)}`} preserveAspectRatio="none"><Calendar project={project} month={index} design={project.designs[index]}/></svg>{project.cut&&<rect x={x} y={y} width={project.width} height={project.height} fill="none" stroke="#aeb7ae" strokeWidth=".25" strokeDasharray="1 1"/>}</g>})}</svg>;
  const go=(step:number)=>setActive(i=>(i+step+12)%12);

  return (
    <div className="app-shell editor-shell">
      {headerTool&&<div className="header-pop-backdrop" onClick={()=>setHeaderTool(null)}/>}
      <header className="topbar editor-topbar">
        <div className="brand"><div className="brand-icon"><CalendarDays size={21}/></div><div><strong>Mundo Inicial</strong><span>Generador de calendarios</span></div></div>
        <div className="topbar-pills">
          <span className="pill"><CalendarDays size={14}/> 12 meses</span>
          <span className="pill"><LayoutGrid size={14}/> {pages.capacity || '—'} por hoja</span>
          <span className="pill"><Files size={14}/> {pages.capacity?Math.ceil(12/pages.capacity):'—'} hojas A4</span>
          <span className={'pill status'+(saved?' ok':'')}>{saved?<Check size={14}/>:<RefreshCw size={14} className="spin"/>} {saved?'Guardado':'Guardando…'}</span>
        </div>
        <div className="header-tools" role="toolbar" aria-label="Configuración general">
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='layout'?' active':'')} aria-label="Diseño del calendario" aria-expanded={headerTool==='layout'} title="Diseño del calendario" onClick={()=>setHeaderTool(t=>t==='layout'?null:'layout')}><LayoutTemplate size={17}/></button>
            {headerTool==='layout'&&<div className="editor-popover" role="dialog" aria-label="Diseño del calendario">
              <div className="panel-head">
                <div className="settings-title"><div className="settings-icon"><LayoutTemplate size={18}/></div><div><div className="eyebrow">CONFIGURACIÓN GENERAL</div><h3>Diseño</h3></div></div>
                <button type="button" className="panel-close" aria-label="Cerrar diseño del calendario" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                <div className="section-label"><LayoutTemplate size={13}/> DISEÑO DEL CALENDARIO</div>
                <div className="layout-thumbs" role="radiogroup" aria-label="Diseño global del calendario">
                  {([['notes-grid','Nota lateral'],['photo-header','Fotografía superior']] as const).map(([value,label])=>(
                    <button key={value} type="button" role="radio" aria-checked={project.layout===value} aria-label={`Diseño ${label}`} className={'layout-thumb'+(project.layout===value?' selected':'')} onClick={()=>update('layout',value)}>
                      <span className="layout-thumb-frame" style={{aspectRatio:`${Math.max(1,project.width)} / ${Math.max(1,project.height)}`}}><Calendar project={{...project,layout:value}} month={active} design={d} small/></span>
                      <span className="layout-thumb-label">{label}</span>
                    </button>
                  ))}
                </div>
                <label className="photo-height">
                  <span>Altura de fotografía <strong>{Math.round(project.photoHeight/3)}%</strong></span>
                  <input type="range" min="60" max="180" value={project.photoHeight} onChange={e=>update('photoHeight',Number(e.target.value))}/>
                </label>
                <p className="tool-hint">El diseño y la altura de fotografía se aplican a todos los meses.</p>
              </div>
            </div>}
          </div>
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='orientation'?' active':'')} aria-label="Orientación de hoja" aria-expanded={headerTool==='orientation'} title="Orientación de hoja" onClick={()=>setHeaderTool(t=>t==='orientation'?null:'orientation')}><RectangleVertical size={17}/></button>
            {headerTool==='orientation'&&<div className="editor-popover" role="dialog" aria-label="Orientación de hoja">
              <div className="panel-head">
                <div className="settings-title"><div className="settings-icon"><RectangleVertical size={18}/></div><div><div className="eyebrow">CONFIGURACIÓN GENERAL</div><h3>Orientación</h3></div></div>
                <button type="button" className="panel-close" aria-label="Cerrar orientación" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                <div className="section-label"><RectangleVertical size={13}/> ORIENTACIÓN DE HOJA</div>
                <div className="segmented">
                  <button type="button" className={project.orientation==='portrait'?'on':''} onClick={()=>update('orientation','portrait')}><span className="paper-icon portrait"/>Vertical</button>
                  <button type="button" className={project.orientation==='landscape'?'on':''} onClick={()=>update('orientation','landscape')}><span className="paper-icon landscape"/>Horizontal</button>
                </div>
                <p className="tool-hint">Define si la hoja A4 de impresión es vertical u horizontal.</p>
              </div>
            </div>}
          </div>
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='size'?' active':'')} aria-label="Tamaño del calendario" aria-expanded={headerTool==='size'} title="Tamaño del calendario" onClick={()=>setHeaderTool(t=>t==='size'?null:'size')}><Ruler size={17}/></button>
            {headerTool==='size'&&<div className="editor-popover" role="dialog" aria-label="Tamaño del calendario">
              <div className="panel-head">
                <div className="settings-title"><div className="settings-icon"><Ruler size={18}/></div><div><div className="eyebrow">CONFIGURACIÓN GENERAL</div><h3>Tamaño</h3></div></div>
                <button type="button" className="panel-close" aria-label="Cerrar tamaño" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                <div className="section-label"><Ruler size={13}/> TAMAÑO DEL CALENDARIO <small>milímetros</small></div>
                <div className="dimension-fields">
                  <label>Ancho<input type="number" min="20" value={project.width} onChange={e=>update('width',Number(e.target.value))}/></label>
                  <span>×</span>
                  <label>Alto<input type="number" min="20" value={project.height} onChange={e=>update('height',Number(e.target.value))}/></label>
                </div>
                <p className="tool-hint">Tamaño de cada mes en milímetros dentro de la hoja A4.</p>
              </div>
            </div>}
          </div>
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='grid'?' active':'')} aria-label="Distribución en A4" aria-expanded={headerTool==='grid'} title="Distribución en A4" onClick={()=>setHeaderTool(t=>t==='grid'?null:'grid')}><LayoutGrid size={17}/></button>
            {headerTool==='grid'&&<div className="editor-popover" role="dialog" aria-label="Distribución en A4">
              <div className="panel-head">
                <div className="settings-title"><div className="settings-icon"><LayoutGrid size={18}/></div><div><div className="eyebrow">CONFIGURACIÓN GENERAL</div><h3>Distribución A4</h3></div></div>
                <button type="button" className="panel-close" aria-label="Cerrar distribución" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                <div className="section-label"><LayoutGrid size={13}/> DISTRIBUCIÓN EN A4</div>
                <div className="print-stats">
                  <div><strong>{pages.capacity}</strong><span>por hoja</span></div>
                  <div><strong>{pages.capacity?Math.ceil(12/pages.capacity):'—'}</strong><span>hojas totales</span></div>
                  <div><strong>{pages.cols} × {pages.rows}</strong><span>columnas × filas</span></div>
                </div>
                {!pages.capacity&&<div className="error-box">El calendario excede el área imprimible.</div>}
                <p className="tool-hint">Calculado automáticamente según el tamaño de cada mes, el margen y la separación.</p>
              </div>
            </div>}
          </div>
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='page'?' active':'')} aria-label="Ajustes de página" aria-expanded={headerTool==='page'} title="Ajustes de página" onClick={()=>setHeaderTool(t=>t==='page'?null:'page')}><SlidersHorizontal size={17}/></button>
            {headerTool==='page'&&<div className="editor-popover" role="dialog" aria-label="Ajustes de página">
              <div className="panel-head">
                <div className="settings-title"><div className="settings-icon"><SlidersHorizontal size={18}/></div><div><div className="eyebrow">CONFIGURACIÓN GENERAL</div><h3>Ajustes de página</h3></div></div>
                <button type="button" className="panel-close" aria-label="Cerrar ajustes de página" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                <div className="section-label"><SlidersHorizontal size={13}/> MÁRGENES Y CORTE <small>mm</small></div>
                <div className="mini-fields">
                  <label>Margen<input type="number" min="0" value={project.margin} onChange={e=>update('margin',Number(e.target.value))}/></label>
                  <label>Separación<input type="number" min="0" value={project.gap} onChange={e=>update('gap',Number(e.target.value))}/></label>
                </div>
                <label className="check-row"><input type="checkbox" checked={project.cut} onChange={e=>update('cut',e.target.checked)}/> Mostrar líneas de corte</label>
              </div>
              <div className="paper-preview">
                <div className="paper-sheet"><div className="paper-grid" style={{gridTemplateColumns:`repeat(${Math.max(1,Math.min(4,pages.cols))},1fr)`}}>{Array.from({length:Math.min(12,pages.capacity)},(_,i)=><span key={i}/>)}</div></div>
                <p>Previsualización de hoja A4<br/><b>{pages.pw} × {pages.ph} mm</b></p>
              </div>
              <button className="export-wide" onClick={exportPdf}><Download size={16}/> Descargar calendario PDF</button>
            </div>}
          </div>
        </div>
        <button className="primary" onClick={exportPdf}><Download size={17}/> Exportar PDF</button>
      </header>

      <div className="editor-bar">
        <button className="back-link" onClick={goHome}><ChevronLeft size={17}/> Mis diseños</button>
        <div className="design-title-field">
          <PenLine size={15}/>
          <input className="design-name-input" aria-label="Nombre del diseño" title="Nombre del diseño" value={designName} onChange={e=>setDesignName(e.target.value)} placeholder={`Calendario ${project.year}`}/>
        </div>
        <div className="year-stepper" title="Año del calendario">
          <span>Año</span>
          <button type="button" aria-label="Año anterior" onClick={()=>update('year',project.year-1)}><Minus size={14}/></button>
          <input aria-label="Año" type="number" value={project.year} onChange={e=>update('year',Number(e.target.value))}/>
          <button type="button" aria-label="Año siguiente" onClick={()=>update('year',project.year+1)}><Plus size={14}/></button>
        </div>
      </div>

      <main>
        <section className={'editor-main'+(tool?' has-panel':'')}>
          <nav className="editor-rail" aria-label="Herramientas del mes">
            <div className="rail-group">
              <button type="button" className={'rail-btn'+(tool==='photo'?' active':'')} aria-label="Fotografía del mes" aria-pressed={tool==='photo'} title="Fotografía del mes" onClick={()=>setTool(t=>t==='photo'?null:'photo')}><ImagePlus size={18}/></button>
              <button type="button" className={'rail-btn'+(tool==='color'?' active':'')} aria-label="Color de fondo" aria-pressed={tool==='color'} title="Color de fondo" onClick={()=>setTool(t=>t==='color'?null:'color')}><Palette size={18}/></button>
              <button type="button" className={'rail-btn'+(tool==='notes'?' active':'')} aria-label="Título de notas" aria-pressed={tool==='notes'} title="Título de notas" onClick={()=>setTool(t=>t==='notes'?null:'notes')}><Type size={18}/></button>
              <button type="button" className={'rail-btn'+(tool==='accent'?' active':'')} aria-label="Color de acento" aria-pressed={tool==='accent'} title="Color de acento" onClick={()=>setTool(t=>t==='accent'?null:'accent')}><Droplet size={18}/></button>
            </div>
            <span className="rail-divider"/>
            <button type="button" className="rail-btn danger" aria-label="Restablecer este mes" title="Restablecer este mes" onClick={resetMonth}><RotateCcw size={18}/></button>
          </nav>

          {tool&&<aside className="settings editor-panel" aria-label="Opciones del mes">
            <div className="panel-head">
              <div className="settings-title">
                <div className="settings-icon">
                  {tool==='photo'?<ImagePlus size={18}/>:tool==='color'?<Palette size={18}/>:tool==='notes'?<Type size={18}/>:<Droplet size={18}/>}
                </div>
                <div>
                  <div className="eyebrow">MES {String(active+1).padStart(2,'0')} · {project.year}</div>
                  <h3>{tool==='photo'?'Fotografía':tool==='color'?'Color de fondo':tool==='notes'?'Notas del mes':'Color de acento'}</h3>
                </div>
              </div>
              <button type="button" className="panel-close" aria-label="Cerrar opciones" onClick={()=>setTool(null)}><X size={16}/></button>
            </div>

            {tool==='photo'&&<div className="setting-block">
              <div className="section-label"><ImagePlus size={13}/> FOTOGRAFÍA DE {MONTHS[active].toUpperCase()}</div>
              <label className="upload-box">
                <input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0])}/>
                <Upload size={16}/><span>{d.image?'Cambiar fotografía':'Subir fotografía'}</span>
              </label>
              {d.image&&<div className="photo-position">
                <label><span>Posición horizontal <strong>{d.imageX}%</strong></span><input type="range" min="0" max="100" value={d.imageX} onChange={e=>updateMonth({imageX:Number(e.target.value)})}/></label>
                <label><span>Posición vertical <strong>{d.imageY}%</strong></span><input type="range" min="0" max="100" value={d.imageY} onChange={e=>updateMonth({imageY:Number(e.target.value)})}/></label>
              </div>}
              <p className="tool-hint">La fotografía y su posición se aplican solo a {MONTHS[active]}.</p>
            </div>}

            {tool==='color'&&<div className="setting-block">
              <div className="section-label"><Palette size={13}/> COLOR DE FONDO DEL MES</div>
              <div className="color-row panel-color-row">
                <label>Elige un color</label>
                <div className="color-picks">
                  {['#fffdf7','#f8e7e1','#e5eef0','#edf1df','#f4eee2'].map(c=><button key={c} type="button" aria-label={`Color ${c}`} className={d.color===c?'selected':''} style={{background:c}} onClick={()=>updateMonth({color:c})}/>)}
                </div>
              </div>
              <label className="field-label">COLOR PERSONALIZADO
                <div className="accent-input"><input aria-label="Color de fondo" type="color" value={d.color} onChange={e=>updateMonth({color:e.target.value})}/><span>{d.color.toUpperCase()}</span></div>
              </label>
              <p className="tool-hint">Se aplica al fondo de {MONTHS[active]} cuando no hay fotografía encima.</p>
            </div>}

            {tool==='notes'&&<div className="setting-block">
              <div className="section-label"><Type size={13}/> TÍTULO DEL ÁREA DE NOTAS</div>
              <label className="field-label">TÍTULO DEL ÁREA DE NOTAS<input value={d.notes} onChange={e=>updateMonth({notes:e.target.value})}/></label>
              <p className="tool-hint">Las fechas y los días festivos se actualizan automáticamente al cambiar el año.</p>
            </div>}

            {tool==='accent'&&<div className="setting-block">
              <div className="section-label"><Droplet size={13}/> COLOR DE ACENTO DEL MES</div>
              <label className="field-label">COLOR DE ACENTO
                <div className="accent-input"><input type="color" value={d.accent} onChange={e=>updateMonth({accent:e.target.value})}/><span>{d.accent.toUpperCase()}</span></div>
              </label>
              <p className="tool-hint">Se usa en los detalles decorativos de {MONTHS[active]}.</p>
            </div>}
          </aside>}

          <div className="editor-column">
            <div className="canvas-card">
              <div className="canvas-head">
                <div><div className="eyebrow">EDITANDO MES {String(active+1).padStart(2,'0')} DE 12</div><h2>{MONTHS[active]} <span>{project.year}</span></h2></div>
                <div className="month-arrows">
                  <button type="button" aria-label="Mes anterior" onClick={()=>go(-1)}><ChevronLeft size={17}/></button>
                  <button type="button" aria-label="Mes siguiente" onClick={()=>go(1)}><ChevronRight size={17}/></button>
                </div>
              </div>

              <div className="month-strip" role="tablist" aria-label="Meses del calendario">
                {MONTHS.map((name,i)=>(
                  <button key={name} type="button" role="tab" aria-selected={active===i} aria-label={`${name} ${project.year}`} className={'month-chip'+(active===i?' active':'')} onClick={()=>setActive(i)}>
                    <span className="month-chip-num">{String(i+1).padStart(2,'0')}</span>
                    <span className="month-chip-name">{SHORT_MONTHS[i]}</span>
                    <i style={{background:project.designs[i].accent}}/>
                  </button>
                ))}
              </div>

              <div className="preview-stage">
                <div className="preview-card" style={{width:`${Math.round(previewWidth*zoom)}px`,aspectRatio:`${Math.max(1,project.width)} / ${Math.max(1,project.height)}`}}><Calendar project={project} month={active} design={d}/></div>
                <div className="zoom-control">
                  <button type="button" aria-label="Alejar vista" onClick={()=>setZoom(z=>Math.max(.7,Math.round((z-.1)*10)/10))}><ZoomOut size={14}/></button>
                  <span>{Math.round(zoom*100)}%</span>
                  <button type="button" aria-label="Acercar vista" onClick={()=>setZoom(z=>Math.min(1.3,Math.round((z+.1)*10)/10))}><ZoomIn size={14}/></button>
                </div>
              </div>

              <div className="canvas-foot">
                <div className="canvas-meta">
                  <span><Ruler size={13}/> {project.width} × {project.height} mm</span>
                  <span><FileText size={13}/> A4 {project.orientation==='portrait'?'vertical':'horizontal'}</span>
                </div>
                <button type="button" className="subtle" onClick={resetMonth}><RotateCcw size={14}/> Restablecer este mes</button>
              </div>
            </div>
          </div>
        </section>

        <section className="all-pages">
          <div className="all-pages-head">
            <div><div className="eyebrow">VISTA DE IMPRESIÓN</div><h2>Todas las hojas</h2><p>Revisa cómo quedará el calendario completo al imprimir.</p></div>
            <span>{pages.capacity?Math.ceil(12/pages.capacity):0} hojas A4</span>
          </div>
          <div className="page-gallery">
            {pages.capacity>0&&Array.from({length:Math.ceil(12/pages.capacity)},(_,pageIndex)=>(
              <article className="page-card" key={pageIndex} role="button" tabIndex={0} aria-label={`Abrir vista completa de hoja ${pageIndex+1}`} onClick={()=>setSelectedPage(pageIndex)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedPage(pageIndex)}}}>
                <div className="page-card-top"><strong>Hoja {String(pageIndex+1).padStart(2,'0')}</strong><span>{project.orientation==='portrait'?'Vertical':'Horizontal'} · A4</span></div>
                {printPageSvg(pageIndex)}
                <div className="page-months">{Array.from({length:Math.min(pages.capacity,12-pageIndex*pages.capacity)},(_,i)=><span key={i}>{MONTHS[pageIndex*pages.capacity+i]}</span>)}</div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {selectedPage!==null&&<div className="sheet-overlay" role="dialog" aria-modal="true" aria-label={`Vista completa de hoja ${selectedPage+1}`} onClick={()=>setSelectedPage(null)}>
        <div className="sheet-modal" onClick={e=>e.stopPropagation()}>
          <div className="sheet-modal-head">
            <div><strong>Hoja {String(selectedPage+1).padStart(2,'0')}</strong><span>{project.orientation==='portrait'?'Vertical':'Horizontal'} · A4 · {pages.pw} × {pages.ph} mm</span></div>
            <button aria-label="Cerrar vista completa" onClick={()=>setSelectedPage(null)}>×</button>
          </div>
          {printPageSvg(selectedPage,'print-page-full')}
        </div>
      </div>}

      <footer><span>MUNDO INICIAL <i>·</i> Hecho para imprimir con cariño</span><span>Tus diseños se guardan en este dispositivo</span></footer>
    </div>
  );
}

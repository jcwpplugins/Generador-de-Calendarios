import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Download, ImagePlus, Image as ImageIcon, RotateCcw, CalendarDays, ChevronLeft, ChevronRight, ChevronDown, Printer, Check, ArrowLeft, Plus, Trash2, Copy, LayoutTemplate, LayoutGrid, Ruler, SlidersHorizontal, Palette, Upload, FileText, Files, PenLine, ZoomIn, ZoomOut, Minus, RefreshCw, File, Droplet, Type, X, RectangleVertical, CaseSensitive, Layers, ArrowUp, ArrowDown, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';
import { MONTHS, WEEKDAYS, monthCells, holidaysForMonth } from './calendar';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

type MonthDesign={color:string; image:string|null; imageX:number; imageY:number; notes:string; accent:string};
type CoverLayer={
  id:string; type:'image'|'text'; x:number; y:number;
  src:string|null; w:number; aspect:number; opacity:number; radius:number;
  text:string; font:string; size:number; color:string; weight:number; align:'left'|'center'|'right'; rotation:number;
};
type CoverDesign={background:string; image:string|null; layers:CoverLayer[]};
type Project={year:number; orientation:'portrait'|'landscape'; width:number;height:number; margin:number;gap:number; cut:boolean;centerOnSheet:boolean;photoHeight:number; calendarPadding:number; layout:'notes-grid'|'photo-header'|'photo-classic'; font:string; accentPalette:string; designs:MonthDesign[]; cover:CoverDesign};
const TOTAL_ITEMS=13;
type FontOption={id:string;label:string;category:string;body:string;heading:string};
const familyFont=(id:string,label=id,category='Display'):FontOption=>({id,label,category,body:`'${id}', 'DM Sans', sans-serif`,heading:`'${id}', Manrope, 'DM Sans', sans-serif`});
const FONT_OPTIONS:FontOption[]=[
  {id:'default',label:'DM Sans + Manrope',category:'Base',body:"'DM Sans', sans-serif",heading:"Manrope, 'DM Sans', sans-serif"},
  familyFont('Inter','Inter','Sans'),familyFont('Montserrat','Montserrat','Sans'),familyFont('Fredoka','Fredoka','Display'),familyFont('Anton SC','Anton SC','Display'),
  familyFont('Bowlby One','Bowlby One','Display'),familyFont('Bowlby One SC','Bowlby One SC','Display'),familyFont('Cherry Bomb One','Cherry Bomb One','Display'),
  familyFont('Chicle','Chicle','Display'),familyFont('Fruktur','Fruktur','Display'),familyFont('Kavoon','Kavoon','Display'),familyFont('Knewave','Knewave','Display'),
  familyFont('Londrina Solid','Londrina Solid','Display'),familyFont('Luckiest Guy','Luckiest Guy','Display'),familyFont('Rubik Spray Paint','Rubik Spray Paint','Display'),
  familyFont('Staatliches','Staatliches','Display'),familyFont('Pacifico','Pacifico','Script'),familyFont('Bellarina','Bellarina','Script'),
  familyFont('Photograph Signature','Photograph Signature','Script'),familyFont('Amarillo','Amarillo','Script'),familyFont('Charline','Charline','Script'),
  familyFont('Crafting','Crafting','Script'),familyFont('Times New Roman','Times New Roman','Serif'),
];
const fontFor=(id:string)=>FONT_OPTIONS.find(f=>f.id===id)||FONT_OPTIONS[0];
type DesignMeta={id:string;name:string;year:number;createdAt:number;updatedAt:number};
const SHORT_MONTHS=['Ene.','Feb.','Mar.','Abr.','May.','Jun.','Jul.','Ago.','Sep.','Oct.','Nov.','Dic.'];
type AccentPalette={id:string;label:string;description:string;colors:string[]};
// Cuatro paletas de 12 colores (enero → diciembre) para el acento global.
const ACCENT_PALETTES:AccentPalette[]=[
  {id:'pastel',label:'Pastel',description:'Tonos suaves',colors:['#7fa7c9','#d98fa3','#8fbf9f','#d9b77a','#b39ccf','#7fb8bf','#d99a7a','#9bb38a','#c79ab8','#d6a56f','#8fa9c4','#c98f8f']},
  {id:'vivos',label:'Vivos',description:'Alta saturación',colors:['#1e88e5','#e5397a','#22a06b','#f59e0b','#7c4dff','#00a7c4','#ff6b35','#5c940d','#d81b60','#ef6c00','#3949ab','#c62828']},
  {id:'elegantes',label:'Elegantes',description:'Profundos y sobrios',colors:['#1f4e79','#7b2d4e','#1f5c4a','#7a5410','#4a3b7c','#1f5a66','#7c3a22','#3f5a2a','#6b2f5b','#6e4a1f','#33415c','#7a2323']},
  {id:'tierra',label:'Tierra',description:'Cálidos y naturales',colors:['#5b7a8c','#a65d57','#6f8a5e','#b0894f','#8a6f9e','#4f8a86','#b26b45','#7a8f5a','#9c5f7a','#a87b4f','#6b7a8f','#8f4b3f']},
];
const ACCENT_PALETTE_IDS=['manual',...ACCENT_PALETTES.map(p=>p.id)];
const LEGACY_KEY='mundo-inicial.calendar.v1';
const INDEX_KEY='mundo-inicial.calendar.v2.index';
const DEFAULT_IMAGE='/image-example.png';
const designKey=(id:string)=>`mundo-inicial.calendar.v2.design.${id}`;
const freshCover=():CoverDesign=>({background:'#fffdf7',image:null,layers:[]});
const freshLayer=(type:'image'|'text'):CoverLayer=>({
  id:`l-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`,
  type,x:50,y:50,src:null,w:62,aspect:1,opacity:1,radius:type==='image'?6:0,
  text:type==='text'?'Título':'',font:'default',size:32,color:'#2b3e33',weight:700,align:'center',rotation:0,
});
const fresh=(year=new Date().getFullYear()):Project=>({year,orientation:'portrait',width:100,height:110,margin:10,gap:5,cut:true,centerOnSheet:true,photoHeight:130,calendarPadding:0,layout:'notes-grid',font:'default',accentPalette:'manual',designs:MONTHS.map((_,i)=>({color:'#fffdf7',image:i===0?DEFAULT_IMAGE:null,imageX:50,imageY:i===0?0:50,notes:'Nota:',accent:'#5697d2'})),cover:freshCover()});
function newId(){return `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`}
function clampNum(value:unknown,fallback:number,min:number,max:number){
  const n=Number(value);
  return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
}
function normalizeAngle(value:number){
  if(!Number.isFinite(value))return 0;
  const n=((value+180)%360+360)%360-180;
  return Math.round(n*10)/10;
}
function measureTextBox(layer:CoverLayer){
  const lines=(layer.text||'').split('\n');
  const lineH=layer.size*1.16;
  let width=0;
  try{
    const ctx=document.createElement('canvas').getContext('2d');
    if(!ctx)throw new Error('sin canvas');
    ctx.font=`${layer.weight} ${layer.size}px ${fontFor(layer.font).heading}`;
    for(const line of lines)width=Math.max(width,ctx.measureText(line||' ').width);
  }catch{
    width=Math.max(1,...lines.map(l=>l.length))*layer.size*.56;
  }
  return {w:Math.max(8,width),h:Math.max(lineH,lines.length*lineH)};
}
function normalizeCover(raw:unknown):CoverDesign{
  const base=freshCover();
  if(!raw||typeof raw!=='object')return base;
  const v=raw as Partial<CoverDesign>;
  const layers:CoverLayer[]=Array.isArray(v.layers)?v.layers.filter(l=>l&&typeof l==='object').map((l,i)=>{
    const src=l as Partial<CoverLayer>;
    const type:'image'|'text'=src.type==='text'?'text':'image';
    return {
      id:typeof src.id==='string'&&src.id?src.id:`cover-${i}`,
      type,
      x:clampNum(src.x,50,0,100),
      y:clampNum(src.y,50,0,100),
      src:typeof src.src==='string'?src.src:null,
      w:clampNum(src.w,62,5,200),
      aspect:clampNum(src.aspect,1,.05,20),
      opacity:clampNum(src.opacity,1,0,1),
      radius:clampNum(src.radius,type==='image'?6:0,0,80),
      text:typeof src.text==='string'?src.text:'Título',
      font:typeof src.font==='string'&&FONT_OPTIONS.some(f=>f.id===src.font)?src.font:'default',
      size:clampNum(src.size,32,6,140),
      color:typeof src.color==='string'?src.color:'#2b3e33',
      weight:[400,600,700,800].includes(Number(src.weight))?Number(src.weight):700,
      align:src.align==='left'||src.align==='right'?src.align:'center' as CoverLayer['align'],
      rotation:normalizeAngle(Number(src.rotation)),
    };
  }):[];
  return {background:typeof v.background==='string'?v.background:base.background,image:typeof v.image==='string'?v.image:null,layers};
}
function loadImageAspect(src:string):Promise<number>{
  return new Promise(resolve=>{const img=new window.Image();img.onload=()=>resolve(img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:1);img.onerror=()=>resolve(1);img.src=src});
}
function parseProject(raw:string|null,year:number):Project{
  try{
    const v=raw?JSON.parse(raw):null;
    if(v&&Array.isArray(v.designs)&&v.designs.length===12){
      const base=fresh(year);
      const legacyDefault=v.layout!=='photo-header'&&v.layout!=='photo-classic'&&Number(v.width)===100&&Number(v.height)===75&&(v.photoHeight==null||Number(v.photoHeight)===118);
      return {
        ...base,
        ...v,
        layout:(v.layout==='photo-header'||v.layout==='photo-classic')?v.layout:'notes-grid',
        width:legacyDefault?base.width:(Number.isFinite(Number(v.width))&&Number(v.width)>0?Number(v.width):base.width),
        height:legacyDefault?base.height:(Number.isFinite(Number(v.height))&&Number(v.height)>0?Number(v.height):base.height),
        photoHeight:legacyDefault?base.photoHeight:Math.max(60,Math.min(180,Number(v.photoHeight??v.designs[0]?.photoHeight??base.photoHeight))),
        calendarPadding:clampNum(v.calendarPadding,0,0,20),
        centerOnSheet:v.centerOnSheet!==false,
        font:typeof v.font==='string'&&FONT_OPTIONS.some(f=>f.id===v.font)?v.font:base.font,
        accentPalette:typeof v.accentPalette==='string'&&ACCENT_PALETTE_IDS.includes(v.accentPalette)?v.accentPalette:'manual',
        year,
        cover:normalizeCover(v.cover),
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
  const cover={...project.cover,image:project.cover.image&&(project.cover.image.startsWith('data:')||project.cover.image.startsWith('/'))?project.cover.image:null,layers:project.cover.layers.map(l=>l.type==='image'?{...l,src:l.src&&(l.src.startsWith('data:')||l.src.startsWith('/'))?l.src:null}:l)};
  return JSON.stringify({...project,cover,designs:project.designs.map(d=>({...d,image:d.image?.startsWith('/')?d.image:null}))});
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
  // Cover layers use plain <image> elements; embed blob/relative sources as data URLs too.
  for(const imageNode of Array.from(copy.querySelectorAll('image'))){
    const href=imageNode.getAttribute('href')||imageNode.getAttribute('xlink:href');
    if(!href||href.startsWith('data:'))continue;
    try{
      const absolute=href.startsWith('blob:')?href:new URL(href,window.location.href).href;
      imageNode.setAttribute('href',await imageSrcToDataUrl(absolute));
      imageNode.removeAttribute('xlink:href');
    }catch{}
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
function tintHex(hex:string,strength=.16){
  const match=/^#?([0-9a-f]{6})$/i.exec((hex||'').trim());
  const n=match?parseInt(match[1],16):0xe0654f;
  const channels=[n>>16&255,n>>8&255,n&255].map(v=>Math.round(v*strength+255*(1-strength)));
  return '#'+channels.map(v=>v.toString(16).padStart(2,'0')).join('');
}
function Cover({project,cover,small=false,selectedLayerId,onSelectLayer,onMoveLayer}:{project:Project;cover:CoverDesign;small?:boolean;selectedLayerId?:string|null;onSelectLayer?:(id:string)=>void;onMoveLayer?:(id:string,patch:Partial<CoverLayer>)=>void}){
  const viewHeight=400*Math.max(1,project.height)/Math.max(1,project.width);
  const font=fontFor(project.font);
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const svgRef=useRef<SVGSVGElement|null>(null);
  const dragRef=useRef<{id:string;startX:number;startY:number;origX:number;origY:number}|null>(null);
  const resizeRef=useRef<{id:string;kind:'resize'|'rotate';layerType:'image'|'text';cx:number;cy:number;cornerX:number;cornerY:number;origW:number;origSize:number;origRotation:number;startAngle:number}|null>(null);
  const interactive=!!onMoveLayer;
  const toPoint=(e:ReactPointerEvent)=>{
    if(!svgRef.current)return null;
    const rect=svgRef.current.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    return {x:(e.clientX-rect.left)/rect.width*400,y:(e.clientY-rect.top)/rect.height*viewHeight};
  };
  const startDrag=(e:ReactPointerEvent<SVGGElement>,layer:CoverLayer)=>{
    onSelectLayer?.(layer.id);
    if(!onMoveLayer)return;
    e.preventDefault();
    dragRef.current={id:layer.id,startX:e.clientX,startY:e.clientY,origX:layer.x,origY:layer.y};
    svgRef.current?.setPointerCapture?.(e.pointerId);
  };
  const startResize=(e:ReactPointerEvent, layer:CoverLayer, handle:'nw'|'ne'|'se'|'sw')=>{
    e.stopPropagation();
    e.preventDefault();
    onSelectLayer?.(layer.id);
    if(!onMoveLayer||!svgRef.current)return;
    const pt=toPoint(e);
    if(!pt)return;
    const cx=layer.x/100*400,cy=layer.y/100*viewHeight;
    const box=layer.type==='image'
      ?{w:Math.max(4,Math.min(200,layer.w))*4,h:Math.max(4,Math.min(200,layer.w))*4/Math.max(.05,layer.aspect||1)}
      :measureTextBox(layer);
    resizeRef.current={id:layer.id,kind:'resize',layerType:layer.type,cx,cy,cornerX:(handle.includes('e')?1:-1)*box.w/2,cornerY:(handle.includes('s')?1:-1)*box.h/2,origW:layer.w,origSize:layer.size,origRotation:layer.rotation,startAngle:0};
    svgRef.current.setPointerCapture?.(e.pointerId);
  };
  const startRotate=(e:ReactPointerEvent, layer:CoverLayer)=>{
    e.stopPropagation();
    e.preventDefault();
    onSelectLayer?.(layer.id);
    if(!onMoveLayer||!svgRef.current)return;
    const pt=toPoint(e);
    if(!pt)return;
    const cx=layer.x/100*400,cy=layer.y/100*viewHeight;
    resizeRef.current={id:layer.id,kind:'rotate',layerType:layer.type,cx,cy,cornerX:0,cornerY:0,origW:layer.w,origSize:layer.size,origRotation:layer.rotation,startAngle:Math.atan2(pt.y-cy,pt.x-cx)*180/Math.PI};
    svgRef.current.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove=(e:ReactPointerEvent<SVGSVGElement>)=>{
    if(!onMoveLayer||!svgRef.current)return;
    const drag=dragRef.current;
    if(drag){
      const rect=svgRef.current.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      const x=Math.round(Math.max(0,Math.min(100,drag.origX+(e.clientX-drag.startX)/rect.width*100))*10)/10;
      const y=Math.round(Math.max(0,Math.min(100,drag.origY+(e.clientY-drag.startY)/rect.height*100))*10)/10;
      onMoveLayer(drag.id,{x,y});
      return;
    }
    const rs=resizeRef.current;
    if(!rs)return;
    const pt=toPoint(e);
    if(!pt)return;
    if(rs.kind==='rotate'){
      const angle=Math.atan2(pt.y-rs.cy,pt.x-rs.cx)*180/Math.PI;
      onMoveLayer(rs.id,{rotation:normalizeAngle(rs.origRotation+angle-rs.startAngle)});
      return;
    }
    const origDist=Math.hypot(rs.cornerX,rs.cornerY);
    if(!origDist)return;
    const scale=Math.max(.05,Math.hypot(pt.x-rs.cx,pt.y-rs.cy)/origDist);
    if(rs.layerType==='image'){
      onMoveLayer(rs.id,{w:Math.round(Math.max(5,Math.min(200,rs.origW*scale))*10)/10});
    }else{
      onMoveLayer(rs.id,{size:Math.round(Math.max(6,Math.min(140,rs.origSize*scale))*10)/10});
    }
  };
  const endPointer=()=>{dragRef.current=null;resizeRef.current=null};
  const renderSelection=(layer:CoverLayer,bx:number,by:number,bw:number,bh:number,cx:number,cy:number)=>{
    const corners=[['nw',bx,by],['ne',bx+bw,by],['se',bx+bw,by+bh],['sw',bx,by+bh]] as const;
    return (
      <g className="cover-selection">
        <rect x={bx} y={by} width={bw} height={bh} fill="none" stroke="#356d55" strokeWidth="1" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
        <line x1={cx} y1={by} x2={cx} y2={by-20} stroke="#356d55" strokeWidth="1" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
        <circle cx={cx} cy={by-24} r="4.5" fill="#fff" stroke="#356d55" strokeWidth="1.2" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
        <circle cx={cx} cy={by-24} r="14" fill="transparent" style={{cursor:'grab'}} onPointerDown={e=>startRotate(e,layer)}/>
        {corners.map(([handle,hx,hy])=>(
          <g key={handle}>
            <rect x={hx-4.5} y={hy-4.5} width="9" height="9" fill="#fff" stroke="#356d55" strokeWidth="1.2" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
            <rect x={hx-11} y={hy-11} width="22" height="22" fill="transparent" style={{cursor:handle==='nw'||handle==='se'?'nwse-resize':'nesw-resize'}} onPointerDown={e=>startResize(e,layer,handle)}/>
          </g>
        ))}
      </g>
    );
  };
  return (
    <svg ref={svgRef} className={'calendar-svg cover-svg'+(small?' small':'')} viewBox={`0 0 400 ${viewHeight}`} preserveAspectRatio="none" role="img" aria-label={`Portada ${project.year}`} style={interactive?{touchAction:'none'}:undefined} onPointerMove={onPointerMove} onPointerUp={endPointer} onPointerCancel={endPointer}>
      <rect width="400" height={viewHeight} fill={cover.background}/>
      {cover.image&&<image href={cover.image} x="0" y="0" width="400" height={viewHeight} preserveAspectRatio="xMidYMid slice"/>}
      {cover.layers.map((layer,index)=>{
        const cx=layer.x/100*400,cy=layer.y/100*viewHeight;
        const selected=interactive&&selectedLayerId===layer.id;
        const rotateAttr=layer.rotation?`rotate(${layer.rotation} ${cx} ${cy})`:undefined;
        if(layer.type==='image'){
          const w=Math.max(4,Math.min(200,layer.w))*4;
          const aspect=Math.max(.05,layer.aspect||1);
          const h=w/aspect,x=cx-w/2,y=cy-h/2;
          const radius=Math.max(0,Math.min(layer.radius,Math.min(w,h)/2));
          const clipId=`${uid}-clip-${index}`;
          return (
            <g key={layer.id} transform={rotateAttr} onPointerDown={e=>startDrag(e,layer)} style={interactive?{cursor:'grab'}:undefined}>
              {radius>0&&<defs><clipPath id={clipId}><rect x={x} y={y} width={w} height={h} rx={radius}/></clipPath></defs>}
              <g clipPath={radius>0?`url(#${clipId})`:undefined} opacity={layer.opacity}>
                {layer.src
                  ?<image href={layer.src} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice"/>
                  :<g><rect x={x} y={y} width={w} height={h} fill="#e8edf0" stroke="#c7d2d6" strokeWidth=".7" strokeDasharray="3 2"/><text x={cx} y={cy+3} textAnchor="middle" fontFamily={font.body} fontSize="9" fill="#8a9790">Imagen</text></g>}
              </g>
              {selected&&renderSelection(layer,x,y,w,h,cx,cy)}
            </g>
          );
        }
        const lines=(layer.text||'').split('\n');
        const layerFont=fontFor(layer.font);
        const anchor=layer.align==='left'?'start':layer.align==='right'?'end':'middle';
        const lineH=layer.size*1.16;
        const firstY=cy-(lines.length-1)*lineH/2+layer.size*.34;
        const measured=measureTextBox(layer);
        const pad=4,bw=measured.w+pad*2,bh=measured.h+pad*2;
        const bx=layer.align==='left'?cx-pad:layer.align==='right'?cx-measured.w-pad:cx-measured.w/2-pad;
        const by=cy-measured.h/2-pad;
        return (
          <g key={layer.id} transform={rotateAttr} onPointerDown={e=>startDrag(e,layer)} style={interactive?{cursor:'grab'}:undefined}>
            <text x={cx} y={firstY} textAnchor={anchor} fontFamily={layerFont.heading} fontWeight={layer.weight} fontSize={layer.size} fill={layer.color}>
              {lines.map((line,i)=><tspan key={i} x={cx} dy={i===0?0:lineH}>{line||' '}</tspan>)}
            </text>
            {selected&&renderSelection(layer,bx,by,bw,bh,cx,cy)}
          </g>
        );
      })}
    </svg>
  );
}
function Calendar({project,month,design,small=false}:{project:Project;month:number;design:MonthDesign;small?:boolean}){
  const cells=monthCells(project.year,month);
  const holidays=holidaysForMonth(month);
  const holidayFor=(day:number)=>holidays.find(h=>h.day===day)||null;
  const holidayFont=(colW:number,base:number,holiday:{lines:string[]})=>Math.min(base,(colW-3)/(Math.max(1,...holiday.lines.map(l=>l.length))*.56));
  const viewHeight=400*Math.max(1,project.height)/Math.max(1,project.width);
  const photoRatio=Math.max(60,Math.min(180,project.photoHeight))/300;
  const photoH=viewHeight*photoRatio;
  const accent=design.accent||'#5697d2';
  const font=fontFor(project.font);
  const fontBody=font.body;
  const fontHeading=font.heading;
  // Padding (en mm) aplicado solo al área del calendario debajo de la fotografía; la foto y la portada no se modifican.
  const lowerTop=photoH,lowerH=Math.max(1,viewHeight-photoH);
  const padUnits=Math.max(0,Math.min(Number(project.calendarPadding)||0,20))*(400/Math.max(1,project.width));
  const lowerScale=Math.max(.15,Math.min(1,(400-padUnits*2)/400,(lowerH-padUnits*2)/lowerH));
  const lowerTransform=lowerScale<1?`translate(${200*(1-lowerScale)} ${(lowerTop+lowerH/2)*(1-lowerScale)}) scale(${lowerScale})`:undefined;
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
    return (
      <svg className={'calendar-svg'+(small?' small':'')} viewBox={`0 0 400 ${viewHeight}`} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
        <rect width="400" height={viewHeight} fill={design.color}/>
        {photo}
        <g transform={lowerTransform}>
        <text x="18" y={gridTop} fontFamily={fontHeading} fontWeight="700" fontSize={17.5*f} fill={accent}>{project.year}</text>
        <text x="18" y={photoH+lower*.284} fontFamily={fontBody} fontWeight="300" fontSize={47*f} fill={accent} letterSpacing="-1.6">{SHORT_MONTHS[month]}</text>
        <line x1="10" x2="117.6" y1={photoH+lower*.342} y2={photoH+lower*.342} stroke={accent} strokeWidth="0.9"/>
        <rect x={notesLeft} y={notesTop} width={notesRight-notesLeft} height={gridBottom-notesTop} fill="none" stroke="#d6d6d1" strokeWidth="0.55"/>
        <text x={notesLeft+5.6} y={notesTop+lower*.048} fontFamily={fontBody} fontSize={8.8*f} fill="#5b5b5b">{design.notes||'Nota:'}</text>
        {WEEKDAYS.map((day,i)=><text key={day} x={gridLeft+(i+.5)*colW} y={gridTop-7*f} textAnchor="middle" fontFamily={fontBody} fontSize={9.6*f} fill="#333">{day}</text>)}
        {cells.map((day,i)=>{
          if(day===null)return null;
          const col=i%7,row=Math.floor(i/7),x=gridLeft+col*colW,y=gridTop+row*(rowH+rowGap);
          const sunday=col===0,holiday=holidayFor(day),isHoliday=!!holiday;
          const hFont=holiday?holidayFont(colW,4.4*f,holiday):0;
          return <g key={i}>
            {holiday&&<title>{holiday.name}</title>}
            <rect x={x} y={y} width={colW} height={rowH} fill={sunday?'#ededeb':'#ffffff'} fillOpacity={sunday?1:.72} stroke="#d7d7d3" strokeWidth="0.5"/>
            <text x={x+colW/2} y={y+rowH*.385} textAnchor="middle" fontFamily={fontBody} fontWeight={sunday||isHoliday?'500':'400'} fontSize={9.8*f} fill={sunday||isHoliday?accent:'#333'}>{day}</text>
            {holiday&&holiday.lines.map((line,li)=><text key={line} x={x+colW/2} y={y+rowH*.64+li*hFont*1.12} textAnchor="middle" fontFamily={fontBody} fontWeight="600" fontSize={hFont} fill="#7d7a74">{line}</text>)}
          </g>;
        })}
        </g>
      </svg>
    );
  }
  if(project.layout==='photo-classic'){
    const lower=viewHeight-photoH;
    const f=Math.max(.78,Math.min(1.12,lower/249));
    const tint=tintHex(accent,.16),softTint=tintHex(accent,.07);
    const leftX=10,leftW=84,rightX=102,rightW=288;
    const notesH=46*f,notesTop=viewHeight-10-notesH;
    const mainTop=photoH+10*f,mainBottom=notesTop-9*f,mainH=mainBottom-mainTop;
    const rows=Math.max(5,Math.ceil(cells.length/7));
    const headH=20*f,rowH=(mainH-headH)/rows,colW=rightW/7;
    const badgeY=mainTop+34*f,badgeH=28*f;
    const tileH=Math.min(86*f,Math.max(52*f,mainH-72*f)),tileY=mainBottom-tileH;
    const cx=leftX+leftW/2;
    const monthSize=(MONTHS[month].length>8?12.2:14.5)*f;
    const label=design.notes||'Notas:';
    const chipW=Math.min(180*f,Math.max(34,label.length*4.6+14)*f),chipH=14*f,chipX=leftX+10,chipY=notesTop+6*f;
    const r=6*f;
    const headerPath=`M ${rightX} ${mainTop+headH} V ${mainTop+r} Q ${rightX} ${mainTop} ${rightX+r} ${mainTop} H ${rightX+rightW-r} Q ${rightX+rightW} ${mainTop} ${rightX+rightW} ${mainTop+r} V ${mainTop+headH} Z`;
    const iconW=32*f,iconH=28*f,iconX=cx-iconW/2,iconY=tileY+(tileH-iconH)/2;
    return (
      <svg className={'calendar-svg'+(small?' small':'')} viewBox={`0 0 400 ${viewHeight}`} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
        <rect width="400" height={viewHeight} fill={design.color}/>
        {photo}
        <rect x="0" y="0" width="400" height={photoH} fill={tint} opacity={design.image?0.12:0.55}/>
        <g transform={lowerTransform}>
        <text x={cx} y={mainTop+17*f} textAnchor="middle" fontFamily={fontHeading} fontWeight="800" fontSize={20*f} fill={accent}>{project.year}</text>
        <line x1={leftX+5} x2={leftX+leftW-5} y1={mainTop+26*f} y2={mainTop+26*f} stroke={accent} strokeWidth={1.5*f} strokeLinecap="round"/>
        <rect x={leftX} y={badgeY} width={leftW} height={badgeH} rx={7*f} fill={accent}/>
        <text x={cx} y={badgeY+badgeH*.68} textAnchor="middle" fontFamily={fontHeading} fontWeight="700" fontSize={monthSize} fill="#fff">{MONTHS[month]}</text>
        <rect x={leftX} y={tileY} width={leftW} height={tileH} rx={8*f} fill={tint}/>
        <g opacity="0.62">
          <rect x={iconX} y={iconY} width={iconW} height={iconH} rx={4*f} fill="none" stroke={accent} strokeWidth={1.8*f}/>
          <line x1={iconX} x2={iconX+iconW} y1={iconY+8*f} y2={iconY+8*f} stroke={accent} strokeWidth={1.6*f}/>
          <line x1={iconX+iconW*.3} x2={iconX+iconW*.3} y1={iconY-2.6*f} y2={iconY+3*f} stroke={accent} strokeWidth={2*f} strokeLinecap="round"/>
          <line x1={iconX+iconW*.7} x2={iconX+iconW*.7} y1={iconY-2.6*f} y2={iconY+3*f} stroke={accent} strokeWidth={2*f} strokeLinecap="round"/>
          {[0,1].map(row=>[0,1,2].map(col=><rect key={`${row}-${col}`} x={iconX+iconW*.18+col*iconW*.25} y={iconY+iconH*.46+row*iconH*.2} width={4.4*f} height={3.4*f} rx={1.1*f} fill={accent}/>))}
        </g>
        <rect x={rightX} y={mainTop} width={rightW} height={mainH} rx={r} fill="#fff" fillOpacity="0.92" stroke="#e3e1db" strokeWidth={0.7}/>
        {Array.from({length:rows},(_,row)=><rect key={row} x={rightX} y={mainTop+headH+row*rowH} width={colW} height={rowH} fill={softTint}/>)}
        <path d={headerPath} fill={tint}/>
        {WEEKDAYS.map((day,i)=><text key={day} x={rightX+(i+.5)*colW} y={mainTop+headH*.68} textAnchor="middle" fontFamily={fontBody} fontWeight="700" fontSize={8.4*f} fill={i===0?accent:'#45413e'}>{day}</text>)}
        {Array.from({length:rows-1},(_,i)=><line key={`h${i}`} x1={rightX} x2={rightX+rightW} y1={mainTop+headH+(i+1)*rowH} y2={mainTop+headH+(i+1)*rowH} stroke="#e8e6e1" strokeWidth={0.6}/>)}
        {Array.from({length:6},(_,i)=><line key={`v${i}`} x1={rightX+(i+1)*colW} x2={rightX+(i+1)*colW} y1={mainTop+headH} y2={mainBottom} stroke="#e8e6e1" strokeWidth={0.6}/>)}
        <line x1={rightX} x2={rightX+rightW} y1={mainTop+headH} y2={mainTop+headH} stroke="#e0ddd6" strokeWidth={0.6}/>
        <rect x={rightX} y={mainTop} width={rightW} height={mainH} rx={r} fill="none" stroke="#e3e1db" strokeWidth={0.7}/>
        {cells.map((day,i)=>{
          if(day===null)return null;
          const col=i%7,row=Math.floor(i/7),x=rightX+(col+.5)*colW,rowTop=mainTop+headH+row*rowH;
          const holiday=holidayFor(day),isHoliday=!!holiday;
          const hFont=holiday?holidayFont(colW,4.2*f,holiday):0;
          return <g key={i}>
            {holiday&&<title>{holiday.name}</title>}
            <text x={x} y={rowTop+rowH*(isHoliday?.4:.65)} textAnchor="middle" fontFamily={fontBody} fontWeight={col===0||isHoliday?'700':'600'} fontSize={9.4*f} fill={col===0||isHoliday?accent:'#3d3a38'}>{day}</text>
            {holiday&&holiday.lines.map((line,li)=><text key={line} x={x} y={rowTop+rowH*(rows>5?.6:.64)+li*hFont*1.08} textAnchor="middle" fontFamily={fontBody} fontWeight="600" fontSize={hFont} fill="#7d7a74">{line}</text>)}
          </g>;
        })}
        <rect x={leftX} y={notesTop} width="380" height={notesH} rx={8*f} fill="#fff" fillOpacity="0.92" stroke="#dcdad4" strokeWidth={0.7}/>
        <rect x={chipX} y={chipY} width={chipW} height={chipH} rx={4*f} fill={tint}/>
        <text x={chipX+chipW/2} y={chipY+chipH*.72} textAnchor="middle" fontFamily={fontBody} fontWeight="700" fontSize={7.6*f} fill="#3d3a38">{label}</text>
        <line x1={chipX+chipW+6*f} x2={leftX+370} y1={notesTop+13*f} y2={notesTop+13*f} stroke="#cfcdc8" strokeWidth={0.5}/>
        <line x1={leftX+10} x2={leftX+370} y1={notesTop+25*f} y2={notesTop+25*f} stroke="#cfcdc8" strokeWidth={0.5}/>
        <line x1={leftX+10} x2={leftX+370} y1={notesTop+37*f} y2={notesTop+37*f} stroke="#cfcdc8" strokeWidth={0.5}/>
        </g>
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
      <g transform={lowerTransform}>
      <text x="25" y={photoH+22} fontFamily={fontHeading} fontWeight="600" fontSize="11" fill="#55665b">{design.notes||'Notas'}</text>
      {[0,1,2,3].map(i=><line key={i} x1="25" x2="144" y1={linesTop+i*lineGap} y2={linesTop+i*lineGap} stroke="#d8d8d0" strokeWidth="1"/>)}
      <rect x={panelLeft} y={panelTop} width={panelW} height={panelH} rx="6" fill="#fff" opacity="0.85"/>
      {WEEKDAYS.map((d,i)=><text key={d} x={panelLeft+(i+.5)*panelW/7} y={panelTop+15} textAnchor="middle" fontFamily={fontBody} fontWeight="700" fontSize="8" fill="#77857c">{d}</text>)}
      {cells.map((d,i)=>{
        if(d===null)return null;
        const col=i%7,row=Math.floor(i/7);
        const x=panelLeft+col*panelW/7,y=panelTop+headH+row*rowH;
        const holiday=holidayFor(d),isHoliday=!!holiday;
        const hFont=holiday?holidayFont(panelW/7,4,holiday):0;
        return <g key={i}>
          {holiday&&<title>{holiday.name}</title>}
          <text x={x+panelW/14} y={y+rowH*(isHoliday?.38:.62)} textAnchor="middle" fontFamily={fontBody} fontWeight={isHoliday?'700':'500'} fontSize="9" fill={col===0||isHoliday?accent:'#445249'}>{d}</text>
          {holiday&&holiday.lines.map((line,li)=><text key={line} x={x+panelW/14} y={y+rowH*.62+li*hFont*1.12} textAnchor="middle" fontFamily={fontBody} fontWeight="600" fontSize={hFont} fill="#7d7a74">{line}</text>)}
        </g>;
      })}
      </g>
    </svg>
  );
}

function AccentPalettePicker({value,current,onSelect}:{value:string;current:string[];onSelect:(id:string)=>void}){
  const options=[...ACCENT_PALETTES.map(p=>({id:p.id,label:p.label,description:p.description,colors:p.colors})),{id:'manual',label:'Manual por mes',description:'Ajusta cada mes por separado',colors:current}];
  return (
    <div className="accent-palettes" role="radiogroup" aria-label="Paletas de color de acento">
      {options.map(p=>(
        <button key={p.id} type="button" role="radio" aria-checked={value===p.id} className={'accent-palette'+(value===p.id?' selected':'')+(p.id==='manual'?' accent-palette-manual':'')} onClick={()=>onSelect(p.id)}>
          <span className="accent-palette-head"><strong>{p.label}</strong>{value===p.id&&<Check size={13}/>}</span>
          <span className="accent-palette-desc">{p.description}</span>
          <span className="accent-palette-swatches" aria-hidden="true">{p.colors.map((c,i)=><i key={i} style={{background:c}}/>)}</span>
        </button>
      ))}
    </div>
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
  const [selectedLayerId,setSelectedLayerId]=useState<string|null>(null);
  const [tool,setTool]=useState<'photo'|'color'|'notes'|'accent'|'layers'|null>(null);
  const [headerTool,setHeaderTool]=useState<'font'|'layout'|'orientation'|'size'|'grid'|'page'|'accent'|null>(null);
  const projectRef=useRef<Project|null>(null);
  projectRef.current=project;
  // Keep the editor state tied to the design whose project was loaded. This
  // prevents delayed saves from writing a previous project's settings under
  // the currently selected design ID.
  const projectDesignIdRef=useRef<string|null>(null);
  const activeIdRef=useRef<string|null>(null);
  activeIdRef.current=activeId;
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
      if(activeIdRef.current!==id)return;
      setProject(p=>activeIdRef.current===id&&p?{...p,designs:p.designs.map((design,i)=>images[i]?{...design,image:URL.createObjectURL(images[i]!)}:design)}:p);
    });
    idbGet(`${id}-cover-bg`).catch(()=>null).then(blob=>{
      if(!alive||!blob)return;
      const url=URL.createObjectURL(blob);
      if(activeIdRef.current!==id){URL.revokeObjectURL(url);return}
      setProject(p=>activeIdRef.current===id&&p?{...p,cover:{...p.cover,image:url}}:p);
    });
    const coverIds=(projectRef.current?.cover.layers||[]).filter(l=>l.type==='image'&&!l.src).map(l=>l.id);
    if(coverIds.length){
      Promise.all(coverIds.map(layerId=>idbGet(`${id}-cover-${layerId}`).catch(()=>null))).then(blobs=>{
        if(!alive||activeIdRef.current!==id)return;
        const urls=new Map<string,string>();
        coverIds.forEach((layerId,i)=>{if(blobs[i])urls.set(layerId,URL.createObjectURL(blobs[i]!))});
        if(!urls.size)return;
        setProject(p=>activeIdRef.current===id&&p?{...p,cover:{...p.cover,layers:p.cover.layers.map(l=>urls.has(l.id)?{...l,src:urls.get(l.id)!}:l)}}:p);
      });
    }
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
      if(projectDesignIdRef.current!==id||activeIdRef.current!==id)return;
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
    const cols=valid?Math.max(1,Math.floor((pw-2*margin+gap)/(project.width+gap))):0;
    const rows=valid?Math.max(1,Math.floor((ph-2*margin+gap)/(project.height+gap))):0;
    return {pw,ph,cols,rows,capacity:cols*rows};
  },[project]);
  const totalPages=pages.capacity?Math.ceil(TOTAL_ITEMS/pages.capacity):0;

  function flushSave(){
    if(view==='editor'&&project&&activeId&&projectDesignIdRef.current===activeId){
      try{persistDesign(activeId,project,designName)}catch{}
    }
  }

  function goHome(){
    flushSave();
    setView('home');
    projectDesignIdRef.current=null;
    setActiveId(null);
    setProject(null);
    setSelectedPage(null);
    setSelectedLayerId(null);
    setTool(null);
    setHeaderTool(null);
    setActive(0);
    setZoom(1);
  }

  function openDesign(id:string){
    const meta=index.find(m=>m.id===id);
    if(!meta)return;
    const p=parseProject(localStorage.getItem(designKey(id)),meta.year);
    projectDesignIdRef.current=id;
    setActiveId(id);
    setDesignName(meta.name);
    setProject(p);
    setActive(0);
    setZoom(1);
    setSelectedPage(null);
    setSelectedLayerId(null);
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
    projectDesignIdRef.current=id;
    setActiveId(id);
    setDesignName(name);
    setProject(p);
    setActive(0);
    setZoom(1);
    setSelectedPage(null);
    setSelectedLayerId(null);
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
        const blob=await idbGet(`${meta.id}-${i}`);
        if(blob)await idbPut(`${id}-${i}`,blob);
      }
      const coverBlob=await idbGet(`${meta.id}-cover-bg`);
      if(coverBlob)await idbPut(`${id}-cover-bg`,coverBlob);
      for(const layer of p.cover.layers){
        if(layer.type!=='image')continue;
        const blob=await idbGet(`${meta.id}-cover-${layer.id}`);
        if(blob)await idbPut(`${id}-cover-${layer.id}`,blob);
      }
      setIndex(prev=>{const next=[copy,...prev];saveIndex(next);return next});
    }catch{alert('No se pudo duplicar el diseño. Revisa el almacenamiento del navegador e inténtalo de nuevo.')}
  }

  async function deleteDesign(meta:DesignMeta){
    if(!window.confirm(`¿Eliminar el diseño "${meta.name}"? Esta acción no se puede deshacer.`))return;
    const p=parseProject(localStorage.getItem(designKey(meta.id)),meta.year);
    const next=index.filter(m=>m.id!==meta.id);
    try{saveIndex(next);localStorage.removeItem(designKey(meta.id))}catch{}
    setIndex(next);
    for(let i=0;i<12;i++){try{await idbDelete(`${meta.id}-${i}`)}catch{}}
    for(const layer of p.cover.layers){if(layer.type==='image'){try{await idbDelete(`${meta.id}-cover-${layer.id}`)}catch{}}}
    try{await idbDelete(`${meta.id}-cover-bg`)}catch{}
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

  const isCover=active===-1;
  const previewMonth=isCover?0:active;
  const d=project.designs[previewMonth]||project.designs[0];
  const selectedLayer=project.cover.layers.find(l=>l.id===selectedLayerId)||null;
  const previewWidth=Math.min(560,480*Math.max(1,project.width)/Math.max(1,project.height));

  function selectActive(next:number){
    setActive(next);
    if(next===-1){
      const layers=project?.cover.layers||[];
      setSelectedLayerId(layers.length?layers[layers.length-1].id:null);
      setTool(t=>(t==='layers'||t==='color')?t:'layers');
    }else{
      setSelectedLayerId(null);
      setTool(t=>t==='layers'?null:t);
    }
  }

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
    if(active<0)return;
    setProject(p=>p?{...p,accentPalette:patch.accent!==undefined?'manual':p.accentPalette,designs:p.designs.map((x,i)=>i===active?{...x,...patch}:x)}:p);
  }

  function applyAccentPalette(id:string){
    if(id==='manual'){update('accentPalette','manual');return}
    const palette=ACCENT_PALETTES.find(p=>p.id===id);
    if(!palette)return;
    setProject(p=>p?{...p,accentPalette:palette.id,designs:p.designs.map((d,i)=>({...d,accent:palette.colors[i]}))}:p);
  }

  function updateCover(patch:Partial<CoverDesign>){
    setProject(p=>p?{...p,cover:{...p.cover,...patch}}:p);
  }

  function updateLayer(id:string,patch:Partial<CoverLayer>){
    setProject(p=>p?{...p,cover:{...p.cover,layers:p.cover.layers.map(l=>l.id===id?{...l,...patch}:l)}}:p);
  }

  function addTextLayer(){
    const layer=freshLayer('text');
    setProject(p=>p?{...p,cover:{...p.cover,layers:[...p.cover.layers,layer]}}:p);
    setSelectedLayerId(layer.id);
  }

  async function addImageLayer(file?:File){
    if(!file||!activeId)return;
    if(!file.type.startsWith('image/')){alert('Selecciona un archivo de imagen.');return}
    const layer=freshLayer('image');
    let src:string;
    try{await idbPut(`${activeId}-cover-${layer.id}`,file);src=URL.createObjectURL(file)}
    catch{src=await blobToDataUrl(file)}
    layer.src=src;layer.aspect=await loadImageAspect(src);
    setProject(p=>p?{...p,cover:{...p.cover,layers:[...p.cover.layers,layer]}}:p);
    setSelectedLayerId(layer.id);
  }

  async function replaceCoverImage(layerId:string,file?:File){
    if(!file||!activeId)return;
    if(!file.type.startsWith('image/')){alert('Selecciona un archivo de imagen.');return}
    if(!project)return;
    const previous=project.cover.layers.find(l=>l.id===layerId);
    let src:string;
    try{await idbPut(`${activeId}-cover-${layerId}`,file);src=URL.createObjectURL(file)}
    catch{src=await blobToDataUrl(file)}
    const aspect=await loadImageAspect(src);
    updateLayer(layerId,{src,aspect});
    if(previous?.src?.startsWith('blob:'))URL.revokeObjectURL(previous.src);
  }

  async function deleteLayer(id:string){
    if(!project)return;
    const layer=project.cover.layers.find(l=>l.id===id);
    if(!layer)return;
    if(layer.type==='image'&&activeId){try{await idbDelete(`${activeId}-cover-${id}`)}catch{}}
    if(layer.src?.startsWith('blob:'))URL.revokeObjectURL(layer.src);
    const remaining=project.cover.layers.filter(l=>l.id!==id);
    setProject(p=>p?{...p,cover:{...p.cover,layers:remaining}}:p);
    if(selectedLayerId===id)setSelectedLayerId(remaining.length?remaining[remaining.length-1].id:null);
  }

  function moveLayer(id:string,dir:1|-1){
    setProject(p=>{
      if(!p)return p;
      const layers=[...p.cover.layers],idx=layers.findIndex(l=>l.id===id),target=idx+dir;
      if(idx<0||target<0||target>=layers.length)return p;
      [layers[idx],layers[target]]=[layers[target],layers[idx]];
      return {...p,cover:{...p.cover,layers}};
    });
  }

  async function resetCover(){
    if(!activeId||!project)return;
    try{await idbDelete(`${activeId}-cover-bg`)}catch{}
    if(project.cover.image?.startsWith('blob:'))URL.revokeObjectURL(project.cover.image);
    for(const layer of project.cover.layers){
      if(layer.type==='image'){try{await idbDelete(`${activeId}-cover-${layer.id}`)}catch{}}
      if(layer.src?.startsWith('blob:'))URL.revokeObjectURL(layer.src);
    }
    setProject(p=>p?{...p,cover:freshCover()}:p);
    setSelectedLayerId(null);
  }

  async function uploadCoverBackground(file?:File){
    if(!file||!activeId)return;
    if(!file.type.startsWith('image/')){alert('Selecciona un archivo de imagen.');return}
    const previous=project?.cover.image;
    let src:string;
    try{await idbPut(`${activeId}-cover-bg`,file);src=URL.createObjectURL(file)}
    catch{src=await blobToDataUrl(file)}
    updateCover({image:src});
    if(previous?.startsWith('blob:'))URL.revokeObjectURL(previous);
  }

  async function removeCoverBackground(){
    if(!activeId||!project)return;
    try{await idbDelete(`${activeId}-cover-bg`)}catch{}
    if(project.cover.image?.startsWith('blob:'))URL.revokeObjectURL(project.cover.image);
    updateCover({image:null});
  }

  function chooseCoverColor(color:string){
    updateCover({background:color});
    if(project?.cover.image)void removeCoverBackground();
  }

  async function upload(file?:File){
    if(!file||!activeId||active<0)return;
    if(!file.type.startsWith('image/')){alert('Selecciona un archivo de imagen.');return}
    const key=`${activeId}-${active}`;
    try{await idbPut(key,file);updateMonth({image:URL.createObjectURL(file),imageX:50,imageY:50})}
    catch{const reader=new FileReader();reader.onload=()=>updateMonth({image:String(reader.result),imageX:50,imageY:50});reader.readAsDataURL(file)}
  }

  async function resetMonth(){
    if(!activeId||!project||active<0)return;
    try{await idbDelete(`${activeId}-${active}`)}catch{}
    updateMonth(fresh(project.year).designs[active]);
  }

  async function exportPdf(){
    if(!project)return;
    if(!pages.capacity){alert('El calendario no cabe en la hoja A4 con estas dimensiones. Ajusta tamaño o márgenes.');return}
    try{
      const svgs=Array.from(document.querySelectorAll<SVGSVGElement>('.print-page-svg'));
      if(svgs.length!==totalPages)throw new Error('No se encontraron todas las hojas de la vista previa.');
      const pdf=await PDFDocument.create(),mm=72/25.4;
      for(const svg of svgs){
        const png=await renderPagePng(svg,pages.pw,pages.ph),image=await pdf.embedPng(png),page=pdf.addPage([pages.pw*mm,pages.ph*mm]);
        page.drawImage(image,{x:0,y:0,width:pages.pw*mm,height:pages.ph*mm});
      }
      const bytes=await pdf.save(),buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,url=URL.createObjectURL(new Blob([buffer],{type:'application/pdf'})),link=document.createElement('a');
      link.href=url;link.download=`calendario_${project.year}.pdf`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){alert(`No se pudo generar el PDF: ${e instanceof Error?e.message:'error desconocido'}`)}
  }

  const printPageSvg=(pageIndex:number,className='print-page-svg')=>{
    const count=Math.min(pages.capacity,TOTAL_ITEMS-pageIndex*pages.capacity);
    const actualCols=pages.cols?Math.max(1,Math.min(pages.cols,count)):1,actualRows=pages.cols?Math.ceil(count/Math.max(1,pages.cols)):1;
    const usedW=actualCols*project.width+Math.max(0,actualCols-1)*project.gap;
    const usedH=actualRows*project.height+Math.max(0,actualRows-1)*project.gap;
    const baseX=project.margin+(project.centerOnSheet?Math.max(0,(pages.pw-2*project.margin-usedW)/2):0);
    const baseY=project.margin+(project.centerOnSheet?Math.max(0,(pages.ph-2*project.margin-usedH)/2):0);
    const clipId=`page-clip-${className}-${pageIndex}`;
    return (
      <svg className={className} style={className==='print-page-full'?{width:`${Math.min(window.innerWidth*.82,window.innerHeight*.76*pages.pw/pages.ph)}px`}:undefined} viewBox={`0 0 ${pages.pw} ${pages.ph}`} overflow="hidden" role="img" aria-label={`Vista completa de hoja ${pageIndex+1}`}>
        <defs><clipPath id={clipId}><rect width={pages.pw} height={pages.ph}/></clipPath></defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width={pages.pw} height={pages.ph} fill="#fff"/>
          {Array.from({length:count},(_,localIndex)=>{const index=pageIndex*pages.capacity+localIndex,row=Math.floor(localIndex/pages.cols),col=localIndex%pages.cols,x=baseX+col*(project.width+project.gap),y=baseY+row*(project.height+project.gap);return <g key={index}><svg x={x} y={y} width={project.width} height={project.height} viewBox={`0 0 400 ${400*Math.max(1,project.height)/Math.max(1,project.width)}`} preserveAspectRatio="none">{index===0?<Cover project={project} cover={project.cover}/>:<Calendar project={project} month={index-1} design={project.designs[index-1]}/>}</svg>{project.cut&&<rect x={x} y={y} width={project.width} height={project.height} fill="none" stroke="#aeb7ae" strokeWidth=".25" strokeDasharray="1 1"/>}</g>})}
        </g>
      </svg>
    );
  };
  const go=(step:number)=>{const next=((active+1+step+TOTAL_ITEMS)%TOTAL_ITEMS)-1;selectActive(next)};

  return (
    <div className="app-shell editor-shell">
      {headerTool&&<div className="header-pop-backdrop" onClick={()=>setHeaderTool(null)}/>}
      <header className="topbar editor-topbar">
        <div className="brand"><div className="brand-icon"><CalendarDays size={21}/></div><div><strong>Mundo Inicial</strong><span>Generador de calendarios</span></div></div>
        <div className="topbar-pills">
          <span className="pill"><CalendarDays size={14}/> 12 meses + portada</span>
          <span className="pill"><LayoutGrid size={14}/> {pages.capacity || '—'} por hoja</span>
          <span className="pill"><Files size={14}/> {pages.capacity?Math.ceil(TOTAL_ITEMS/pages.capacity):'—'} hojas A4</span>
          <span className={'pill status'+(saved?' ok':'')}>{saved?<Check size={14}/>:<RefreshCw size={14} className="spin"/>} {saved?'Guardado':'Guardando…'}</span>
        </div>
        <div className="header-tools" role="toolbar" aria-label="Configuración general">
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='font'?' active':'')} aria-label="Tipografía del calendario" aria-expanded={headerTool==='font'} title="Tipografía del calendario" onClick={()=>setHeaderTool(t=>t==='font'?null:'font')}><CaseSensitive size={17}/></button>
            {headerTool==='font'&&<div className="editor-popover editor-popover-font" role="dialog" aria-label="Tipografía del calendario">
              <div className="panel-head">
                <div className="settings-title">
                  <div className="settings-icon"><CaseSensitive size={18}/></div>
                  <div>
                    <div className="eyebrow">CONFIGURACIÓN GENERAL</div>
                    <h3>Tipografía</h3>
                  </div>
                </div>
                <button type="button" className="panel-close" aria-label="Cerrar tipografía" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="font-menu font-menu-inline" role="listbox" aria-label="Fuentes disponibles">
                {FONT_OPTIONS.map(f=>(
                  <button key={f.id} type="button" role="option" aria-selected={project.font===f.id} className={'font-option'+(project.font===f.id?' selected':'')} onClick={()=>update('font',f.id)}>
                    <span className="font-option-name" style={{fontFamily:f.body}}>{f.label}</span>
                    <span className="font-option-meta">{f.category}</span>
                    {project.font===f.id&&<span className="font-option-check"><Check size={13}/></span>}
                  </button>
                ))}
              </div>
              <p className="tool-hint">Se aplica a todos los meses y a la exportación en PDF.</p>
            </div>}
          </div>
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
                  {([['notes-grid','Nota lateral'],['photo-header','Fotografía superior'],['photo-classic','Clásico']] as const).map(([value,label])=>(
                    <button key={value} type="button" role="radio" aria-checked={project.layout===value} aria-label={`Diseño ${label}`} className={'layout-thumb'+(project.layout===value?' selected':'')} onClick={()=>update('layout',value)}>
                      <span className="layout-thumb-frame" style={{aspectRatio:`${Math.max(1,project.width)} / ${Math.max(1,project.height)}`}}><Calendar project={{...project,layout:value}} month={previewMonth} design={d} small/></span>
                      <span className="layout-thumb-label">{label}</span>
                    </button>
                  ))}
                </div>
                <label className="photo-height">
                  <span>Altura de fotografía <strong>{Math.round(project.photoHeight/3)}%</strong></span>
                  <input type="range" min="60" max="180" value={project.photoHeight} onChange={e=>update('photoHeight',Number(e.target.value))}/>
                </label>
                <label className="photo-height">
                  <span>Padding del área del calendario <strong>{Math.round(project.calendarPadding*10)/10} mm</strong></span>
                  <input type="range" min="0" max="20" step="0.5" value={project.calendarPadding} onChange={e=>update('calendarPadding',Number(e.target.value))}/>
                </label>
                <p className="tool-hint">El diseño y la altura de fotografía se aplican a los 12 meses. El padding se aplica solo al área del calendario debajo de la fotografía; la portada no se modifica.</p>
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
                  <div><strong>{totalPages||'—'}</strong><span>hojas totales</span></div>
                  <div><strong>{pages.cols} × {pages.rows}</strong><span>columnas × filas</span></div>
                </div>
                {!pages.capacity&&<div className="error-box">El calendario excede el área imprimible.</div>}
                <p className="tool-hint">Calculado automáticamente según el tamaño de cada mes, el margen y la separación.</p>
              </div>
            </div>}
          </div>
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='accent'?' active':'')} aria-label="Paletas de acento" aria-expanded={headerTool==='accent'} title="Paletas de acento globales" onClick={()=>setHeaderTool(t=>t==='accent'?null:'accent')}><Droplet size={17}/></button>
            {headerTool==='accent'&&<div className="editor-popover editor-popover-accent" role="dialog" aria-label="Paletas de acento">
              <div className="panel-head">
                <div className="settings-title">
                  <div className="settings-icon"><Droplet size={18}/></div>
                  <div>
                    <div className="eyebrow">CONFIGURACIÓN GENERAL</div>
                    <h3>Color de acento</h3>
                  </div>
                </div>
                <button type="button" className="panel-close" aria-label="Cerrar paletas de acento" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                <div className="section-label"><Palette size={13}/> PALETA GLOBAL</div>
                <AccentPalettePicker value={project.accentPalette} current={project.designs.map(x=>x.accent)} onSelect={applyAccentPalette}/>
                <p className="tool-hint">La paleta se aplica automáticamente a los 12 meses. También puedes editar el color de un mes desde su herramienta de acento.</p>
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
                <label className="check-row"><input type="checkbox" checked={project.centerOnSheet} onChange={e=>update('centerOnSheet',e.target.checked)}/> Centrar elementos en la hoja</label>
                <p className="tool-hint">Al centrar, los meses de cada hoja A4 quedan equilibrados con márgenes iguales arriba/abajo e izquierda/derecha.</p>
              </div>
              <div className="paper-preview">
                <div className="paper-sheet"><div className="paper-grid" style={{gridTemplateColumns:`repeat(${Math.max(1,Math.min(4,pages.cols))},1fr)`,alignContent:project.centerOnSheet?'center':'start'}}>{Array.from({length:Math.min(12,pages.capacity)},(_,i)=><span key={i}/>)}</div></div>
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
          <nav className="editor-rail" aria-label={isCover?'Herramientas de la portada':'Herramientas del mes'}>
            {isCover?<>
              <div className="rail-group">
                <button type="button" className={'rail-btn'+(tool==='layers'?' active':'')} aria-label="Capas de la portada" aria-pressed={tool==='layers'} title="Capas de la portada" onClick={()=>setTool(t=>t==='layers'?null:'layers')}><Layers size={18}/></button>
                <button type="button" className={'rail-btn'+(tool==='color'?' active':'')} aria-label="Fondo de la portada" aria-pressed={tool==='color'} title="Fondo de la portada" onClick={()=>setTool(t=>t==='color'?null:'color')}><Palette size={18}/></button>
              </div>
              <span className="rail-divider"/>
              <button type="button" className="rail-btn danger" aria-label="Restablecer portada" title="Restablecer portada" onClick={resetCover}><RotateCcw size={18}/></button>
            </>:<>
              <div className="rail-group">
                <button type="button" className={'rail-btn'+(tool==='photo'?' active':'')} aria-label="Fotografía del mes" aria-pressed={tool==='photo'} title="Fotografía del mes" onClick={()=>setTool(t=>t==='photo'?null:'photo')}><ImagePlus size={18}/></button>
                <button type="button" className={'rail-btn'+(tool==='color'?' active':'')} aria-label="Color de fondo" aria-pressed={tool==='color'} title="Color de fondo" onClick={()=>setTool(t=>t==='color'?null:'color')}><Palette size={18}/></button>
                <button type="button" className={'rail-btn'+(tool==='notes'?' active':'')} aria-label="Título de notas" aria-pressed={tool==='notes'} title="Título de notas" onClick={()=>setTool(t=>t==='notes'?null:'notes')}><Type size={18}/></button>
                <button type="button" className={'rail-btn'+(tool==='accent'?' active':'')} aria-label="Color de acento" aria-pressed={tool==='accent'} title="Color de acento" onClick={()=>setTool(t=>t==='accent'?null:'accent')}><Droplet size={18}/></button>
              </div>
              <span className="rail-divider"/>
              <button type="button" className="rail-btn danger" aria-label="Restablecer este mes" title="Restablecer este mes" onClick={resetMonth}><RotateCcw size={18}/></button>
            </>}
          </nav>

          {tool&&<aside className="settings editor-panel" aria-label={isCover?'Opciones de la portada':'Opciones del mes'}>
            <div className="panel-head">
              <div className="settings-title">
                <div className="settings-icon">
                  {tool==='layers'?<Layers size={18}/>:tool==='photo'?<ImagePlus size={18}/>:tool==='color'?<Palette size={18}/>:tool==='notes'?<Type size={18}/>:<Droplet size={18}/>}
                </div>
                <div>
                  <div className="eyebrow">{isCover?`PORTADA · ${project.year}`:`MES ${String(active+1).padStart(2,'0')} · ${project.year}`}</div>
                  <h3>{isCover?(tool==='layers'?'Capas de la portada':'Fondo de la portada'):tool==='photo'?'Fotografía':tool==='color'?'Color de fondo':tool==='notes'?'Notas del mes':'Color de acento'}</h3>
                </div>
              </div>
              <button type="button" className="panel-close" aria-label="Cerrar opciones" onClick={()=>setTool(null)}><X size={16}/></button>
            </div>

            {tool==='layers'&&isCover&&<div className="setting-block cover-layers-panel">
              <div className="section-label"><Layers size={13}/> CAPAS DE LA PORTADA</div>
              <div className="cover-add-row">
                <label className="upload-box">
                  <input type="file" accept="image/*" onChange={e=>{void addImageLayer(e.target.files?.[0]);e.target.value=''}}/>
                  <ImagePlus size={15}/><span>Agregar imagen</span>
                </label>
                <button type="button" className="cover-add-text" onClick={addTextLayer}><Type size={15}/> Agregar texto</button>
              </div>
              {project.cover.layers.length===0
                ?<p className="tool-hint">Agrega imágenes y textos. Puedes superponerlos en cualquier orden y arrastrarlos directamente sobre la portada.</p>
                :<div className="cover-layer-list">
                  {[...project.cover.layers].reverse().map(layer=>(
                    <div key={layer.id} className={'cover-layer-item'+(selectedLayerId===layer.id?' selected':'')}>
                      <button type="button" className="cover-layer-pick" onClick={()=>setSelectedLayerId(layer.id)}>
                        <span className="cover-layer-badge">{layer.type==='image'?<ImageIcon size={14}/>:<Type size={14}/>}</span>
                        <span className="cover-layer-name">{layer.type==='image'?'Imagen':((layer.text||'').split('\n')[0]||'Texto')}</span>
                      </button>
                      <div className="cover-layer-actions">
                        <button type="button" aria-label="Subir capa" title="Subir capa" onClick={()=>moveLayer(layer.id,1)}><ArrowUp size={13}/></button>
                        <button type="button" aria-label="Bajar capa" title="Bajar capa" onClick={()=>moveLayer(layer.id,-1)}><ArrowDown size={13}/></button>
                        <button type="button" aria-label="Eliminar capa" title="Eliminar capa" className="cover-layer-delete" onClick={()=>deleteLayer(layer.id)}><Trash2 size={13}/></button>
                      </div>
                    </div>
                  ))}
                </div>}
              {selectedLayer&&<div className="cover-layer-props">
                {selectedLayer.type==='image'?<>
                  <label className="upload-box">
                    <input type="file" accept="image/*" onChange={e=>{void replaceCoverImage(selectedLayer.id,e.target.files?.[0]);e.target.value=''}}/>
                    <Upload size={15}/><span>Cambiar imagen</span>
                  </label>
                  <label className="cover-slider"><span>Ancho <strong>{Math.round(selectedLayer.w)}%</strong></span><input type="range" min="5" max="160" value={selectedLayer.w} onChange={e=>updateLayer(selectedLayer.id,{w:Number(e.target.value)})}/></label>
                  <label className="cover-slider"><span>Opacidad <strong>{Math.round(selectedLayer.opacity*100)}%</strong></span><input type="range" min="0.05" max="1" step="0.05" value={selectedLayer.opacity} onChange={e=>updateLayer(selectedLayer.id,{opacity:Number(e.target.value)})}/></label>
                  <label className="cover-slider"><span>Bordes redondeados <strong>{Math.round(selectedLayer.radius)}</strong></span><input type="range" min="0" max="60" value={selectedLayer.radius} onChange={e=>updateLayer(selectedLayer.id,{radius:Number(e.target.value)})}/></label>
                </>:<>
                  <label className="field-label">TEXTO
                    <textarea className="cover-text-input" rows={2} value={selectedLayer.text} onChange={e=>updateLayer(selectedLayer.id,{text:e.target.value})}/>
                  </label>
                  <label className="cover-font-field">
                    <span className="cover-mini-label">FUENTE</span>
                    <span className="cover-select-wrap">
                      <select className="cover-font-select" aria-label="Fuente del texto" value={selectedLayer.font} style={{fontFamily:fontFor(selectedLayer.font).body}} onChange={e=>updateLayer(selectedLayer.id,{font:e.target.value})}>
                        {FONT_OPTIONS.map(f=><option key={f.id} value={f.id} style={{fontFamily:f.body}}>{f.label}</option>)}
                      </select>
                      <ChevronDown size={14}/>
                    </span>
                  </label>
                  <label className="cover-slider"><span>Tamaño <strong>{Math.round(selectedLayer.size)}</strong></span><input type="range" min="8" max="100" value={selectedLayer.size} onChange={e=>updateLayer(selectedLayer.id,{size:Number(e.target.value)})}/></label>
                  <div className="cover-mini-label">GROSOR</div>
                  <div className="cover-weight-row">
                    {([400,600,700,800] as const).map(w=><button key={w} type="button" className={selectedLayer.weight===w?'on':''} onClick={()=>updateLayer(selectedLayer.id,{weight:w})}>{w===400?'Normal':w===600?'Medio':w===700?'Negrita':'Extra'}</button>)}
                  </div>
                  <div className="cover-props-row">
                    <div>
                      <div className="cover-mini-label">ALINEACIÓN</div>
                      <div className="cover-align-row">
                        {([['left',AlignLeft],['center',AlignCenter],['right',AlignRight]] as const).map(([a,Icon])=>(
                          <button key={a} type="button" aria-label={`Alinear ${a==='left'?'izquierda':a==='center'?'centro':'derecha'}`} className={selectedLayer.align===a?'on':''} onClick={()=>updateLayer(selectedLayer.id,{align:a})}><Icon size={14}/></button>
                        ))}
                      </div>
                    </div>
                    <label className="cover-color-field">COLOR
                      <div className="accent-input"><input type="color" value={selectedLayer.color} onChange={e=>updateLayer(selectedLayer.id,{color:e.target.value})}/><span>{selectedLayer.color.toUpperCase()}</span></div>
                    </label>
                  </div>
                </>}
                <label className="cover-slider"><span>Rotación <strong>{Math.round(selectedLayer.rotation)}°</strong></span><input type="range" min="-180" max="180" value={selectedLayer.rotation} onChange={e=>updateLayer(selectedLayer.id,{rotation:Number(e.target.value)})}/></label>
                <div className="cover-xy">
                  <label className="cover-slider"><span>Posición X <strong>{Math.round(selectedLayer.x)}%</strong></span><input type="range" min="0" max="100" step="0.5" value={selectedLayer.x} onChange={e=>updateLayer(selectedLayer.id,{x:Number(e.target.value)})}/></label>
                  <label className="cover-slider"><span>Posición Y <strong>{Math.round(selectedLayer.y)}%</strong></span><input type="range" min="0" max="100" step="0.5" value={selectedLayer.y} onChange={e=>updateLayer(selectedLayer.id,{y:Number(e.target.value)})}/></label>
                </div>
              </div>}
              <p className="tool-hint">Arrastra las capas sobre la portada para moverlas; usa los tiradores de las esquinas para cambiar su tamaño y el círculo superior para rotarlas.</p>
            </div>}

            {tool==='color'&&isCover&&<div className="setting-block">
              <div className="section-label"><ImagePlus size={13}/> IMAGEN DE FONDO</div>
              <label className="upload-box">
                <input type="file" accept="image/*" onChange={e=>{void uploadCoverBackground(e.target.files?.[0]);e.target.value=''}}/>
                <Upload size={16}/><span>{project.cover.image?'Cambiar imagen de fondo':'Subir imagen de fondo'}</span>
              </label>
              {project.cover.image&&<button type="button" className="cover-bg-remove" onClick={()=>{void removeCoverBackground()}}><Trash2 size={14}/> Quitar imagen</button>}
              <p className="tool-hint">La imagen se ajusta para cubrir toda la portada, detrás de las capas.</p>
              <div className="section-label cover-color-sub"><Palette size={13}/> COLOR DE FONDO</div>
              <div className="color-row panel-color-row">
                <label>Elige un color</label>
                <div className="color-picks">
                  {['#fffdf7','#f8e7e1','#e5eef0','#edf1df','#f4eee2'].map(c=><button key={c} type="button" aria-label={`Color ${c}`} className={!project.cover.image&&project.cover.background===c?'selected':''} style={{background:c}} onClick={()=>chooseCoverColor(c)}/>)}
                </div>
              </div>
              <label className="field-label">COLOR PERSONALIZADO
                <div className="accent-input"><input aria-label="Color de fondo de la portada" type="color" value={project.cover.background} onChange={e=>chooseCoverColor(e.target.value)}/><span>{project.cover.background.toUpperCase()}</span></div>
              </label>
              <p className="tool-hint">Se usa como fondo cuando no hay imagen; al elegir un color se quita la imagen de fondo.</p>
            </div>}

            {tool==='photo'&&!isCover&&<div className="setting-block">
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

            {tool==='color'&&!isCover&&<div className="setting-block">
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

            {tool==='notes'&&!isCover&&<div className="setting-block">
              <div className="section-label"><Type size={13}/> TÍTULO DEL ÁREA DE NOTAS</div>
              <label className="field-label">TÍTULO DEL ÁREA DE NOTAS<input value={d.notes} onChange={e=>updateMonth({notes:e.target.value})}/></label>
              <p className="tool-hint">Incluye los feriados fijos del Perú; las fechas se actualizan automáticamente al cambiar el año.</p>
            </div>}

            {tool==='accent'&&!isCover&&<div className="setting-block">
              <div className="section-label"><Palette size={13}/> PALETA GLOBAL DE ACENTO</div>
              <AccentPalettePicker value={project.accentPalette} current={project.designs.map(x=>x.accent)} onSelect={applyAccentPalette}/>
              <p className="tool-hint">Elige una paleta para aplicarla automáticamente a los 12 meses, o usa «Manual por mes» para elegir cada color.</p>
              <div className="accent-month-block">
                <div className="section-label"><Droplet size={13}/> COLOR DE ACENTO DE {MONTHS[active].toUpperCase()}</div>
                <label className="field-label">COLOR DE ACENTO
                  <div className="accent-input"><input type="color" value={d.accent} onChange={e=>updateMonth({accent:e.target.value})}/><span>{d.accent.toUpperCase()}</span></div>
                </label>
                <p className="tool-hint">Se usa en los detalles decorativos de {MONTHS[active]}. Al cambiar el color manualmente, la paleta global pasa a modo manual.</p>
              </div>
            </div>}
          </aside>}

          <div className="editor-column">
            <div className="canvas-card">
              <div className="canvas-head">
                <div><div className="eyebrow">{isCover?'EDITANDO PORTADA':`EDITANDO MES ${String(active+1).padStart(2,'0')} DE 12`}</div><h2>{isCover?'Portada':MONTHS[active]} <span>{project.year}</span></h2></div>
                <div className="month-arrows">
                  <button type="button" aria-label="Mes anterior" onClick={()=>go(-1)}><ChevronLeft size={17}/></button>
                  <button type="button" aria-label="Mes siguiente" onClick={()=>go(1)}><ChevronRight size={17}/></button>
                </div>
              </div>

              <div className="month-strip" role="tablist" aria-label="Portada y meses del calendario">
                <button type="button" role="tab" aria-selected={isCover} aria-label={`Portada ${project.year}`} className={'month-chip month-chip-cover'+(isCover?' active':'')} onClick={()=>selectActive(-1)}>
                  <span className="month-chip-num">00</span>
                  <span className="month-chip-name">Portada</span>
                  <i style={{background:'#356d55'}}/>
                </button>
                {MONTHS.map((name,i)=>(
                  <button key={name} type="button" role="tab" aria-selected={active===i} aria-label={`${name} ${project.year}`} className={'month-chip'+(active===i?' active':'')} onClick={()=>selectActive(i)}>
                    <span className="month-chip-num">{String(i+1).padStart(2,'0')}</span>
                    <span className="month-chip-name">{SHORT_MONTHS[i]}</span>
                    <i style={{background:project.designs[i].accent}}/>
                  </button>
                ))}
              </div>

              <div className="preview-stage">
                <div className="preview-card" style={{width:`${Math.round(previewWidth*zoom)}px`,aspectRatio:`${Math.max(1,project.width)} / ${Math.max(1,project.height)}`}}>
                  {isCover
                    ?<Cover project={project} cover={project.cover} selectedLayerId={selectedLayerId} onSelectLayer={setSelectedLayerId} onMoveLayer={(id,patch)=>updateLayer(id,patch)}/>
                    :<Calendar project={project} month={active} design={d}/>}
                </div>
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
                <button type="button" className="subtle" onClick={isCover?resetCover:resetMonth}><RotateCcw size={14}/> {isCover?'Restablecer portada':'Restablecer este mes'}</button>
              </div>
            </div>
          </div>
        </section>

        <section className="all-pages">
          <div className="all-pages-head">
            <div><div className="eyebrow">VISTA DE IMPRESIÓN</div><h2>Todas las hojas</h2><p>Revisa cómo quedará el calendario completo al imprimir.</p></div>
            <span>{totalPages} hojas A4</span>
          </div>
          <div className="page-gallery">
            {pages.capacity>0&&Array.from({length:totalPages},(_,pageIndex)=>(
              <article className="page-card" key={pageIndex} role="button" tabIndex={0} aria-label={`Abrir vista completa de hoja ${pageIndex+1}`} onClick={()=>setSelectedPage(pageIndex)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedPage(pageIndex)}}}>
                <div className="page-card-top"><strong>Hoja {String(pageIndex+1).padStart(2,'0')}</strong><span>{project.orientation==='portrait'?'Vertical':'Horizontal'} · A4</span></div>
                {printPageSvg(pageIndex)}
                <div className="page-months">{Array.from({length:Math.min(pages.capacity,TOTAL_ITEMS-pageIndex*pages.capacity)},(_,i)=>{const index=pageIndex*pages.capacity+i;return <span key={i}>{index===0?'Portada':MONTHS[index-1]}</span>})}</div>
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

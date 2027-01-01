import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Download, ImagePlus, Image as ImageIcon, RotateCcw, CalendarDays, ChevronLeft, ChevronRight, ChevronDown, Printer, Check, ArrowLeft, Plus, Trash2, Copy, LayoutTemplate, LayoutGrid, Ruler, SlidersHorizontal, Palette, Upload, FileText, Files, PenLine, ZoomIn, ZoomOut, Minus, RefreshCw, File, Droplet, Type, X, RectangleVertical, CaseSensitive, Layers, ArrowUp, ArrowDown, AlignLeft, AlignCenter, AlignRight, Star, FlipHorizontal, FlipVertical } from 'lucide-react';
import { MONTHS, WEEKDAYS, monthCells, parseHolidayList, DEFAULT_HOLIDAYS_TEXT } from './calendar';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

type MonthDesign={color:string; image:string|null; imageX:number; imageY:number; imageScale:number; notes:string; accent:string};
type CoverLayer={
  id:string; type:'image'|'text'; x:number; y:number; face:'top'|'bottom'; role?:'year'; flipX?:boolean; flipY?:boolean;
  src:string|null; w:number; aspect:number; opacity:number; radius:number;
  text:string; font:string; size:number; color:string; weight:number; align:'left'|'center'|'right'; rotation:number;
};
type CoverDesign={background:string; image:string|null; imageScale:number; layers:CoverLayer[]};
type TextCase='original'|'uppercase'|'lowercase'|'capitalize';
const TEXT_CASE_OPTIONS:readonly [TextCase,string][]=[['original','Original'],['uppercase','MAYÚSCULAS'],['lowercase','minúsculas'],['capitalize','Capitalizar']];
function applyTextCase(text:string|number,mode:TextCase){
  const value=String(text);
  if(mode==='uppercase')return value.toLocaleUpperCase('es');
  if(mode==='lowercase')return value.toLocaleLowerCase('es');
  if(mode==='capitalize')return value.toLocaleLowerCase('es').replace(/(^|[\s\-–—/(])([^\s\-–—/(])/g,(_m:string,pre:string,ch:string)=>pre+ch.toLocaleUpperCase('es'));
  return value;
}
type CalendarKind='bound'|'single';
type Project={kind:CalendarKind; year:number; orientation:'portrait'|'landscape'; width:number;height:number; margin:number;gap:number; cut:boolean;perforation:boolean;centerOnSheet:boolean;photoHeight:number; calendarPadding:number; containerPadding:number; titleStrokeColor:string; titleStrokeWidth:number; holidaysText:string; layout:'notes-grid'|'photo-header'|'photo-classic'|'school-banner'|'festive'|'illustrated'; font:string; titleFont:string; contentFont:string; titleScale:number; contentScale:number; titleWeight:number; contentWeight:number; titleSpacing:number; contentSpacing:number; titleCase:TextCase; contentCase:TextCase; titleItalic:boolean; contentItalic:boolean; titleUnderline:boolean; contentUnderline:boolean; accentPalette:string; designs:MonthDesign[]; cover:CoverDesign; sheetImage:string|null; sheetImageOpacity:number; sheetWidth:number; sheetHeight:number; sheetPadding:number; sheetYearLayer:boolean; sheetLayers:CoverLayer[]};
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
type DesignMeta={id:string;name:string;year:number;kind:CalendarKind;createdAt:number;updatedAt:number};
const SHORT_MONTHS=['Ene.','Feb.','Mar.','Abr.','May.','Jun.','Jul.','Ago.','Sep.','Oct.','Nov.','Dic.'];
type AccentPalette={id:string;label:string;description:string;colors:string[]};
// Cuatro paletas de 12 colores (enero → diciembre) para el acento global.
const ACCENT_PALETTES:AccentPalette[]=[
  {id:'pastel',label:'Pastel',description:'Tonos suaves',colors:['#7fa7c9','#d98fa3','#8fbf9f','#d9b77a','#b39ccf','#7fb8bf','#d99a7a','#9bb38a','#c79ab8','#d6a56f','#8fa9c4','#c98f8f']},
  {id:'vivos',label:'Vivos',description:'Alta saturación',colors:['#1e88e5','#e5397a','#22a06b','#f59e0b','#7c4dff','#00a7c4','#ff6b35','#5c940d','#d81b60','#ef6c00','#3949ab','#c62828']},
  {id:'elegantes',label:'Elegantes',description:'Profundos y sobrios',colors:['#1f4e79','#7b2d4e','#1f5c4a','#7a5410','#4a3b7c','#1f5a66','#7c3a22','#3f5a2a','#6b2f5b','#6e4a1f','#33415c','#7a2323']},
  {id:'tierra',label:'Tierra',description:'Cálidos y naturales',colors:['#5b7a8c','#a65d57','#6f8a5e','#b0894f','#8a6f9e','#4f8a86','#b26b45','#7a8f5a','#9c5f7a','#a87b4f','#6b7a8f','#8f4b3f']},
  {id:'lavender',label:'Lavanda',description:'Tonos malva y violeta',colors:['#8a3fc0','#9a44c7','#7d4bd1','#a64bc9','#7546c7','#9143bd','#8350d4','#9f47bf','#7f3fb4','#9660d6','#7240b8','#a34ec4']},
];
const ACCENT_PALETTE_IDS=['manual',...ACCENT_PALETTES.map(p=>p.id)];
const LEGACY_KEY='mundo-inicial.calendar.v1';
const INDEX_KEY='mundo-inicial.calendar.v2.index';
const DEFAULT_IMAGE='/image-example.png';
// Colores predefinidos para el fondo de los meses (el blanco es el primero y el de fábrica).
const BACKGROUND_COLOR_OPTIONS=['#ffffff','#fffdf7','#f8e7e1','#e5eef0','#edf1df','#f4eee2'];
const DEFAULT_MONTH_COLOR='#ffffff';
// Fondo rojo translúcido para resaltar las celdas de los feriados.
const HOLIDAY_CELL_FILL='#ef4444';
const HOLIDAY_CELL_OPACITY=0.12;
// 1 cm reservado en la parte superior de cada hoja A4 para el área de perforado.
const PERFORATION_TOP_MM=10;
const designKey=(id:string)=>`mundo-inicial.calendar.v2.design.${id}`;
const freshCover=():CoverDesign=>({background:'#fffdf7',image:null,imageScale:100,layers:[]});
const freshLayer=(type:'image'|'text'):CoverLayer=>({
  id:`l-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`,
  type,x:50,y:50,face:'top',src:null,w:62,aspect:1,opacity:1,radius:type==='image'?6:0,
  text:type==='text'?'Título':'',font:'default',size:32,color:'#2b3e33',weight:700,align:'center',rotation:0,
});
// El año es una capa de texto más: nace arriba a la izquierda de la cara superior,
// en la misma posición y tamaño que ocupaba el año fijo de la hoja.
const YEAR_LAYER_X=20.9,YEAR_LAYER_Y=8.6,YEAR_LAYER_SIZE=20.2;
// La cara superior se imprime girada 180°, así que su año se coloca espejado
// para que quede en el mismo sitio de la hoja que el de la cara inferior.
const YEAR_LAYER_POS={top:{x:YEAR_LAYER_X,y:YEAR_LAYER_Y},bottom:{x:26.4,y:46.1}};
const freshYearLayer=(year:number,face:'top'|'bottom'='top'):CoverLayer=>({...freshLayer('text'),role:'year',face,x:YEAR_LAYER_POS[face].x,y:YEAR_LAYER_POS[face].y,size:YEAR_LAYER_SIZE,weight:800,color:'#5697d2',text:String(year)});
const fresh=(year=new Date().getFullYear(),kind:CalendarKind='bound'):Project=>({kind,year,orientation:'portrait',width:100,height:110,margin:10,gap:5,cut:true,perforation:true,centerOnSheet:true,photoHeight:130,calendarPadding:0,containerPadding:0,titleStrokeColor:'#27362c',titleStrokeWidth:0,holidaysText:DEFAULT_HOLIDAYS_TEXT,layout:'notes-grid',font:'default',titleFont:'default',contentFont:'default',titleScale:100,contentScale:100,titleWeight:0,contentWeight:0,titleSpacing:0,contentSpacing:0,titleCase:'original',contentCase:'original',titleItalic:false,contentItalic:false,titleUnderline:false,contentUnderline:false,accentPalette:'manual',designs:MONTHS.map((_,i)=>({color:DEFAULT_MONTH_COLOR,image:i===0?DEFAULT_IMAGE:null,imageX:50,imageY:i===0?0:50,imageScale:100,notes:'Nota:',accent:'#5697d2'})),cover:freshCover(),sheetImage:null,sheetImageOpacity:100,sheetWidth:170,sheetHeight:283,sheetPadding:0,sheetYearLayer:true,sheetLayers:kind==='single'?[freshYearLayer(year,'top'),freshYearLayer(year,'bottom')]:[]});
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
function normalizeLayers(raw:unknown):CoverLayer[]{
  return Array.isArray(raw)?raw.filter(l=>l&&typeof l==='object').map((l,i)=>{
    const src=l as Partial<CoverLayer>;
    const type:'image'|'text'=src.type==='text'?'text':'image';
    return {
      id:typeof src.id==='string'&&src.id?src.id:`cover-${i}`,
      type,
      role:src.role==='year'?'year':undefined,
      face:src.face==='bottom'?'bottom':'top',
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
      flipX:src.flipX===true,
      flipY:src.flipY===true,
    };
  }):[];
}
function normalizeCover(raw:unknown):CoverDesign{
  const base=freshCover();
  if(!raw||typeof raw!=='object')return base;
  const v=raw as Partial<CoverDesign>;
  return {background:typeof v.background==='string'?v.background:base.background,image:typeof v.image==='string'?v.image:null,imageScale:clampNum(v.imageScale,100,50,200),layers:normalizeLayers(v.layers)};
}
const imageAspectCache=new Map<string,number>();
function loadImageAspect(src:string):Promise<number>{
  const cached=imageAspectCache.get(src);
  if(cached)return Promise.resolve(cached);
  return new Promise(resolve=>{const img=new window.Image();img.onload=()=>{const aspect=img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:1;imageAspectCache.set(src,aspect);resolve(aspect)};img.onerror=()=>resolve(1);img.src=src});
}
function parseProject(raw:string|null,year:number):Project{
  try{
    const v=raw?JSON.parse(raw):null;
    if(v&&Array.isArray(v.designs)&&v.designs.length===12){
      const base=fresh(year);
      const legacyDefault=v.layout!=='photo-header'&&v.layout!=='photo-classic'&&Number(v.width)===100&&Number(v.height)===75&&(v.photoHeight==null||Number(v.photoHeight)===118);
      const isFontId=(value:unknown):value is string=>typeof value==='string'&&FONT_OPTIONS.some(f=>f.id===value);
      // Los diseños antiguos guardaban una sola fuente global: se hereda en ambos grupos.
      const legacyFont=isFontId(v.font)?v.font:base.font;
      return {
        ...base,
        ...v,
        kind:v.kind==='single'?'single':'bound',
        layout:(v.layout==='photo-header'||v.layout==='photo-classic'||v.layout==='school-banner'||v.layout==='festive'||v.layout==='illustrated')?v.layout:'notes-grid',
        width:legacyDefault?base.width:(Number.isFinite(Number(v.width))&&Number(v.width)>0?Number(v.width):base.width),
        height:legacyDefault?base.height:(Number.isFinite(Number(v.height))&&Number(v.height)>0?Number(v.height):base.height),
        photoHeight:legacyDefault?base.photoHeight:Math.max(60,Math.min(180,Number(v.photoHeight??v.designs[0]?.photoHeight??base.photoHeight))),
        calendarPadding:clampNum(v.calendarPadding,0,0,20),
        containerPadding:clampNum(v.containerPadding,0,0,20),
        titleStrokeColor:typeof v.titleStrokeColor==='string'&&v.titleStrokeColor?v.titleStrokeColor:base.titleStrokeColor,
        titleStrokeWidth:clampNum(v.titleStrokeWidth,base.titleStrokeWidth,0,4),
        holidaysText:typeof v.holidaysText==='string'?v.holidaysText:base.holidaysText,
        perforation:v.perforation!==false,
        centerOnSheet:v.centerOnSheet!==false,
        font:legacyFont,
        titleFont:isFontId(v.titleFont)?v.titleFont:legacyFont,
        contentFont:isFontId(v.contentFont)?v.contentFont:legacyFont,
        titleScale:clampNum(v.titleScale,base.titleScale,60,160),
        contentScale:clampNum(v.contentScale,base.contentScale,60,160),
        titleWeight:[0,400,500,600,700,800].includes(Number(v.titleWeight))?Number(v.titleWeight):base.titleWeight,
        contentWeight:[0,400,500,600,700,800].includes(Number(v.contentWeight))?Number(v.contentWeight):base.contentWeight,
        titleSpacing:clampNum(v.titleSpacing,base.titleSpacing,-0.05,0.2),
        contentSpacing:clampNum(v.contentSpacing,base.contentSpacing,-0.05,0.15),
        titleCase:['original','uppercase','lowercase','capitalize'].includes(v.titleCase)?v.titleCase:'original',
        contentCase:['original','uppercase','lowercase','capitalize'].includes(v.contentCase)?v.contentCase:'original',
        titleItalic:v.titleItalic===true,
        contentItalic:v.contentItalic===true,
        titleUnderline:v.titleUnderline===true,
        contentUnderline:v.contentUnderline===true,
        accentPalette:typeof v.accentPalette==='string'&&ACCENT_PALETTE_IDS.includes(v.accentPalette)?v.accentPalette:'manual',
        year,
        cover:normalizeCover(v.cover),
        sheetImage:typeof v.sheetImage==='string'&&v.sheetImage?v.sheetImage:null,
        sheetImageOpacity:clampNum(v.sheetImageOpacity,100,10,100),
        sheetWidth:clampNum(v.sheetWidth,170,100,210),
        sheetHeight:clampNum(v.sheetHeight,283,100,297),
        sheetPadding:clampNum(v.sheetPadding,0,0,40),
        sheetYearLayer:v.sheetYearLayer!==false,
        sheetLayers:(()=>{
          const layers=normalizeLayers(v.sheetLayers);
          // Los diseños anteriores dibujaban el año fijo: se convierte en capa una sola vez.
          if(v.kind==='single'&&v.sheetYearLayer!==false){
            const missing=(['top','bottom'] as const).filter(f=>!layers.some(l=>l.role==='year'&&l.face===f));
            if(missing.length)return [...missing.map(f=>freshYearLayer(year,f)),...layers];
          }
          return layers;
        })(),
        designs:v.designs.map((d:Partial<MonthDesign>,i:number)=>{
          const rawImage=d.image?.startsWith('/')?d.image:(i===0?DEFAULT_IMAGE:null);
          const merged={...base.designs[i],...d,image:rawImage==='/Enero.png'?DEFAULT_IMAGE:rawImage,imageScale:clampNum(d.imageScale,100,50,200)};
          if(merged.image===DEFAULT_IMAGE&&Number(d.imageX)===50&&Number(d.imageY)===50)merged.imageY=0;
          return merged;
        }),
      };
    }
  }catch{}
  return fresh(year);
}
function serializeProject(project:Project):string{
  const keep=(src:string|null)=>src&&(src.startsWith('data:')||src.startsWith('/'))?src:null;
  const stripLayers=(layers:CoverLayer[])=>layers.map(l=>l.type==='image'?{...l,src:keep(l.src)}:l);
  const cover={...project.cover,image:keep(project.cover.image),layers:stripLayers(project.cover.layers)};
  return JSON.stringify({...project,cover,sheetImage:keep(project.sheetImage),sheetLayers:stripLayers(project.sheetLayers),designs:project.designs.map(d=>({...d,image:d.image?.startsWith('/')?d.image:null}))});
}
function loadIndex():DesignMeta[]{
  try{
    const v=JSON.parse(localStorage.getItem(INDEX_KEY)||'null');
    if(v&&Array.isArray(v.designs))return v.designs.filter((m:DesignMeta)=>m&&typeof m.id==='string').map((m:DesignMeta)=>({id:m.id,name:String(m.name||`Calendario ${m.year}`),year:Number(m.year)||new Date().getFullYear(),kind:m.kind==='single'?'single':'bound',createdAt:Number(m.createdAt)||Date.now(),updatedAt:Number(m.updatedAt)||Number(m.createdAt)||Date.now()}));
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
    metas.push({id,name:`Calendario ${e.year}`,year:e.year,kind:'bound',createdAt:now,updatedAt:now});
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
// Cada fuente se descarga una sola vez: el PDF reutiliza la misma data URL en todas las hojas.
const fontDataCache=new Map<string,string>();
async function fontDataUrl(src:string):Promise<string>{
  const cached=fontDataCache.get(src);
  if(cached)return cached;
  const data=await imageSrcToDataUrl(src);
  fontDataCache.set(src,data);
  return data;
}
// SVG-as-image no carga @font-face externas, así que el texto caía en una fuente de reserva
// y el PDF no coincidía con la vista previa. Aquí se embeben como data URL solo las familias
// que la hoja usa realmente.
let fontFaceCache:{family:string;weight:string;style:string;url:string;range:string}[]|null=null;
function collectFontFaces(cssText:string){
  const faces:{family:string;weight:string;style:string;url:string;range:string}[]=[];
  for(const block of cssText.match(/@font-face\s*\{[^}]*\}/g)||[]){
    const family=/font-family\s*:\s*['"]?([^;'"]+)['"]?/.exec(block)?.[1]?.trim();
    const weight=/font-weight\s*:\s*([^;]+)/.exec(block)?.[1]?.trim()||'400';
    const style=/font-style\s*:\s*([^;]+)/.exec(block)?.[1]?.trim()||'normal';
    const url=/url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(block)?.[1];
    const range=/unicode-range\s*:\s*([^;}]+)/.exec(block)?.[1]?.trim()||'';
    if(family&&url)faces.push({family,weight,style,url,range});
  }
  return faces;
}
async function allFontFaces(){
  if(fontFaceCache)return fontFaceCache;
  const faces:{family:string;weight:string;style:string;url:string;range:string}[]=[];
  const readSheet=async(sheet:CSSStyleSheet)=>{
    let rules:CSSRuleList|null=null;
    try{rules=sheet.cssRules}catch{rules=null}
    if(rules){
      for(const rule of Array.from(rules)){
        if(rule instanceof CSSFontFaceRule)faces.push(...collectFontFaces(rule.cssText));
        else if(rule instanceof CSSImportRule&&rule.href){try{faces.push(...collectFontFaces(await (await fetch(rule.href)).text()))}catch{}}
      }
    }else if(sheet.href){try{faces.push(...collectFontFaces(await (await fetch(sheet.href)).text()))}catch{}}
  };
  for(const sheet of Array.from(document.styleSheets))await readSheet(sheet);
  fontFaceCache=faces;
  return faces;
}
async function embeddedFontCss(used:{family:string;weight:string}[]):Promise<string>{
  const wanted=new Set(used.map(u=>u.family.replace(/['"]/g,'').trim().toLowerCase()).filter(Boolean));
  if(!wanted.size)return '';
  // Se embeben todos los pesos y estilos de cada familia usada. Antes se exigía que el peso
  // coincidiera exactamente y, cuando la familia no lo tenía (DM Sans no trae 800, el peso de
  // las letras de los días), no se embebía nada y el PDF caía en la fuente de reserva.
  const faces=(await allFontFaces()).filter(f=>wanted.has(f.family.replace(/['"]/g,'').trim().toLowerCase()));
  const rules:string[]=[];
  const seen=new Set<string>();
  for(const face of faces){
    const key=`${face.family}|${face.weight}|${face.style}|${face.url}`;
    if(seen.has(key))continue;
    seen.add(key);
    try{
      const data=await fontDataUrl(new URL(face.url,window.location.href).href);
      const range=face.range?`;unicode-range:${face.range}`:'';
      rules.push(`@font-face{font-family:'${face.family}';font-weight:${face.weight};font-style:${face.style};src:url(${data})${range}}`);
    }catch{}
  }
  return rules.join('');
}
async function renderPagePng(svg:SVGSVGElement,widthMm:number,heightMm:number,dpi=240):Promise<Uint8Array>{
  const width=Math.round(widthMm/25.4*dpi),height=Math.round(heightMm/25.4*dpi);
  // Las fuentes deben estar cargadas antes de rasterizar; si no, el texto sale con la de reserva.
  try{await document.fonts.ready}catch{}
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
  const usedFonts: {family:string;weight:string}[]=[];
  for(const node of Array.from(copy.querySelectorAll('[font-family]'))){
    const weight=node.getAttribute('font-weight')||'400';
    for(const family of (node.getAttribute('font-family')||'').split(',').map(s=>s.trim()).filter(Boolean))usedFonts.push({family,weight});
  }
  style.textContent=(await embeddedFontCss(usedFonts))+'.calendar-svg{width:100%;height:100%;overflow:hidden}';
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
function hexRgb(hex:string,fallback=0x7a45d8){
  const match=/^#?([0-9a-f]{6})$/i.exec((hex||'').trim());
  const n=match?parseInt(match[1],16):fallback;
  return [n>>16&255,n>>8&255,n&255] as [number,number,number];
}
// Oscurece un color mezclándolo con tinta azulada (textos y sombras con contraste).
function shadeHex(hex:string,strength=.2){
  const ink=[26,20,46],rgb=hexRgb(hex);
  return '#'+rgb.map((v,i)=>Math.round(v*(1-strength)+ink[i]*strength).toString(16).padStart(2,'0')).join('');
}
function hslOf(hex:string):[number,number,number]{
  const [r,g,b]=hexRgb(hex).map(v=>v/255);
  const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2,d=max-min;
  if(!d)return [0,0,Math.round(l*100)];
  const s=d/(1-Math.abs(2*l-1));
  let h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;
  h=Math.round(h*60);if(h<0)h+=360;
  return [h,Math.round(s*100),Math.round(l*100)];
}
function hslHex(h:number,s:number,l:number){
  h=((h%360)+360)%360;s=Math.max(0,Math.min(100,s))/100;l=Math.max(0,Math.min(100,l))/100;
  const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
  const [r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return '#'+[r,g,b].map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');
}
const clampPct=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
function lumaOf(hex:string){
  const lin=hexRgb(hex).map(v=>{const c=v/255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4)});
  return lin[0]*.2126+lin[1]*.7152+lin[2]*.0722;
}
// Oscurece un color HSL lo justo para que el texto blanco o los números sobre blanco se lean bien.
function readableInk(h:number,s:number,l:number,targetLuma=.3,floorL=36){
  let ll=l;
  while(ll>floorL&&lumaOf(hslHex(h,s,ll))>targetLuma)ll-=2;
  return hslHex(h,s,ll);
}
function LayerStack({layers,viewW,viewH,spaceW=viewW,spaceH=viewH,viewX=0,viewY=0,transform,selectedLayerId,onSelectLayer,onMoveLayer,contentFont}:{layers:CoverLayer[];viewW:number;viewH:number;spaceW?:number;spaceH?:number;viewX?:number;viewY?:number;transform?:string;selectedLayerId?:string|null;onSelectLayer?:(id:string)=>void;onMoveLayer?:(id:string,patch:Partial<CoverLayer>)=>void;contentFont:string}){
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const gRef=useRef<SVGGElement|null>(null);
  const dragRef=useRef<{id:string;startX:number;startY:number;origX:number;origY:number}|null>(null);
  const resizeRef=useRef<{id:string;kind:'resize'|'rotate';layerType:'image'|'text';cx:number;cy:number;cornerX:number;cornerY:number;origW:number;origSize:number;origRotation:number;startAngle:number}|null>(null);
  const interactive=!!onMoveLayer;
  const toPoint=(e:{clientX:number;clientY:number})=>{
    const rect=gRef.current?.ownerSVGElement?.getBoundingClientRect();
    if(!rect||!rect.width||!rect.height)return null;
    return {x:viewX+(e.clientX-rect.left)/rect.width*viewW,y:viewY+(e.clientY-rect.top)/rect.height*viewH};
  };
  const startDrag=(e:ReactPointerEvent<SVGGElement>,layer:CoverLayer)=>{
    onSelectLayer?.(layer.id);
    if(!onMoveLayer)return;
    e.preventDefault();
    dragRef.current={id:layer.id,startX:e.clientX,startY:e.clientY,origX:layer.x,origY:layer.y};
    gRef.current?.ownerSVGElement?.setPointerCapture?.(e.pointerId);
  };
  const startResize=(e:ReactPointerEvent,layer:CoverLayer,handle:'nw'|'ne'|'se'|'sw')=>{
    e.stopPropagation();e.preventDefault();onSelectLayer?.(layer.id);
    if(!onMoveLayer)return;
    const pt=toPoint(e);if(!pt)return;
    const cx=layer.x/100*spaceW,cy=layer.y/100*spaceH;
    const box=layer.type==='image'
      ?{w:Math.max(4,Math.min(200,layer.w))*4,h:Math.max(4,Math.min(200,layer.w))*4/Math.max(.05,layer.aspect||1)}
      :measureTextBox(layer);
    resizeRef.current={id:layer.id,kind:'resize',layerType:layer.type,cx,cy,cornerX:(handle.includes('e')?1:-1)*box.w/2,cornerY:(handle.includes('s')?1:-1)*box.h/2,origW:layer.w,origSize:layer.size,origRotation:layer.rotation,startAngle:0};
    gRef.current?.ownerSVGElement?.setPointerCapture?.(e.pointerId);
  };
  const startRotate=(e:ReactPointerEvent,layer:CoverLayer)=>{
    e.stopPropagation();e.preventDefault();onSelectLayer?.(layer.id);
    if(!onMoveLayer)return;
    const pt=toPoint(e);if(!pt)return;
    const cx=layer.x/100*spaceW,cy=layer.y/100*spaceH;
    resizeRef.current={id:layer.id,kind:'rotate',layerType:layer.type,cx,cy,cornerX:0,cornerY:0,origW:layer.w,origSize:layer.size,origRotation:layer.rotation,startAngle:Math.atan2(pt.y-cy,pt.x-cx)*180/Math.PI};
    gRef.current?.ownerSVGElement?.setPointerCapture?.(e.pointerId);
  };
  const handleMove=(e:{clientX:number;clientY:number})=>{
    if(!onMoveLayer)return;
    const drag=dragRef.current;
    if(drag){
      const rect=gRef.current?.ownerSVGElement?.getBoundingClientRect();
      if(!rect||!rect.width||!rect.height)return;
      const x=Math.round(Math.max(0,Math.min(100,drag.origX+(e.clientX-drag.startX)/rect.width*100))*10)/10;
      const y=Math.round(Math.max(0,Math.min(100,drag.origY+(e.clientY-drag.startY)/rect.height*100))*10)/10;
      if(!Number.isFinite(x)||!Number.isFinite(y))return;
      onMoveLayer(drag.id,{x,y});
      return;
    }
    const rs=resizeRef.current;if(!rs)return;
    const pt=toPoint(e);if(!pt)return;
    if(rs.kind==='rotate'){
      const angle=Math.atan2(pt.y-rs.cy,pt.x-rs.cx)*180/Math.PI;
      onMoveLayer(rs.id,{rotation:normalizeAngle(rs.origRotation+angle-rs.startAngle)});
      return;
    }
    const origDist=Math.hypot(rs.cornerX,rs.cornerY);if(!origDist)return;
    const scale=Math.max(.05,Math.hypot(pt.x-rs.cx,pt.y-rs.cy)/origDist);
    if(rs.layerType==='image')onMoveLayer(rs.id,{w:Math.round(Math.max(5,Math.min(200,rs.origW*scale))*10)/10});
    else onMoveLayer(rs.id,{size:Math.round(Math.max(6,Math.min(140,rs.origSize*scale))*10)/10});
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
  useEffect(()=>{
    const svg=gRef.current?.ownerSVGElement;
    if(!svg||!onMoveLayer)return;
    const move=(e:PointerEvent)=>handleMove(e);
    const up=()=>endPointer();
    svg.addEventListener('pointermove',move);
    svg.addEventListener('pointerup',up);
    svg.addEventListener('pointercancel',up);
    return ()=>{svg.removeEventListener('pointermove',move);svg.removeEventListener('pointerup',up);svg.removeEventListener('pointercancel',up)};
  });
  return (
    <g ref={gRef} transform={transform}>
      {layers.map((layer,index)=>{
        const cx=layer.x/100*spaceW,cy=layer.y/100*spaceH;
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
              <g clipPath={radius>0?`url(#${clipId})`:undefined} opacity={layer.opacity} transform={layer.flipX||layer.flipY?`translate(${cx} ${cy}) scale(${layer.flipX?-1:1} ${layer.flipY?-1:1}) translate(${-cx} ${-cy})`:undefined}>
                {layer.src
                  ?<image href={layer.src} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice"/>
                  :<g><rect x={x} y={y} width={w} height={h} fill="#e8edf0" stroke="#c7d2d6" strokeWidth=".7" strokeDasharray="3 2"/><text x={cx} y={cy+3} textAnchor="middle" fontFamily={contentFont} fontSize="9" fill="#8a9790">Imagen</text></g>}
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
    </g>
  );
}
function Cover({project,cover,small=false,selectedLayerId,onSelectLayer,onMoveLayer}:{project:Project;cover:CoverDesign;small?:boolean;selectedLayerId?:string|null;onSelectLayer?:(id:string)=>void;onMoveLayer?:(id:string,patch:Partial<CoverLayer>)=>void}){
  const viewHeight=400*Math.max(1,project.height)/Math.max(1,project.width);
  const contentFont=fontFor(project.contentFont);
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
      if(!Number.isFinite(x)||!Number.isFinite(y))return;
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
      {cover.image&&(()=>{
        const scale=clampNum(cover.imageScale,100,50,200)/100;
        const imageW=400*scale,imageH=viewHeight*scale;
        return <image href={cover.image} x={(400-imageW)/2} y={(viewHeight-imageH)/2} width={imageW} height={imageH} preserveAspectRatio="xMidYMid slice"/>;
      })()}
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
              <g clipPath={radius>0?`url(#${clipId})`:undefined} opacity={layer.opacity} transform={layer.flipX||layer.flipY?`translate(${cx} ${cy}) scale(${layer.flipX?-1:1} ${layer.flipY?-1:1}) translate(${-cx} ${-cy})`:undefined}>
                {layer.src
                  ?<image href={layer.src} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice"/>
                  :<g><rect x={x} y={y} width={w} height={h} fill="#e8edf0" stroke="#c7d2d6" strokeWidth=".7" strokeDasharray="3 2"/><text x={cx} y={cy+3} textAnchor="middle" fontFamily={contentFont.body} fontSize="9" fill="#8a9790">Imagen</text></g>}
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
  const holidays=(parseHolidayList(project.holidaysText)[month])||[];
  const holidayFor=(day:number)=>holidays.find(h=>h.day===day)||null;
  const holidayFont=(colW:number,base:number,holiday:{lines:string[]})=>Math.min(base,(colW-3)/(Math.max(1,...holiday.lines.map(l=>l.length))*.56));
  const viewHeight=400*Math.max(1,project.height)/Math.max(1,project.width);
  const photoRatio=Math.max(60,Math.min(180,project.photoHeight))/300;
  const photoH=viewHeight*photoRatio;
  const backgroundImageScale=clampNum(design.imageScale,100,50,200)/100;
  const photoSrc=design.image;
  const [photoAspect,setPhotoAspect]=useState(()=>photoSrc?imageAspectCache.get(photoSrc)||0:0);
  useEffect(()=>{
    let alive=true;
    if(!photoSrc){setPhotoAspect(0);return}
    const cached=imageAspectCache.get(photoSrc);
    if(cached){setPhotoAspect(cached);return}
    loadImageAspect(photoSrc).then(aspect=>{if(alive)setPhotoAspect(aspect)});
    return()=>{alive=false};
  },[photoSrc]);
  // Calcula el background-size real de la imagen: a 100% usa cover y, con otro valor,
  // escala las dimensiones de la imagen manteniendo fijo el contenedor.
  const backgroundImageSize=(containerW:number,containerH:number)=>{
    if(Math.abs(backgroundImageScale-1)<1e-4)return 'cover';
    const aspect=photoAspect>0?photoAspect:containerW/Math.max(1,containerH);
    const coverW=Math.max(containerW,containerH*aspect);
    const width=coverW*backgroundImageScale/containerW*100;
    const height=coverW/aspect*backgroundImageScale/containerH*100;
    return `${width.toFixed(3)}% ${height.toFixed(3)}%`;
  };
  const titleStrokeWidth=clampNum(project.titleStrokeWidth,0,0,4);
  const titleStrokeColor=project.titleStrokeColor||'#27362c';
  const accent=design.accent||'#5697d2';
  // Dos grupos tipográficos independientes: título (año, mes y encabezados) y contenido (días, semanas, notas).
  const fontHeading=fontFor(project.titleFont).heading;
  const fontBody=fontFor(project.contentFont).body;
  const titleScale=clampNum(project.titleScale,100,60,160)/100;
  const contentScale=clampNum(project.contentScale,100,60,160)/100;
  const titleWeight=Number(project.titleWeight)||0;
  const contentWeight=Number(project.contentWeight)||0;
  const titleSpacing=clampNum(project.titleSpacing,0,-0.05,0.2);
  const contentSpacing=clampNum(project.contentSpacing,0,-0.05,0.15);
  const tSize=(size:number)=>size*titleScale;
  const cSize=(size:number)=>size*contentScale;
  const tWeight=(base:number|string)=>titleWeight||base;
  const cWeight=(base:number|string)=>contentWeight||base;
  // El espaciado base de cada diseño está en unidades del SVG; el control global suma em adicionales.
  const tTrack=(size:number,base=0)=>base*titleScale+titleSpacing*size;
  const cTrack=(size:number,base=0)=>base*contentScale+contentSpacing*size;
  const titleCaseMode:TextCase=project.titleCase||'original';
  const contentCaseMode:TextCase=project.contentCase||'original';
  const tCase=(text:string|number)=>applyTextCase(text,titleCaseMode);
  const cCase=(text:string|number)=>applyTextCase(text,contentCaseMode);
  const tStyle:{fontStyle?:'italic';textDecoration?:'underline';stroke?:string;strokeWidth?:number;strokeLinejoin?:'round';strokeOpacity?:number;paintOrder?:'stroke'}={fontStyle:project.titleItalic?'italic':undefined,textDecoration:project.titleUnderline?'underline':undefined,...(titleStrokeWidth>0?{stroke:titleStrokeColor,strokeWidth:titleStrokeWidth,strokeLinejoin:'round' as const,strokeOpacity:1,paintOrder:'stroke' as const}:{})};
  const cStyle:{fontStyle?:'italic';textDecoration?:'underline'}={fontStyle:project.contentItalic?'italic':undefined,textDecoration:project.contentUnderline?'underline':undefined};
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  // Padding (en mm) aplicado solo al área del calendario debajo de la fotografía; la foto y la portada no se modifican.
  const lowerTop=photoH,lowerH=Math.max(1,viewHeight-photoH);
  const padUnits=Math.max(0,Math.min(Number(project.calendarPadding)||0,20))*(400/Math.max(1,project.width));
  // El padding se calcula sobre la caja visible del contenido de cada diseño, no sobre el lienzo completo:
  // así el espacio libre queda igual en los cuatro lados (arriba, abajo, izquierda y derecha).
  const lowerPaddingTransform=(x0:number,x1:number,y0:number,y1:number)=>{
    const contentW=Math.max(1,x1-x0),contentH=Math.max(1,y1-y0);
    // Margen base equilibrado para conservar el tamaño original del diseño cuando el padding es 0.
    const baseMargin=((400-contentW)/2+(lowerH-contentH)/2)/2;
    const margin=Math.min(baseMargin+padUnits,Math.max(0,Math.min(200,lowerH/2)-.5));
    const scaleX=Math.max(.15,(400-margin*2)/contentW);
    const scaleY=Math.max(.15,(lowerH-margin*2)/contentH);
    const tx=margin-x0*scaleX,ty=lowerTop+margin-y0*scaleY;
    if(Math.abs(scaleX-1)<1e-4&&Math.abs(scaleY-1)<1e-4&&Math.abs(tx)<1e-3&&Math.abs(ty)<1e-3)return undefined;
    return `translate(${tx} ${ty}) scale(${scaleX} ${scaleY})`;
  };
  // Padding global del contenedor (en mm): amplía el viewBox en los cuatro lados para que
  // la fotografía y el calendario queden dentro de un margen uniforme sobre la hoja.
  const round3=(n:number)=>Math.round(n*1000)/1000;
  const cPad=round3(Math.max(0,Math.min(Number(project.containerPadding)||0,20))*(400/Math.max(1,project.width)));
  const cPadY=round3(cPad*viewHeight/400);
  const vb=`${round3(-cPad)||0} ${round3(-cPadY)||0} ${round3(400+cPad*2)} ${round3(viewHeight+cPadY*2)}`;
  const bgX=round3(-cPad)||0,bgY=round3(-cPadY)||0,bgW=round3(400+cPad*2),bgH=round3(viewHeight+cPadY*2);
  const photo=design.image
    ?<foreignObject x="0" y="0" width="400" height={photoH} style={{overflow:'hidden'}}><div style={{width:'100%',height:'100%',backgroundImage:`url("${design.image}")`,backgroundSize:backgroundImageSize(400,photoH),backgroundRepeat:'no-repeat',backgroundPosition:`${design.imageX}% ${design.imageY}%`}}/></foreignObject>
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
      <svg className={'calendar-svg'+(small?' small':'')} viewBox={vb} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
        <rect x={bgX} y={bgY} width={bgW} height={bgH} fill={design.color}/>
        {photo}
        <g transform={lowerPaddingTransform(10, 379.2, gridTop-14*f, gridBottom)}>
        <text x="18" y={gridTop} fontFamily={fontHeading} fontWeight={tWeight(700)} fontSize={tSize(17.5*f)} fill={accent} letterSpacing={tTrack(tSize(17.5*f))} {...tStyle}>{tCase(project.year)}</text>
        <text x="18" y={photoH+lower*.284} fontFamily={fontHeading} fontWeight={tWeight(300)} fontSize={tSize(47*f)} fill={accent} letterSpacing={tTrack(tSize(47*f),-1.6)} {...tStyle}>{tCase(SHORT_MONTHS[month])}</text>
        <line x1="10" x2="117.6" y1={photoH+lower*.342} y2={photoH+lower*.342} stroke={accent} strokeWidth="0.9"/>
        <rect x={notesLeft} y={notesTop} width={notesRight-notesLeft} height={gridBottom-notesTop} fill="none" stroke="#d6d6d1" strokeWidth="0.55"/>
        <text x={notesLeft+5.6} y={notesTop+lower*.048} fontFamily={fontBody} fontWeight={cWeight(400)} fontSize={cSize(8.8*f)} fill="#5b5b5b" letterSpacing={cTrack(cSize(8.8*f))} {...cStyle}>{cCase(design.notes||'Nota:')}</text>
        {WEEKDAYS.map((day,i)=><text key={day} x={gridLeft+(i+.5)*colW} y={gridTop-7*f} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(400)} fontSize={cSize(9.6*f)} fill="#333" letterSpacing={cTrack(cSize(9.6*f))} {...cStyle}>{cCase(day)}</text>)}
        {cells.map((day,i)=>{
          if(day===null)return null;
          const col=i%7,row=Math.floor(i/7),x=gridLeft+col*colW,y=gridTop+row*(rowH+rowGap);
          const sunday=col===0,holiday=holidayFor(day),isHoliday=!!holiday;
          const hFont=holiday?holidayFont(colW,4.4*f*contentScale,holiday):0;
          return <g key={i}>
            {holiday&&<title>{holiday.name}</title>}
            <rect x={x} y={y} width={colW} height={rowH} fill={isHoliday?HOLIDAY_CELL_FILL:sunday?'#ededeb':'#ffffff'} fillOpacity={isHoliday?HOLIDAY_CELL_OPACITY:sunday?1:.72} stroke="#d7d7d3" strokeWidth="0.5"/>
            <text x={x+colW/2} y={y+rowH*.385} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(sunday||isHoliday?'500':'400')} fontSize={cSize(9.8*f)} fill={sunday||isHoliday?accent:'#333'} letterSpacing={cTrack(cSize(9.8*f))} {...cStyle}>{cCase(day)}</text>
            {holiday&&holiday.lines.map((line,li)=><text key={line} x={x+colW/2} y={y+rowH*.64+li*hFont*1.12} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(600)} fontSize={hFont} fill="#7d7a74" letterSpacing={cTrack(hFont)} {...cStyle}>{cCase(line)}</text>)}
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
    const monthSize=tSize((MONTHS[month].length>8?12.2:14.5)*f);
    const label=cCase(design.notes||'Notas:');
    const chipFont=cSize(7.6*f),chipH=Math.max(14*f,chipFont*1.75),chipW=Math.min(180*f,Math.max(34*f,label.length*chipFont*.62+14*f)),chipX=leftX+10,chipY=notesTop+6*f;
    const r=6*f;
    const headerPath=`M ${rightX} ${mainTop+headH} V ${mainTop+r} Q ${rightX} ${mainTop} ${rightX+r} ${mainTop} H ${rightX+rightW-r} Q ${rightX+rightW} ${mainTop} ${rightX+rightW} ${mainTop+r} V ${mainTop+headH} Z`;
    const iconW=32*f,iconH=28*f,iconX=cx-iconW/2,iconY=tileY+(tileH-iconH)/2;
    return (
      <svg className={'calendar-svg'+(small?' small':'')} viewBox={vb} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
        <rect x={bgX} y={bgY} width={bgW} height={bgH} fill={design.color}/>
        {photo}
        <rect x="0" y="0" width="400" height={photoH} fill={tint} opacity={design.image?0.12:0.55}/>
        <g transform={lowerPaddingTransform(10, 390, mainTop, viewHeight-10)}>
        <text x={cx} y={mainTop+17*f} textAnchor="middle" fontFamily={fontHeading} fontWeight={tWeight(800)} fontSize={tSize(20*f)} fill={accent} letterSpacing={tTrack(tSize(20*f))} {...tStyle}>{tCase(project.year)}</text>
        <line x1={leftX+5} x2={leftX+leftW-5} y1={mainTop+26*f} y2={mainTop+26*f} stroke={accent} strokeWidth={1.5*f} strokeLinecap="round"/>
        <rect x={leftX} y={badgeY} width={leftW} height={badgeH} rx={7*f} fill={accent}/>
        <text x={cx} y={badgeY+badgeH*.68} textAnchor="middle" fontFamily={fontHeading} fontWeight={tWeight(700)} fontSize={monthSize} fill="#fff" letterSpacing={tTrack(monthSize)} {...tStyle}>{tCase(MONTHS[month])}</text>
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
        {WEEKDAYS.map((day,i)=><text key={day} x={rightX+(i+.5)*colW} y={mainTop+headH*.68} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(700)} fontSize={cSize(8.4*f)} fill={i===0?accent:'#45413e'} letterSpacing={cTrack(cSize(8.4*f))} {...cStyle}>{cCase(day)}</text>)}
        {Array.from({length:rows-1},(_,i)=><line key={`h${i}`} x1={rightX} x2={rightX+rightW} y1={mainTop+headH+(i+1)*rowH} y2={mainTop+headH+(i+1)*rowH} stroke="#e8e6e1" strokeWidth={0.6}/>)}
        {Array.from({length:6},(_,i)=><line key={`v${i}`} x1={rightX+(i+1)*colW} x2={rightX+(i+1)*colW} y1={mainTop+headH} y2={mainBottom} stroke="#e8e6e1" strokeWidth={0.6}/>)}
        <line x1={rightX} x2={rightX+rightW} y1={mainTop+headH} y2={mainTop+headH} stroke="#e0ddd6" strokeWidth={0.6}/>
        <rect x={rightX} y={mainTop} width={rightW} height={mainH} rx={r} fill="none" stroke="#e3e1db" strokeWidth={0.7}/>
        {cells.map((day,i)=>{
          if(day===null)return null;
          const col=i%7,row=Math.floor(i/7),x=rightX+(col+.5)*colW,rowTop=mainTop+headH+row*rowH;
          const holiday=holidayFor(day),isHoliday=!!holiday;
          const hLines=holiday?holiday.lines.length:0;
          const hFont=holiday?Math.min(holidayFont(colW,4.2*f*contentScale,holiday),(rowH*.3)/(hLines*1.08)):0;
          const hLast=rowTop+rowH-1.1,hFirst=hLast-(hLines-1)*hFont*1.08;
          return <g key={i}>
            {holiday&&<title>{holiday.name}</title>}
            {holiday&&<rect x={rightX+col*colW} y={rowTop} width={colW} height={rowH} fill={HOLIDAY_CELL_FILL} fillOpacity={HOLIDAY_CELL_OPACITY}/>}
            <text x={x} y={rowTop+rowH*.65} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(col===0||isHoliday?'700':'600')} fontSize={cSize(9.4*f)} fill={col===0||isHoliday?accent:'#3d3a38'} letterSpacing={cTrack(cSize(9.4*f))} {...cStyle}>{cCase(day)}</text>
            {holiday&&holiday.lines.map((line,li)=><text key={line} x={x} y={hFirst+li*hFont*1.08} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(600)} fontSize={hFont} fill="#7d7a74" letterSpacing={cTrack(hFont)} {...cStyle}>{cCase(line)}</text>)}
          </g>;
        })}
        <rect x={leftX} y={notesTop} width="380" height={notesH} rx={8*f} fill="#fff" fillOpacity="0.92" stroke="#dcdad4" strokeWidth={0.7}/>
        <rect x={chipX} y={chipY} width={chipW} height={chipH} rx={4*f} fill={tint}/>
        <text x={chipX+chipW/2} y={chipY+chipH*.72} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(700)} fontSize={chipFont} fill="#3d3a38" letterSpacing={cTrack(chipFont)} {...cStyle}>{label}</text>
        <line x1={chipX+chipW+6*f} x2={leftX+370} y1={notesTop+13*f} y2={notesTop+13*f} stroke="#cfcdc8" strokeWidth={0.5}/>
        <line x1={leftX+10} x2={leftX+370} y1={notesTop+25*f} y2={notesTop+25*f} stroke="#cfcdc8" strokeWidth={0.5}/>
        <line x1={leftX+10} x2={leftX+370} y1={notesTop+37*f} y2={notesTop+37*f} stroke="#cfcdc8" strokeWidth={0.5}/>
        </g>
      </svg>
    );
  }
  if(project.layout==='school-banner'){
    const lower=viewHeight-photoH;
    const f=Math.max(.78,Math.min(1.12,lower/249));
    const headerBg=tintHex(accent,.26),sundayBg=tintHex(accent,.14),gridLine=tintHex(accent,.38),gridBorder=tintHex(accent,.55),bannerBg=tintHex(accent,.2),yearInk=tintHex(accent,.55);
    const rows=Math.max(4,Math.ceil(cells.length/7));
    // Banda del mes: pill celeste con destellos amarillos.
    const bannerH=lower*.105,bannerMid=photoH+lower*.107,bannerW=Math.min(280,400*.68),bannerX=(400-bannerW)/2;
    // Tabla a todo el ancho con cabecera y domingo resaltado; ocupa también el espacio inferior (sin área de notas).
    const gridLeft=14,gridRight=386,gridW=gridRight-gridLeft,colW=gridW/7,corner=5*f;
    const gridTop=photoH+lower*.19,gridBottom=photoH+lower*.985,headH=15.5*f,rowH=(gridBottom-gridTop-headH)/rows;
    const headerPath=`M ${gridLeft} ${gridTop+headH} V ${gridTop+corner} Q ${gridLeft} ${gridTop} ${gridLeft+corner} ${gridTop} H ${gridRight-corner} Q ${gridRight} ${gridTop} ${gridRight} ${gridTop+corner} V ${gridTop+headH} Z`;
    return (
      <svg className={'calendar-svg'+(small?' small':'')} viewBox={vb} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
        <rect x={bgX} y={bgY} width={bgW} height={bgH} fill={design.color}/>
        {photo}
        <g transform={lowerPaddingTransform(14, 386, photoH+lower*.0545, gridBottom)}>
        <rect x={bannerX} y={bannerMid-bannerH/2} width={bannerW} height={bannerH} rx={bannerH/2} fill={bannerBg}/>
        <text x="200" y={bannerMid+6.6*f*titleScale} textAnchor="middle" fontFamily={fontHeading} fontWeight={tWeight(800)} letterSpacing={tTrack(tSize(19*f))} {...tStyle}>
          <tspan fontSize={tSize(19*f)} fill={accent}>{tCase(MONTHS[month].toUpperCase())}</tspan>
          <tspan fontSize={tSize(14*f)} fill={yearInk} dx={7*f}>{tCase(project.year)}</tspan>
        </text>
        {/* Fondo blanco del cuerpo de la tabla con las esquinas inferiores redondeadas. */}
        <path d={`M ${gridLeft} ${gridTop+headH} H ${gridRight} V ${gridBottom-corner} Q ${gridRight} ${gridBottom} ${gridRight-corner} ${gridBottom} H ${gridLeft+corner} Q ${gridLeft} ${gridBottom} ${gridLeft} ${gridBottom-corner} Z`} fill="#ffffff"/>
        <path d={headerPath} fill={headerBg}/>
        {Array.from({length:rows},(_,row)=><rect key={row} x={gridLeft} y={gridTop+headH+row*rowH} width={colW} height={rowH} fill={sundayBg}/>)}
        {Array.from({length:6},(_,i)=><line key={`v${i}`} x1={gridLeft+(i+1)*colW} x2={gridLeft+(i+1)*colW} y1={gridTop} y2={gridBottom} stroke={gridLine} strokeWidth={0.6*f}/>)}
        {Array.from({length:rows-1},(_,i)=><line key={`h${i}`} x1={gridLeft} x2={gridRight} y1={gridTop+headH+(i+1)*rowH} y2={gridTop+headH+(i+1)*rowH} stroke={gridLine} strokeWidth={0.6*f}/>)}
        <line x1={gridLeft} x2={gridRight} y1={gridTop+headH} y2={gridTop+headH} stroke={gridLine} strokeWidth={0.6*f}/>
        {WEEKDAYS.map((day,i)=><text key={day} x={gridLeft+(i+.5)*colW} y={gridTop+headH*.72} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(700)} fontSize={cSize(9.3*f)} fill={i===0?accent:'#3d3a38'} letterSpacing={cTrack(cSize(9.3*f))} {...cStyle}>{cCase(day.toUpperCase())}</text>)}
        {cells.map((day,i)=>{
          if(day===null)return null;
          const col=i%7,row=Math.floor(i/7),x=gridLeft+col*colW,y=gridTop+headH+row*rowH;
          const sunday=col===0,holiday=holidayFor(day),isHoliday=!!holiday;
          const hLines=holiday?holiday.lines.length:0;
          const hFont=holiday?Math.min(holidayFont(colW,4.2*f*contentScale,holiday),(rowH*.3)/(hLines*1.12)):0;
          const hLast=y+rowH-1.1,hFirst=hLast-(hLines-1)*hFont*1.12;
          return <g key={i}>
            {holiday&&<title>{holiday.name}</title>}
            {holiday&&<rect x={x} y={y} width={colW} height={rowH} fill={HOLIDAY_CELL_FILL} fillOpacity={HOLIDAY_CELL_OPACITY}/>}
            <text x={x+colW/2} y={y+rowH*.64} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(sunday||isHoliday?'700':'600')} fontSize={cSize(10.4*f)} fill={sunday||isHoliday?accent:'#3d3a38'} letterSpacing={cTrack(cSize(10.4*f))} {...cStyle}>{cCase(day)}</text>
            {holiday&&holiday.lines.map((line,li)=><text key={line} x={x+colW/2} y={hFirst+li*hFont*1.12} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(600)} fontSize={hFont} fill="#7d7a74" letterSpacing={cTrack(hFont)} {...cStyle}>{cCase(line)}</text>)}
          </g>;
        })}
        <rect x={gridLeft} y={gridTop} width={gridW} height={gridBottom-gridTop} rx={corner} fill="none" stroke={gridBorder} strokeWidth={1.1*f}/>
        </g>
      </svg>
    );
  }
  if(project.layout==='illustrated'){
    // Diseño tipo tarjeta ilustrada: fotografía arriba, banda del mes centrada y
    // calendario limpio de lunes a domingo, solo con números (domingos en rojo).
    const lower=viewHeight-photoH;
    const f=Math.max(.78,Math.min(1.12,lower/249));
    const bandH=lower*.22,weekH=lower*.12;
    const bandColor=tintHex(accent,.32);
    const ink='#16202a',red='#e02424';
    const monthSize=Math.min(bandH*.62*titleScale,bandH*.92,380/Math.max(4,MONTHS[month].length*.56));
    const weekNames=['L','M','M','J','V','S','D'];
    const weekSize=Math.min(weekH*.58,17*f)*contentScale;
    const lead=(new Date(project.year,month,1).getDay()+6)%7;
    const daysInMonth=new Date(project.year,month+1,0).getDate();
    const rows=Math.max(4,Math.ceil((lead+daysInMonth)/7));
    const tableX=8,tableY=photoH+bandH+5*f,tableW=384,tableH=Math.max(1,viewHeight-lower*.025-tableY);
    const gridLeft=tableX+1,gridW=tableW-2,colW=gridW/7;
    const datesTop=photoH+bandH+weekH,datesBottom=tableY+tableH-1;
    const rowH=(datesBottom-datesTop)/rows;
    const daySize=Math.min(rowH*.56,19*f)*contentScale;
    const cellStroke=tintHex(accent,.24);
    // Año superpuesto en la esquina superior derecha de la fotografía.
    const yearFontSize=tSize(13.5*f);
    const yearPillH=Math.max(22*f,yearFontSize*1.55);
    const yearPillW=Math.max(42*f,String(project.year).length*yearFontSize*.62+16*f);
    const yearPillX=tableX+tableW-yearPillW-8*f,yearPillY=8*f;
    return (
      <svg className={'calendar-svg'+(small?' small':'')} viewBox={vb} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
        <rect x={bgX} y={bgY} width={bgW} height={bgH} fill={design.color}/>
        {photo}
        <g opacity=".72">
          <rect x={yearPillX} y={yearPillY} width={yearPillW} height={yearPillH} rx={yearPillH/2} fill="#ffffff" fillOpacity=".82"/>
          <text x={yearPillX+yearPillW/2} y={yearPillY+yearPillH*.5+yearFontSize*.35} textAnchor="middle" fontFamily={fontHeading} fontWeight={tWeight(800)} fontSize={yearFontSize} fill="#101820" letterSpacing={tTrack(yearFontSize)} {...tStyle}>{tCase(project.year)}</text>
        </g>
        <g transform={lowerPaddingTransform(tableX, tableX+tableW, photoH, tableY+tableH)}>
        <rect x={tableX} y={photoH} width={tableW} height={bandH} rx="10" fill={bandColor}/>
        <text x="200" y={photoH+bandH*.5+monthSize*.35} textAnchor="middle" fontFamily={fontHeading} fontWeight={tWeight(800)} fontSize={monthSize} fill="#101820" letterSpacing={tTrack(monthSize,.5)} {...tStyle}>{tCase(MONTHS[month])}</text>
        <rect x={tableX} y={tableY} width={tableW} height={tableH} rx="4" fill="#ffffff" stroke={tintHex(accent,.35)} strokeWidth={Math.max(.8,f)}/>
        <rect x={tableX+1} y={tableY+1} width={tableW-2} height={Math.max(0,datesTop-tableY-1)} rx="3" fill={tintHex(accent,.16)}/>
        {Array.from({length:rows},(_,r)=>Array.from({length:7},(_,c)=><rect key={`${r}-${c}`} x={gridLeft+c*colW} y={datesTop+r*rowH} width={colW} height={rowH} fill="none" stroke={cellStroke} strokeWidth={Math.max(.45,.6*f)}/>))}
        {weekNames.map((day,i)=><text key={i} x={gridLeft+(i+.5)*colW} y={tableY+(datesTop-tableY)*.5+weekSize*.36} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(700)} fontSize={weekSize} fill={i===6?red:ink} letterSpacing={cTrack(weekSize)} {...cStyle}>{cCase(day)}</text>)}
        {Array.from({length:rows*7},(_,i)=>{
          const day=i-lead+1;
          if(day<1||day>daysInMonth)return null;
          const col=i%7,row=Math.floor(i/7),sunday=col===6;
          const holiday=holidayFor(day),isHoliday=!!holiday;
          return <g key={i}>
            {holiday&&<title>{holiday.name}</title>}
            <text x={gridLeft+(col+.5)*colW} y={datesTop+row*rowH+rowH*.5+daySize*.36} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(sunday||isHoliday?'700':'600')} fontSize={daySize} fill={sunday||isHoliday?red:ink} letterSpacing={cTrack(daySize)} {...cStyle}>{cCase(day)}</text>
          </g>;
        })}
        </g>
      </svg>
    );
  }
  if(project.layout==='festive'){
    // Diseño tipo tarjeta: año y mes arriba a la izquierda, calendario debajo,
    // fotografía enmarcada a la derecha y tarjeta de notas al pie.
    // La paleta del mes tiñe fondo, píldora, cabecera, bordes y acentos; los domingos y festivos usan un tono análogo de contraste.
    const [ah,as_,al]=hslOf(accent);
    const primary=readableInk(ah,clampPct(Math.max(as_,62),0,92),clampPct(al-4,42,52),.22,30);
    const monthLight=hslHex(ah,clampPct(Math.max(as_,56),0,88),clampPct(al+1,50,58));
    const monthDeep=hslHex(ah,clampPct(Math.max(as_,60),0,90),clampPct(al-9,36,46));
    const accent2=readableInk((ah+54)%360,clampPct(Math.max(as_+8,74),0,96),clampPct(al,44,54),.26,38);
    const borderCol=hslHex(ah,clampPct(Math.max(as_*.92,48),0,82),clampPct(al+2,50,57));
    const headTop=hslHex(ah,clampPct(Math.max(as_*.94,46),0,82),clampPct(al+6,54,60));
    const headBottom=hslHex(ah,clampPct(Math.max(as_,50),0,86),clampPct(al,48,53));
    const lineCol=hslHex((ah+10)%360,clampPct(Math.max(as_*.62,40),0,70),clampPct(al+30,70,80));
    const ink=shadeHex(primary,.78);
    const gridLine=tintHex(primary,.22);
    const pillId=`${uid}-festive-pill`,headId=`${uid}-festive-head`,chipId=`${uid}-festive-chip`,gridClipId=`${uid}-festive-grid`,bodyClipId=`${uid}-festive-body`,photoClipId=`${uid}-festive-photo`;
    // Todo se deriva de una lámina de referencia de 400 × 320: el ancho es fijo y la altura se escala con la hoja.
    const sy=viewHeight/320,fs=Math.max(.82,Math.min(1.2,sy));
    const notesLeft=8,notesRight=392,notesW=notesRight-notesLeft;
    const notesBottom=299.8*sy,notesH=61.6*sy,notesTop=notesBottom-notesH,notesR=Math.min(17,notesH*.24);
    const gridLeft=12,gridRight=222.5,gridW=gridRight-gridLeft,bw=2,colW=(gridW-bw*2)/7;
    const gridTop=72*sy,gridBottom=225.2*sy,gridH=gridBottom-gridTop,corner=Math.max(8,Math.min(10.5,10.2*sy+.6)),bodyR=Math.max(6,Math.min(8.2,corner*.76));
    const headH=Math.min(21.9*sy,gridH*.24),bodyTop=gridTop+headH,bodyH=gridBottom-bw-bodyTop;
    // Radio inferior de 5: redondea la base sin recortar las celdas de la última semana.
    const bottomR=5,bodyBottomR=Math.max(1,bottomR-bw);
    const bodyPath=`M ${gridLeft+bw} ${gridBottom-bw-bodyBottomR} V ${bodyTop+bodyR} Q ${gridLeft+bw} ${bodyTop} ${gridLeft+bw+bodyR} ${bodyTop} H ${gridRight-bw-bodyR} Q ${gridRight-bw} ${bodyTop} ${gridRight-bw} ${bodyTop+bodyR} V ${gridBottom-bw-bodyBottomR} Q ${gridRight-bw} ${gridBottom-bw} ${gridRight-bw-bodyBottomR} ${gridBottom-bw} H ${gridLeft+bw+bodyBottomR} Q ${gridLeft+bw} ${gridBottom-bw} ${gridLeft+bw} ${gridBottom-bw-bodyBottomR} Z`;
    const gridPath=`M ${gridLeft} ${gridBottom-bottomR} V ${gridTop+corner} Q ${gridLeft} ${gridTop} ${gridLeft+corner} ${gridTop} H ${gridRight-corner} Q ${gridRight} ${gridTop} ${gridRight} ${gridTop+corner} V ${gridBottom-bottomR} Q ${gridRight} ${gridBottom} ${gridRight-bottomR} ${gridBottom} H ${gridLeft+bottomR} Q ${gridLeft} ${gridBottom} ${gridLeft} ${gridBottom-bottomR} Z`;
    const photoLeft=229.5,photoTop=11.4*sy,photoBottom=230.4*sy,photoW=161,photoHFrame=photoBottom-photoTop,frameR=Math.max(5,Math.min(9,5.8*sy)),innerPad=3.3*Math.max(.95,Math.min(1.05,fs));
    const innerX=photoLeft+innerPad,innerY=photoTop+innerPad,innerW=photoW-innerPad*2,innerH=photoHFrame-innerPad*2,innerR=Math.max(3.6,frameR-innerPad*.72);
    // Año y mes comparten una sola línea para liberar altura y agrandar la tabla del calendario.
    const leftCenter=124,headY=40*sy,yearSize=25*Math.min(1.12,fs)*titleScale;
    const monthText=tCase(MONTHS[month].toUpperCase());
    const pillH=22*sy*titleScale;
    const monthBase=monthText.length>9?13:monthText.length===9?14.5:monthText.length===8?16:monthText.length===7?18:20;
    const monthSize=monthBase*Math.min(1.06,Math.max(.86,sy))*titleScale;
    const pillW=Math.min(150,Math.max(74,monthText.length*monthSize*.62+monthSize*1.3));
    const yearW=String(project.year).length*yearSize*.6,headGap=7;
    const headLineX=leftCenter-(yearW+headGap+pillW)/2;
    const yearX=headLineX+yearW/2,pillX=headLineX+yearW+headGap,pillTop=headY-pillH/2;
    const rawLabel=design.notes&&design.notes!=='Nota:'?design.notes:'Notas';
    const label=cCase((/[:：]$/.test(rawLabel.trim())?rawLabel.trim():`${rawLabel.trim()}:`).toUpperCase());
    const lead=(new Date(project.year,month,1).getDay()+6)%7;
    const daysInMonth=new Date(project.year,month+1,0).getDate();
    const rows=Math.max(4,Math.min(6,Math.ceil((lead+daysInMonth)/7)));
    const rowH=bodyH/rows;
    const weekNames=['LUN','MAR','MIÉ','JUE','VIE','SÁB','DOM'];
    const weekSize=Math.max(8,Math.min(10.1,colW*.34))*contentScale;
    const daySize=Math.max(7.2,Math.min(12.5,rowH*.48))*contentScale;
    const chipBaseH=Math.max(11,Math.min(17.5,notesH*.23)),chipH=chipBaseH*Math.max(1,contentScale),chipFont=Math.max(7.5,Math.min(13,chipBaseH*.84))*contentScale;
    // Padding interno de la tarjeta de notas y borde de acento más grueso y claro.
    const notesPad=Math.max(3.2,Math.min(6,notesH*.075));
    const notesBorder=tintHex(primary,.42),notesStroke=Math.max(1.6,1.9*fs);
    const notesInnerTop=notesTop+notesPad,notesInnerH=notesH-notesPad*2;
    const chipX=notesLeft+notesPad+41*Math.max(.9,Math.min(1.06,fs));
    // El título se centra sobre la línea del borde superior de la tarjeta.
    const chipY=notesTop-chipH/2;
    const maxChipW=notesW-60-notesPad*2,fitChip=Math.min(1,(maxChipW-chipFont*1.15)/Math.max(1,label.length*chipFont*.66)),chipFontFit=chipFont*fitChip;
    const chipW=Math.min(maxChipW,Math.max(34,label.length*chipFontFit*.66+chipFontFit*1.15));
    const lineX1=notesLeft+notesPad+55,lineX2=notesRight-notesPad-36.5;
    const heartX=notesRight-notesPad-16.5,heartY=notesInnerTop+notesInnerH*.345,heartS=Math.max(.84,Math.min(.95,notesH/70));
    const pencilW=Math.min(25,Math.max(18,21.5*fs)),pencilL=Math.max(30,notesH-4.5*Math.min(1.1,fs)-notesPad*2);
    const erL=pencilL*.19,ferL=pencilL*.115,bodyY=erL+ferL,bodyL=pencilL*.44,woodY=bodyY+bodyL,woodTip=pencilL*.935,hw=pencilW/2;
    const pencilX=29+notesPad,pencilY=notesInnerTop+(notesInnerH-pencilL)/2;
    return (
      <svg className={'calendar-svg'+(small?' small':'')} viewBox={vb} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
        <defs>
          <linearGradient id={pillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={monthLight}/>
            <stop offset="1" stopColor={monthDeep}/>
          </linearGradient>
          <linearGradient id={headId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={headTop}/>
            <stop offset="1" stopColor={headBottom}/>
          </linearGradient>
          <linearGradient id={chipId} x1="0" y1="0" x2="1" y2=".2">
            <stop offset="0" stopColor={headTop}/>
            <stop offset="1" stopColor={monthDeep}/>
          </linearGradient>
          <clipPath id={gridClipId}><path d={gridPath}/></clipPath>
          <clipPath id={bodyClipId}><path d={bodyPath}/></clipPath>
          <clipPath id={photoClipId}><rect x={innerX} y={innerY} width={innerW} height={innerH} rx={innerR}/></clipPath>
        </defs>
        <rect x={bgX} y={bgY} width={bgW} height={bgH} fill={design.color}/>
        {/* Onda decorativa sutil en la parte superior, sobre el fondo sólido. */}
        <path d={`M ${bgX} ${bgY} H ${bgX+bgW} V ${bgY+bgH*.052} C ${bgX+bgW*.74} ${bgY+bgH*.118} ${bgX+bgW*.42} ${bgY-bgH*.012} ${bgX} ${bgY+bgH*.062} Z`} fill={primary} opacity=".07"/>
        <text x={yearX} y={headY+yearSize*.35} textAnchor="middle" fontFamily={fontHeading} fontWeight={tWeight(800)} fontSize={yearSize} letterSpacing={tTrack(yearSize,-1.2)} fill={primary} {...tStyle}>{tCase(project.year)}</text>
        <rect x={pillX} y={pillTop} width={pillW} height={pillH} rx={pillH/2} fill={`url(#${pillId})`}/>
        <text x={pillX+pillW/2} y={headY+monthSize*.35} textAnchor="middle" fontFamily={fontHeading} fontWeight={tWeight(800)} fontSize={monthSize} fill="#fff" letterSpacing={tTrack(monthSize,.4)} {...tStyle}>{monthText}</text>
        {/* Marco de fotografía (sin sombra) */}
        <rect x={photoLeft} y={photoTop} width={photoW} height={photoHFrame} rx={frameR} fill="#fff"/>
        <g clipPath={`url(#${photoClipId})`}>
          <rect x={innerX} y={innerY} width={innerW} height={innerH} fill={tintHex(primary,.18)}/>
          {design.image
            ?<g transform={`translate(${innerX} ${innerY})`}><foreignObject x="0" y="0" width={innerW} height={innerH} style={{overflow:'hidden'}}><div style={{width:'100%',height:'100%',backgroundImage:`url("${design.image}")`,backgroundSize:backgroundImageSize(innerW,innerH),backgroundRepeat:'no-repeat',backgroundPosition:`${design.imageX}% ${design.imageY}%`}}/></foreignObject></g>
            :<g fill={tintHex(primary,.4)}><circle cx={innerX+innerW*.68} cy={innerY+innerH*.2} r={innerW*.11}/><path d={`M ${innerX} ${innerY+innerH} L ${innerX+innerW*.34} ${innerY+innerH*.5} L ${innerX+innerW*.58} ${innerY+innerH*.74} L ${innerX+innerW*.78} ${innerY+innerH*.56} L ${innerX+innerW} ${innerY+innerH} Z`}/></g>}
        </g>
        {/* Tabla del mes (lunes primero, sin sombra) */}
        <g clipPath={`url(#${gridClipId})`}>
          <path d={gridPath} fill={borderCol}/>
          <rect x={gridLeft+bw} y={gridTop+bw} width={gridW-bw*2} height={headH} fill={`url(#${headId})`}/>
          <path d={bodyPath} fill="#fff"/>
          <g clipPath={`url(#${bodyClipId})`}>
            {Array.from({length:rows-1},(_,i)=><line key={`h${i}`} x1={gridLeft+bw} x2={gridRight-bw} y1={bodyTop+(i+1)*rowH} y2={bodyTop+(i+1)*rowH} stroke={gridLine} strokeWidth=".9"/>)}
            {Array.from({length:6},(_,i)=><line key={`v${i}`} x1={gridLeft+bw+(i+1)*colW} x2={gridLeft+bw+(i+1)*colW} y1={bodyTop} y2={gridBottom-bw} stroke={gridLine} strokeWidth=".9"/>)}
          </g>
        </g>
        {weekNames.map((day,i)=><text key={day} x={gridLeft+bw+(i+.5)*colW} y={gridTop+(headH+bw)/2+weekSize*.34} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(800)} fontSize={weekSize} fill={i===6?'#ffdf4d':'#fff'} letterSpacing={cTrack(weekSize,.5)} {...cStyle}>{cCase(day)}</text>)}
        {Array.from({length:rows*7},(_,i)=>{
          const day=i-lead+1;
          if(day<1||day>daysInMonth)return null;
          const col=i%7,row=Math.floor(i/7),cx=gridLeft+bw+(col+.5)*colW,cy=bodyTop+row*rowH;
          const holiday=holidayFor(day),isHoliday=!!holiday,hot=col===6||isHoliday;
          // El número queda centrado igual que el resto de días; el nombre va al pie de la celda.
          const hLines=holiday?holiday.lines.length:0;
          const dayBase=cy+rowH*.5+daySize*.35;
          const hFont=holiday?Math.min(3.4*contentScale,holidayFont(colW,3.4*contentScale,holiday),(rowH*.3)/(hLines*1.12)):0;
          const hLast=cy+rowH-1.1,hFirst=hLast-(hLines-1)*hFont*1.12;
          return <g key={i}>
            {holiday&&<title>{holiday.name}</title>}
            {holiday&&<rect x={gridLeft+bw+col*colW} y={bodyTop+row*rowH} width={colW} height={rowH} fill={HOLIDAY_CELL_FILL} fillOpacity={HOLIDAY_CELL_OPACITY} clipPath={`url(#${bodyClipId})`}/>}
            <text x={cx} y={dayBase} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(hot?'800':'700')} fontSize={daySize} fill={hot?accent2:ink} letterSpacing={cTrack(daySize)} {...cStyle}>{cCase(day)}</text>
            {holiday&&holiday.lines.map((line,li)=><text key={line} x={cx} y={hFirst+li*hFont*1.12} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(600)} fontSize={hFont} fill={accent2} letterSpacing={cTrack(hFont)} {...cStyle}>{cCase(line)}</text>)}
          </g>;
        })}
        {/* Tarjeta de notas (sin sombra, con borde de acento) */}
        <rect x={notesLeft} y={notesTop} width={notesW} height={notesH} rx={notesR} fill="#fff" stroke={notesBorder} strokeWidth={notesStroke}/>
        <g transform={`translate(${pencilX} ${pencilY}) rotate(-22)`}>
          {/* Goma rosada */}
          <path d={`M ${-hw} ${erL} V ${hw*.5} Q ${-hw} 0 0 0 Q ${hw} 0 ${hw} ${hw*.5} V ${erL} Z`} fill="#fb7dc0" stroke={ink} strokeWidth="1.05" strokeLinejoin="round"/>
          <path d={`M ${-hw+3.2} ${Math.min(erL-2.6,8.5)} Q ${-hw+4.6} 2.6 -1.2 2.3`} fill="none" stroke="#ffb5dd" strokeWidth="1.7" strokeLinecap="round"/>
          {/* Virola metálica */}
          <rect x={-hw} y={erL} width={pencilW} height={ferL} fill="#e4e6e8" stroke={ink} strokeWidth="1.05"/>
          <rect x={-hw+2.1} y={erL+.9} width={pencilW-4.2} height={Math.max(1.2,ferL-1.8)} fill="#f9fafb" opacity=".9"/>
          {/* Cuerpo amarillo */}
          <rect x={-hw} y={bodyY} width={pencilW} height={bodyL} fill="#ffcb2c" stroke={ink} strokeWidth="1.05"/>
          <rect x={-hw+.9} y={bodyY+.9} width={pencilW*.22} height={bodyL-1.8} fill="#f79a0b" opacity=".92"/>
          <rect x={hw-pencilW*.28} y={bodyY+.9} width={pencilW*.13} height={bodyL-1.8} fill="#ffe167" opacity=".9"/>
          {/* Madera con borde festoneado y punta */}
          <path d={`M ${-hw} ${woodY} Q ${-hw*.62} ${woodY-pencilL*.035} ${-hw*.3} ${woodY} Q 0 ${woodY-pencilL*.052} ${hw*.3} ${woodY} Q ${hw*.62} ${woodY-pencilL*.035} ${hw} ${woodY} L ${hw*.3} ${woodTip} H ${-hw*.3} Z`} fill="#f5cf9d" stroke={ink} strokeWidth="1.05" strokeLinejoin="round"/>
          <path d={`M ${-hw*.3} ${woodTip} L 0 ${pencilL} L ${hw*.3} ${woodTip} Z`} fill="#231d2b" stroke={ink} strokeWidth="1.05" strokeLinejoin="round"/>
        </g>
        <rect x={chipX} y={chipY} width={chipW} height={chipH} rx={chipH/2} fill={`url(#${chipId})`}/>
        <text x={chipX+chipW/2} y={chipY+chipH/2+chipFontFit*.34} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(800)} fontSize={chipFontFit} fill="#fff" letterSpacing={cTrack(chipFontFit,.4)} {...cStyle}>{label}</text>
        {[.351,.572,.776].map((ratio,i)=><line key={i} x1={lineX1} x2={lineX2} y1={notesInnerTop+notesInnerH*ratio} y2={notesInnerTop+notesInnerH*ratio} stroke={lineCol} strokeWidth="1.7" strokeLinecap="round" strokeDasharray=".1 3.8"/>)}
        <g transform={`translate(${heartX} ${heartY}) scale(${heartS})`}>
          <path d="M0 9 C-13 0 -14 -9 -8 -13 C-3 -16 0 -12 0 -8 C0 -12 3 -16 8 -13 C14 -9 13 0 0 9 Z" fill="#fff" stroke={primary} strokeWidth="2.8" strokeLinejoin="round"/>
        </g>
      </svg>
    );
  }
  const panelTop=photoH+12,panelBottom=viewHeight-14,panelLeft=165,panelW=210,panelH=panelBottom-panelTop;
  const rows=Math.max(4,Math.ceil(cells.length/7));
  const headH=22,gridH=panelH-headH-8,rowH=gridH/rows;
  const linesTop=photoH+28,lineGap=Math.max(14,(panelBottom-linesTop-14)/4);
  return (
    <svg className={'calendar-svg'+(small?' small':'')} viewBox={vb} preserveAspectRatio="none" role="img" aria-label={`${MONTHS[month]} ${project.year}`}>
      <rect x={bgX} y={bgY} width={bgW} height={bgH} rx="10" fill={design.color}/>
      {photo}
      <rect x="0" y="0" width="400" height={photoH} fill={design.image?'#162d2d':'#dce8df'} opacity={design.image?0.18:1}/>
      <text x="25" y={photoH*.32} fontFamily={fontHeading} fontWeight={tWeight(700)} fontSize={tSize(17)} fill="#fff" stroke="#27362c" strokeOpacity="0.25" strokeWidth="1" paintOrder="stroke" letterSpacing={tTrack(tSize(17))} {...tStyle}>{tCase(project.year)}</text>
      <text x="25" y={photoH*.68} fontFamily={fontHeading} fontWeight={tWeight(700)} fontSize={tSize(29)} fill="#fff" stroke="#27362c" strokeOpacity="0.3" strokeWidth="1" paintOrder="stroke" letterSpacing={tTrack(tSize(29))} {...tStyle}>{tCase(MONTHS[month])}</text>
      <rect x="25" y={photoH*.8} width="64" height="4" rx="2" fill={accent}/>
      <g transform={lowerPaddingTransform(25, 375, photoH+12, viewHeight-14)}>
      <text x="25" y={photoH+22} fontFamily={fontHeading} fontWeight={tWeight(600)} fontSize={tSize(11)} fill="#55665b" letterSpacing={tTrack(tSize(11))} {...tStyle}>{tCase(design.notes||'Notas')}</text>
      {[0,1,2,3].map(i=><line key={i} x1="25" x2="144" y1={linesTop+i*lineGap} y2={linesTop+i*lineGap} stroke="#d8d8d0" strokeWidth="1"/>)}
      <rect x={panelLeft} y={panelTop} width={panelW} height={panelH} rx="6" fill="#fff" opacity="0.85"/>
      {WEEKDAYS.map((d,i)=><text key={d} x={panelLeft+(i+.5)*panelW/7} y={panelTop+15} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(700)} fontSize={cSize(8)} fill="#77857c" letterSpacing={cTrack(cSize(8))} {...cStyle}>{cCase(d)}</text>)}
      {cells.map((d,i)=>{
        if(d===null)return null;
        const col=i%7,row=Math.floor(i/7);
        const x=panelLeft+col*panelW/7,y=panelTop+headH+row*rowH;
        const holiday=holidayFor(d),isHoliday=!!holiday;
        const hLines=holiday?holiday.lines.length:0;
        const hFont=holiday?Math.min(holidayFont(panelW/7,4*contentScale,holiday),(rowH*.3)/(hLines*1.12)):0;
        const hLast=y+rowH-1,hFirst=hLast-(hLines-1)*hFont*1.12;
        return <g key={i}>
          {holiday&&<title>{holiday.name}</title>}
          {holiday&&<rect x={x} y={y} width={panelW/7} height={rowH} fill={HOLIDAY_CELL_FILL} fillOpacity={HOLIDAY_CELL_OPACITY}/>}
          <text x={x+panelW/14} y={y+rowH*.62} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(isHoliday?'700':'500')} fontSize={cSize(9)} fill={col===0||isHoliday?accent:'#445249'} letterSpacing={cTrack(cSize(9))} {...cStyle}>{cCase(d)}</text>
          {holiday&&holiday.lines.map((line,li)=><text key={line} x={x+panelW/14} y={hFirst+li*hFont*1.12} textAnchor="middle" fontFamily={fontBody} fontWeight={cWeight(600)} fontSize={hFont} fill="#7d7a74" letterSpacing={cTrack(hFont)} {...cStyle}>{cCase(line)}</text>)}
        </g>;
      })}
      </g>
    </svg>
  );
}

const SHEET_W=400;
// Hoja A4 vertical: el ancho es fijo y la altura conserva la proporción 210 × 297 mm.
const SHEET_H=Math.round(400*297/210*1000)/1000;
const MM_UNIT=400/210;
// Reparto vertical de la hoja (mm): dos paneles juntos, base de 5 cm y pestaña de 1 cm.
const SHEET_PANEL_MM=118.5;
const SHEET_BASE_MM=50;
const SHEET_TAB_MM=10;
const SHEET_PANEL=SHEET_PANEL_MM*MM_UNIT;
const SHEET_BASE=SHEET_BASE_MM*MM_UNIT;
const SHEET_TAB=SHEET_TAB_MM*MM_UNIT;
const SHEET_PANEL2_TOP=SHEET_PANEL;
const SHEET_BASE_TOP=SHEET_PANEL*2;
const SHEET_TAB_TOP=SHEET_BASE_TOP+SHEET_BASE;
const SHEET_FOLD_FILL='#ffffff';
const SHEET_TAB_FILL='#ffffff';
const SHEET_WEEKDAYS=['D','L','M','M','J','V','S'];
// Calendario de escritorio de una sola hoja: dos paneles de 12 meses espejados,
// una base de 5 cm que apoya en la mesa y una pestaña de 1 cm que cierra el triángulo.
function SingleSheet({project,small=false,face='both',selectedLayerId,onSelectLayer,onMoveLayer}:{project:Project;small?:boolean;face?:'top'|'bottom'|'both';selectedLayerId?:string|null;onSelectLayer?:(id:string)=>void;onMoveLayer?:(id:string,patch:Partial<CoverLayer>)=>void}){
  const holidays=useMemo(()=>parseHolidayList(project.holidaysText),[project.holidaysText]);
  const fontHeading=fontFor(project.titleFont).heading;
  const fontBody=fontFor(project.contentFont).body;
  const titleScale=clampNum(project.titleScale,100,60,160)/100;
  const contentScale=clampNum(project.contentScale,100,60,160)/100;
  const titleWeight=Number(project.titleWeight)||0;
  const contentWeight=Number(project.contentWeight)||0;
  const titleSpacing=clampNum(project.titleSpacing,0,-0.05,0.2);
  const contentSpacing=clampNum(project.contentSpacing,0,-0.05,0.15);
  const titleStrokeWidth=clampNum(project.titleStrokeWidth,0,0,4);
  const titleStrokeColor=project.titleStrokeColor||'#27362c';
  const titleCaseMode:TextCase=project.titleCase||'original';
  const contentCaseMode:TextCase=project.contentCase||'original';
  const tCase=(text:string|number)=>applyTextCase(text,titleCaseMode);
  const cCase=(text:string|number)=>applyTextCase(text,contentCaseMode);
  const tStyle:{fontStyle?:'italic';textDecoration?:'underline';stroke?:string;strokeWidth?:number;strokeLinejoin?:'round';strokeOpacity?:number;paintOrder?:'stroke'}={fontStyle:project.titleItalic?'italic':undefined,textDecoration:project.titleUnderline?'underline':undefined,...(titleStrokeWidth>0?{stroke:titleStrokeColor,strokeWidth:titleStrokeWidth,strokeLinejoin:'round' as const,strokeOpacity:1,paintOrder:'stroke' as const}:{})};
  const cStyle:{fontStyle?:'italic';textDecoration?:'underline'}={fontStyle:project.contentItalic?'italic':undefined,textDecoration:project.contentUnderline?'underline':undefined};
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const sheetBg=project.designs[0]?.color||DEFAULT_MONTH_COLOR;
  const yearAccent=project.designs[0]?.accent||'#5697d2';  // Caja del calendario (mm) centrada en la hoja A4. El padding se aplica dentro de cada cara.
  const pad=clampNum(project.sheetPadding,0,0,40);
  const boxWmm=clampNum(project.sheetWidth,170,100,210);
  const boxHmm=clampNum(project.sheetHeight,283,100,297);
  const boxW=boxWmm*MM_UNIT,boxH=boxHmm*MM_UNIT;
  const boxX=(SHEET_W-boxW)/2,boxY=(SHEET_H-boxH)/2;
  const base=Math.min(SHEET_BASE,boxH*.3),tab=Math.min(SHEET_TAB,boxH*.12);
  const panelH=(boxH-base-tab)/2;
  const k=boxW/SHEET_W;
  const padPx=Math.min(pad*MM_UNIT,Math.min(boxW,panelH)/3);
  const contentX=boxX+padPx,contentW=Math.max(20,boxW-padPx*2);
  const contentY=padPx,contentH=Math.max(20,panelH-padPx*2);
  const cardsLeft=contentX+contentW*.295,cardsRight=contentX+contentW*.98,gapX=6*k,cardW=(cardsRight-cardsLeft-gapX*2)/3;
  const cardTop=contentY+12*k,gapY=8*k,cardH=(contentH-24*k-gapY)/2;
  const headH=17*k,padX=4*k,colW=(cardW-padX*2)/7;
  const weekY=headH+7.4*k,gridTop=headH+9.6*k,rowH=(cardH-gridTop-3*k)/6;
  const yearSize=Math.min(40*k,100*k/Math.max(4,String(project.year).length*.6))*titleScale;
  const illX=contentX+contentW*.02,illY=contentY+64*k,illW=contentW*.24,illH=Math.max(24,contentH-64*k-8*k);
  const renderCard=(month:number,x:number,y:number)=>{
    const cells=monthCells(project.year,month);
    const monthHolidays=holidays[month]||[];
    const accent=project.designs[month]?.accent||'#5697d2';
    const name=tCase(MONTHS[month]);
    const nameSize=Math.min(12.5*k*titleScale,(cardW-12*k)/(Math.max(1,name.length)*.58));
    const r=6*k;
    const headPath=`M ${x} ${y+headH} V ${y+r} Q ${x} ${y} ${x+r} ${y} H ${x+cardW-r} Q ${x+cardW} ${y} ${x+cardW} ${y+r} V ${y+headH} Z`;
    return (
      <g key={month}>
        <rect x={x} y={y} width={cardW} height={cardH} rx={r} fill="#ffffff" stroke={tintHex(accent,.5)} strokeWidth={0.8*k}/>
        <path d={headPath} fill={tintHex(accent,.42)}/>
        <text x={x+cardW/2} y={y+headH*.72} textAnchor="middle" fontFamily={fontHeading} fontWeight={titleWeight||800} fontSize={nameSize} fill={shadeHex(accent,.45)} stroke="#ffffff" strokeWidth={nameSize*.14} strokeLinejoin="round" paintOrder="stroke" letterSpacing={titleSpacing*nameSize} {...tStyle}>{name}</text>
        {SHEET_WEEKDAYS.map((d,i)=><text key={i} x={x+padX+(i+.5)*colW} y={y+weekY} textAnchor="middle" fontFamily={fontBody} fontWeight={contentWeight||800} fontSize={6*k*contentScale} fill={i===0?accent:'#4a4a4a'} letterSpacing={contentSpacing*6*k*contentScale} {...cStyle}>{cCase(d)}</text>)}
        {cells.map((day,i)=>{
          if(day===null)return null;
          const col=i%7,row=Math.floor(i/7);
          const cx=x+padX+(col+.5)*colW,cy=y+gridTop+row*rowH;
          const holiday=monthHolidays.find(h=>h.day===day)||null;
          const sunday=col===0;
          // El número se centra con la altura real de la letra: antes usaba un desplazamiento
          // fijo (rowH*.74) y al cambiar la escala del contenido quedaba arriba o abajo.
          const daySize=8*k*contentScale,dayTrack=contentSpacing*daySize;
          const dayBase=cy+rowH/2+daySize*.35;
          return <g key={i}>
            {holiday&&<title>{holiday.name}</title>}
            <rect x={x+padX+col*colW} y={y+gridTop+row*rowH} width={colW} height={rowH} fill={holiday?HOLIDAY_CELL_FILL:'none'} fillOpacity={holiday?HOLIDAY_CELL_OPACITY:1} stroke={tintHex(accent,.14)} strokeWidth={0.22*k}/>
            <text x={cx+dayTrack/2} y={dayBase} textAnchor="middle" fontFamily={fontBody} fontWeight={contentWeight||(sunday||holiday?700:500)} fontSize={daySize} fill={sunday||holiday?accent:'#2f2f2f'} letterSpacing={dayTrack} {...cStyle}>{cCase(day)}</text>
          </g>;
        })}
      </g>
    );
  };
  const panel=(prefix:string,start:number)=>(
    <g>
      {project.sheetImage&&<image href={project.sheetImage} x={boxX} y="0" width={boxW} height={panelH} preserveAspectRatio="xMidYMid slice" opacity={clampNum(project.sheetImageOpacity,100,10,100)/100}/>}
      {[0,1,2,3,4,5].map(i=>renderCard(start+i,cardsLeft+(i%3)*(cardW+gapX),cardTop+Math.floor(i/3)*(cardH+gapY)))}
    </g>
  );
  const faceView=face==='top'?{x:boxX,y:boxY,w:boxW,h:panelH}:face==='bottom'?{x:boxX,y:boxY+panelH,w:boxW,h:panelH}:{x:0,y:0,w:SHEET_W,h:SHEET_H};
  const faceLayers=face==='both'?project.sheetLayers:project.sheetLayers.filter(l=>l.face===face);
  const stack=(extra:{layers:CoverLayer[];transform?:string;viewX?:number;viewY?:number;viewW?:number;viewH?:number})=>(
    <LayerStack layers={extra.layers} viewW={extra.viewW??SHEET_W} viewH={extra.viewH??SHEET_H} spaceW={SHEET_W} spaceH={SHEET_H} viewX={extra.viewX} viewY={extra.viewY} transform={extra.transform} selectedLayerId={selectedLayerId} onSelectLayer={onSelectLayer} onMoveLayer={onMoveLayer} contentFont={fontBody}/>
  );
  return (
    <svg className={'calendar-svg'+(small?' small':'')} viewBox={`${faceView.x} ${faceView.y} ${faceView.w} ${faceView.h}`} preserveAspectRatio="none" role="img" aria-label={`Calendario ${project.year} en una hoja`} style={onMoveLayer?{touchAction:'none'}:undefined}>
      <rect x={faceView.x} y={faceView.y} width={faceView.w} height={faceView.h} fill={sheetBg}/>
      {face==='both'&&<>
        <g transform={`rotate(180 ${boxX+boxW/2} ${boxY+panelH/2}) translate(0 ${boxY})`}>{panel('top',0)}</g>
        {stack({layers:project.sheetLayers.filter(l=>l.face==='top'),transform:`rotate(180 ${boxX+boxW/2} ${boxY+panelH/2})`})}
        <g transform={`translate(0 ${boxY+panelH})`}>{panel('bottom',6)}</g>
        {stack({layers:project.sheetLayers.filter(l=>l.face==='bottom')})}
        <rect x={boxX} y={boxY+panelH*2} width={boxW} height={base} fill={SHEET_FOLD_FILL}/>
        <rect x={boxX} y={boxY+panelH*2+base} width={boxW} height={tab} fill={SHEET_TAB_FILL}/>
        {[boxY+panelH,boxY+panelH*2,boxY+panelH*2+base].map(y=><line key={y} x1={boxX} x2={boxX+boxW} y1={y} y2={y} stroke="#dcdcdc" strokeWidth=".3" strokeDasharray="2 3"/>)}
        <rect x={boxX} y={boxY} width={boxW} height={boxH} fill="none" stroke="#dcdcdc" strokeWidth=".3" strokeDasharray="2 3"/>
      </>}
      {face==='top'&&<>
        <g transform={`translate(0 ${boxY})`}>{panel('top',0)}</g>
        {stack({layers:faceLayers,viewX:boxX,viewY:boxY,viewW:boxW,viewH:panelH})}
      </>}
      {face==='bottom'&&<>
        <g transform={`translate(0 ${boxY+panelH})`}>{panel('bottom',6)}</g>
        {stack({layers:faceLayers,viewX:boxX,viewY:boxY+panelH,viewW:boxW,viewH:panelH})}
      </>}
    </svg>
  );
}
function AccentPalettePicker({value,current,onSelect}:{value:string;current:string[];onSelect:(id:string)=>void}){
  const options=[...ACCENT_PALETTES.map(p=>({id:p.id,label:p.label,description:p.description,colors:p.colors})),{id:'manual',label:'Manual por mes',description:'Ajusta cada mes por separado',colors:current}];
  return (
    <div className="accent-palettes" role="radiogroup" aria-label="Paletas de color de acento">
      {options.map(p=>(
        <button key={p.id} type="button" role="radio" aria-checked={value===p.id} className={'accent-palette'+(value===p.id?' selected':'')+(p.id==='manual'?' accent-palette-manual':'')+(p.id==='lavender'?' accent-palette-lavender':'')} onClick={()=>onSelect(p.id)}>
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
  const single=project.kind==='single';
  const open=()=>onOpen(meta.id);
  const onKey=(e:KeyboardEvent<HTMLElement>)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
  return (
    <article className="design-card">
      <div className="design-card-preview" role="button" tabIndex={0} aria-label={`Editar ${meta.name}`} onClick={open} onKeyDown={onKey}>
        <div className="design-card-frame" style={{aspectRatio:single?'210 / 297':`${Math.max(1,project.width)} / ${Math.max(1,project.height)}`}}>
          {single?<SingleSheet project={project} small/>:<Calendar project={project} month={0} design={preview} small/>}
        </div>
      </div>
      <div className="design-card-body">
        <div className="design-card-info" role="button" tabIndex={0} onClick={open} onKeyDown={onKey}>
          <strong>{meta.name}</strong>
          <span>{meta.year} · {single?'1 hoja':'Anillado'} · Editado {new Date(meta.updatedAt).toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric'})}</span>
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
  const [view,setView]=useState<'home'|'designs'|'editor'>('home');
  const [activeId,setActiveId]=useState<string|null>(null);
  const [designName,setDesignName]=useState('');
  const [project,setProject]=useState<Project|null>(null);
  const [active,setActive]=useState(0);
  const [zoom,setZoom]=useState(1);
  const [saved,setSaved]=useState(false);
  const [selectedPage,setSelectedPage]=useState<number|null>(null);
  const [selectedLayerId,setSelectedLayerId]=useState<string|null>(null);
  const [sheetFace,setSheetFace]=useState<'top'|'bottom'>('top');
  const [tool,setTool]=useState<'photo'|'color'|'notes'|'accent'|'layers'|null>(null);
  const [headerTool,setHeaderTool]=useState<'font'|'layout'|'orientation'|'size'|'grid'|'page'|'accent'|'holidays'|null>(null);
  const projectRef=useRef<Project|null>(null);
  projectRef.current=project;
  // Keep the editor state tied to the design whose project was loaded. This
  // prevents delayed saves from writing a previous project's settings under
  // the currently selected design ID.
  const projectDesignIdRef=useRef<string|null>(null);
  const activeIdRef=useRef<string|null>(null);
  activeIdRef.current=activeId;
  const [newYear,setNewYear]=useState(()=>new Date().getFullYear());
  const [selectedKind,setSelectedKind]=useState<CalendarKind>('bound');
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
    idbGet(`${id}-sheet-bg`).catch(()=>null).then(blob=>{
      if(!alive||!blob)return;
      const url=URL.createObjectURL(blob);
      if(activeIdRef.current!==id){URL.revokeObjectURL(url);return}
      setProject(p=>activeIdRef.current===id&&p?{...p,sheetImage:url}:p);
    });
    const sheetIds=(projectRef.current?.sheetLayers||[]).filter(l=>l.type==='image'&&!l.src).map(l=>l.id);
    if(sheetIds.length){
      Promise.all(sheetIds.map(layerId=>idbGet(`${id}-sheet-${layerId}`).catch(()=>null))).then(blobs=>{
        if(!alive||activeIdRef.current!==id)return;
        const urls=new Map<string,string>();
        sheetIds.forEach((layerId,i)=>{if(blobs[i])urls.set(layerId,URL.createObjectURL(blobs[i]!))});
        if(!urls.size)return;
        setProject(p=>activeIdRef.current===id&&p?{...p,sheetLayers:p.sheetLayers.map(l=>urls.has(l.id)?{...l,src:urls.get(l.id)!}:l)}:p);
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
      const next=exists?prev.map(m=>m.id===id?{...m,name:clean,year:p.year,kind:p.kind,updatedAt:now}:m):[...prev,{id,name:clean,year:p.year,kind:p.kind,createdAt:now,updatedAt:now}];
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
    // El calendario de una hoja ocupa siempre una única hoja A4 vertical.
    if(project.kind==='single')return {pw:210,ph:297,cols:1,rows:1,capacity:1};
    const pw=project.orientation==='portrait'?210:297,ph=project.orientation==='portrait'?297:210;
    const margin=Math.max(0,Number.isFinite(project.margin)?project.margin:0),gap=Math.max(0,Number.isFinite(project.gap)?project.gap:0);
    const valid=Number.isFinite(project.width)&&Number.isFinite(project.height)&&project.width>0&&project.height>0;
    const cols=valid?Math.max(1,Math.floor((pw-2*margin+gap)/(project.width+gap))):0;
    // Cada mes ocupa un bloque de (área de perforado opcional + mes); la separación va entre bloques.
    const inset=project.perforation?PERFORATION_TOP_MM:0;
    const rows=valid?Math.max(1,Math.floor((ph-2*margin+gap)/(inset+project.height+gap))):0;
    return {pw,ph,cols,rows,capacity:cols*rows};
  },[project]);
  const totalPages=pages.capacity?(project?.kind==='single'?1:Math.ceil(TOTAL_ITEMS/pages.capacity)):0;

  function flushSave(){
    if(view==='editor'&&project&&activeId&&projectDesignIdRef.current===activeId){
      try{persistDesign(activeId,project,designName)}catch{}
    }
  }

  function resetEditorState(){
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

  // Vuelve a la lista de diseños del tipo que se estaba editando.
  function goHome(){
    flushSave();
    setSelectedKind(project?.kind??selectedKind);
    setView('designs');
    resetEditorState();
  }

  // Vuelve al selector de tipo de calendario.
  function goKinds(){
    flushSave();
    setView('home');
    resetEditorState();
  }

  function openKind(kind:CalendarKind){
    setSelectedKind(kind);
    setView('designs');
  }

  function openDesign(id:string){
    const meta=index.find(m=>m.id===id);
    if(!meta)return;
    const p=parseProject(localStorage.getItem(designKey(id)),meta.year);
    projectDesignIdRef.current=id;
    setSelectedKind(meta.kind);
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
    const p=fresh(year,selectedKind);
    const now=Date.now();
    const meta:DesignMeta={id,name,year,kind:selectedKind,createdAt:now,updatedAt:now};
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
      const copy:DesignMeta={id,name:`${meta.name} (copia)`,year:p.year,kind:p.kind,createdAt:now,updatedAt:now};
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

  if(view==='home'){
    const sampleYear=new Date().getFullYear();
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="brand"><div className="brand-icon"><CalendarDays size={21}/></div><div><strong>Mundo Inicial</strong><span>Generador de calendarios</span></div></div>
          <div className="save-state"><span className="save-dot"/>{index.length} {index.length===1?'diseño guardado':'diseños guardados'}</div>
        </header>
        <main>
          <section className="intro home-intro">
            <div><div className="eyebrow">ELIGE UN TIPO</div><h1>¿Qué calendario quieres crear?</h1><p>Elige el tipo de calendario para ver y editar sus diseños. Cada tipo guarda sus diseños por separado.</p></div>
          </section>
          <div className="kind-grid">
            {([
              {value:'bound' as const,label:'Calendario anillado',hint:'12 meses + portada repartidos en hojas A4, con área de perforado.',Icon:Files},
              {value:'single' as const,label:'Calendario 1 hoja',hint:'Los 12 meses en una sola hoja A4, con dos bloques espejados.',Icon:File},
            ]).map(o=>{
              const count=index.filter(m=>m.kind===o.value).length;
              const sample=fresh(sampleYear,o.value);
              return (
                <button key={o.value} type="button" className="kind-card" onClick={()=>openKind(o.value)}>
                  <span className="kind-card-preview">
                    {o.value==='single'?<SingleSheet project={sample} small/>:<Calendar project={sample} month={0} design={sample.designs[0]} small/>}
                  </span>
                  <span className="kind-card-body">
                    <span className="kind-card-icon"><o.Icon size={16}/></span>
                    <strong>{o.label}</strong>
                    <small>{o.hint}</small>
                    <em>{count} {count===1?'diseño':'diseños'}</em>
                  </span>
                </button>
              );
            })}
          </div>
        </main>
        <footer><span>MUNDO INICIAL <i>·</i> Hecho para imprimir con cariño</span><span>Tus diseños se guardan en este dispositivo</span></footer>
      </div>
    );
  }

  if(view==='designs'||!project||!activeId){
    const kindList=index.filter(m=>m.kind===selectedKind);
    const years=[...new Set(kindList.map(m=>m.year))].sort((a,b)=>b-a);
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="brand"><div className="brand-icon"><CalendarDays size={21}/></div><div><strong>Mundo Inicial</strong><span>Generador de calendarios</span></div></div>
          <div className="save-state"><span className="save-dot"/>{kindList.length} {kindList.length===1?'diseño guardado':'diseños guardados'}</div>
        </header>
        <main>
          <section className="intro home-intro">
            <div>
              <button type="button" className="back-link" onClick={goKinds}><ChevronLeft size={16}/> Tipos de calendario</button>
              <div className="eyebrow">{selectedKind==='single'?'CALENDARIO 1 HOJA':'CALENDARIO ANILLADO'}</div>
              <h1>Mis diseños</h1>
              <p>{selectedKind==='single'?'Diseños de una sola hoja A4 con los 12 meses.':'Diseños de 12 meses + portada en hojas A4.'}</p>
            </div>
            <form className="new-design-card" onSubmit={createDesign}>
              <div className="new-design-row">
                <div className="new-design-fields">
                  <label>NOMBRE<input aria-label="Nombre del nuevo diseño" value={newName} onChange={e=>setNewName(e.target.value)} placeholder={`Calendario ${newYear}`}/></label>
                  <label>AÑO<input aria-label="Año del nuevo diseño" type="number" value={newYear} onChange={e=>changeNewYear(Number(e.target.value))}/></label>
                </div>
                <button className="primary" type="submit"><Plus size={16}/> Crear diseño</button>
              </div>
            </form>
          </section>
          {kindList.length===0
            ?<section className="empty-designs"><div className="empty-icon"><CalendarDays size={26}/></div><h2>Aún no tienes diseños</h2><p>Crea tu primer {selectedKind==='single'?'calendario de 1 hoja':'calendario anillado'} con el formulario de arriba para empezar a editarlo.</p></section>
            :years.map(year=>{
              const list=kindList.filter(m=>m.year===year).sort((a,b)=>b.updatedAt-a.updatedAt);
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
  const activeLayers=project?(project.kind==='single'?project.sheetLayers:project.cover.layers):[];
  const faceLayers=project?.kind==='single'?activeLayers.filter(l=>l.face===sheetFace):activeLayers;
  const selectedLayer=activeLayers.find(l=>l.id===selectedLayerId)||null;
  const sheetFaceAspect=(()=>{
    if(!project)return 210/297;
    const w=clampNum(project.sheetWidth,170,100,210),h=clampNum(project.sheetHeight,283,100,297);
    const panel=Math.max(20,(h-Math.min(50,h*.3)-Math.min(10,h*.12))/2);
    return w/panel;
  })();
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
      setProject(p=>p?{...p,year:y,sheetLayers:p.sheetLayers.map(l=>l.role==='year'?{...l,text:String(y)}:l)}:p);
      return;
    }
    setProject(p=>p?{...p,[key]:value}:p);
  }

  function resetSheet(){
    if(activeId){try{void idbDelete(`${activeId}-sheet-bg`)}catch{}}
    if(project?.sheetImage?.startsWith('blob:'))URL.revokeObjectURL(project.sheetImage);
    setProject(p=>p?{...p,sheetImage:null,sheetImageOpacity:100,accentPalette:'manual',designs:p.designs.map(d=>({...d,color:DEFAULT_MONTH_COLOR,accent:'#5697d2'}))}:p);
  }

  function resetTypography(){
    setProject(p=>p?{...p,font:'default',titleFont:'default',contentFont:'default',titleScale:100,contentScale:100,titleWeight:0,contentWeight:0,titleSpacing:0,contentSpacing:0,titleCase:'original',contentCase:'original',titleItalic:false,contentItalic:false,titleUnderline:false,contentUnderline:false,titleStrokeColor:'#27362c',titleStrokeWidth:0}:p);
  }

  function updateMonth(patch:Partial<MonthDesign>){
    if(active<0)return;
    setProject(p=>p?{...p,accentPalette:patch.accent!==undefined?'manual':p.accentPalette,designs:p.designs.map((x,i)=>i===active?{...x,...patch}:x)}:p);
  }

  // Aplica el mismo color de fondo a los 12 meses de una vez.
  function applyColorToAll(color:string){
    setProject(p=>p?{...p,designs:p.designs.map(x=>({...x,color}))}:p);
  }

  function applyAccentPalette(id:string){
    if(id==='manual'){update('accentPalette','manual');return}
    const palette=ACCENT_PALETTES.find(p=>p.id===id);
    if(!palette)return;
    setProject(p=>p?{...p,accentPalette:palette.id,designs:p.designs.map((d,i)=>({...d,accent:palette.colors[i]}))}:p);
  }

  // El diseño Festivo luce su paleta lavanda cuando el proyecto aún conserva el acento de fábrica.
  function chooseLayout(value:Project['layout']){
    const lavender=ACCENT_PALETTES.find(p=>p.id==='lavender');
    setProject(p=>{
      if(!p)return p;
      if(value==='festive'&&lavender&&p.accentPalette==='manual'&&p.designs.every(d=>(d.accent||'#5697d2')==='#5697d2')){
        return {...p,layout:value,accentPalette:'lavender',designs:p.designs.map((d,i)=>({...d,accent:lavender.colors[i]}))};
      }
      return {...p,layout:value};
    });
  }

  function updateCover(patch:Partial<CoverDesign>){
    setProject(p=>p?{...p,cover:{...p.cover,...patch}}:p);
  }

  function updateLayer(id:string,patch:Partial<CoverLayer>){
    setProject(p=>{
      if(!p)return p;
      if(p.kind==='single')return {...p,sheetLayers:p.sheetLayers.map(l=>l.id===id?{...l,...patch}:l)};
      return {...p,cover:{...p.cover,layers:p.cover.layers.map(l=>l.id===id?{...l,...patch}:l)}};
    });
  }

  function addTextLayer(){
    const face:CoverLayer['face']=project?.kind==='single'?sheetFace:'top';
    const layer={...freshLayer('text'),face,y:project?.kind==='single'?(face==='top'?21:58):50};
    setProject(p=>{
      if(!p)return p;
      if(p.kind==='single')return {...p,sheetLayers:[...p.sheetLayers,layer]};
      return {...p,cover:{...p.cover,layers:[...p.cover.layers,layer]}};
    });
    setSelectedLayerId(layer.id);
  }

  async function addImageLayer(file?:File){
    if(!file||!activeId)return;
    if(!file.type.startsWith('image/')){alert('Selecciona un archivo de imagen.');return}
    const face:CoverLayer['face']=project?.kind==='single'?sheetFace:'top';
    const layer={...freshLayer('image'),face,y:project?.kind==='single'?(face==='top'?21:58):50};
    let src:string;
    try{await idbPut(`${activeId}-${project?.kind==='single'?'sheet':'cover'}-${layer.id}`,file);src=URL.createObjectURL(file)}
    catch{src=await blobToDataUrl(file)}
    layer.src=src;layer.aspect=await loadImageAspect(src);
    setProject(p=>{
      if(!p)return p;
      if(p.kind==='single')return {...p,sheetLayers:[...p.sheetLayers,layer]};
      return {...p,cover:{...p.cover,layers:[...p.cover.layers,layer]}};
    });
    setSelectedLayerId(layer.id);
  }

  async function replaceCoverImage(layerId:string,file?:File){
    if(!file||!activeId)return;
    if(!file.type.startsWith('image/')){alert('Selecciona un archivo de imagen.');return}
    if(!project)return;
    const single=project.kind==='single';
    const previous=(single?project.sheetLayers:project.cover.layers).find(l=>l.id===layerId);
    let src:string;
    try{await idbPut(`${activeId}-${single?'sheet':'cover'}-${layerId}`,file);src=URL.createObjectURL(file)}
    catch{src=await blobToDataUrl(file)}
    const aspect=await loadImageAspect(src);
    updateLayer(layerId,{src,aspect});
    if(previous?.src?.startsWith('blob:'))URL.revokeObjectURL(previous.src);
  }

  async function deleteLayer(id:string){
    if(!project)return;
    const single=project.kind==='single';
    const layers=single?project.sheetLayers:project.cover.layers;
    const layer=layers.find(l=>l.id===id);
    if(!layer)return;
    if(layer.type==='image'&&activeId){try{await idbDelete(`${activeId}-${single?'sheet':'cover'}-${id}`)}catch{}}
    if(layer.src?.startsWith('blob:'))URL.revokeObjectURL(layer.src);
    const remaining=layers.filter(l=>l.id!==id);
    setProject(p=>{
      if(!p)return p;
      if(p.kind==='single')return {...p,sheetLayers:remaining,sheetYearLayer:layer.role==='year'?false:p.sheetYearLayer};
      return {...p,cover:{...p.cover,layers:remaining}};
    });
    if(selectedLayerId===id)setSelectedLayerId(remaining.length?remaining[remaining.length-1].id:null);
  }

  function moveLayer(id:string,dir:1|-1){
    setProject(p=>{
      if(!p)return p;
      const source=p.kind==='single'?p.sheetLayers:p.cover.layers;
      const layers=[...source],idx=layers.findIndex(l=>l.id===id),target=idx+dir;
      if(idx<0||target<0||target>=layers.length)return p;
      [layers[idx],layers[target]]=[layers[target],layers[idx]];
      if(p.kind==='single')return {...p,sheetLayers:layers};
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

  async function uploadSheetBackground(file?:File){
    if(!file||!activeId)return;
    if(!file.type.startsWith('image/')){alert('Selecciona un archivo de imagen.');return}
    const previous=project?.sheetImage;
    let src:string;
    try{await idbPut(`${activeId}-sheet-bg`,file);src=URL.createObjectURL(file)}
    catch{src=await blobToDataUrl(file)}
    setProject(p=>p?{...p,sheetImage:src}:p);
    if(previous?.startsWith('blob:'))URL.revokeObjectURL(previous);
  }

  async function removeSheetBackground(){
    if(!activeId||!project)return;
    try{await idbDelete(`${activeId}-sheet-bg`)}catch{}
    if(project.sheetImage?.startsWith('blob:'))URL.revokeObjectURL(project.sheetImage);
    setProject(p=>p?{...p,sheetImage:null}:p);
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

  async function exportPng(){
    if(!project)return;
    if(!pages.capacity){alert('El calendario no cabe en la hoja A4 con estas dimensiones. Ajusta tamaño o márgenes.');return}
    if(project.kind==='single'){
      try{
        const svg=document.querySelector<SVGSVGElement>('.print-page-svg');
        if(!svg)throw new Error('No se encontró la hoja de la vista previa.');
        const png=await renderPagePng(svg,210,297,300);
        const buffer=png.buffer.slice(png.byteOffset,png.byteOffset+png.byteLength) as ArrayBuffer;
        const url=URL.createObjectURL(new Blob([buffer],{type:'image/png'})),link=document.createElement('a');
        link.href=url;link.download=`calendario_${project.year}_1hoja.png`;link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      }catch(e){alert(`No se pudo generar la imagen: ${e instanceof Error?e.message:'error desconocido'}`)}
      return;
    }
    try{
      const items=Array.from(document.querySelectorAll<SVGSVGElement>('.print-page-svg svg.calendar-svg'));
      if(items.length!==TOTAL_ITEMS)throw new Error('No se encontraron todos los meses de la vista previa.');
      // Si el área de perforado está activa, cada PNG incluye la franja de 1 cm encima del mes.
      const inset=project.perforation?PERFORATION_TOP_MM:0,totalHeight=project.height+inset;
      for(let i=0;i<items.length;i++){
        const inner=items[i].cloneNode(true) as SVGSVGElement;
        inner.removeAttribute('x');inner.removeAttribute('y');inner.removeAttribute('style');
        const wrapper=document.createElementNS('http://www.w3.org/2000/svg','svg');
        wrapper.setAttribute('viewBox',`0 0 ${project.width} ${totalHeight}`);
        wrapper.setAttribute('preserveAspectRatio','none');
        const background=document.createElementNS('http://www.w3.org/2000/svg','rect');
        background.setAttribute('width',String(project.width));background.setAttribute('height',String(totalHeight));background.setAttribute('fill','#fff');
        const frame=document.createElementNS('http://www.w3.org/2000/svg','svg');
        frame.setAttribute('x','0');frame.setAttribute('y',String(inset));frame.setAttribute('width',String(project.width));frame.setAttribute('height',String(project.height));
        frame.setAttribute('viewBox',`0 0 400 ${400*Math.max(1,project.height)/Math.max(1,project.width)}`);
        frame.setAttribute('preserveAspectRatio','none');
        frame.append(inner);wrapper.append(background,frame);
        const png=await renderPagePng(wrapper,project.width,totalHeight,300);
        const buffer=png.buffer.slice(png.byteOffset,png.byteOffset+png.byteLength) as ArrayBuffer;
        const name=i===0?'portada':`${String(i).padStart(2,'0')}_${MONTHS[i-1].toLowerCase()}`;
        const url=URL.createObjectURL(new Blob([buffer],{type:'image/png'})),link=document.createElement('a');
        link.href=url;link.download=`calendario_${project.year}_${name}.png`;link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
        await new Promise(resolve=>setTimeout(resolve,250));
      }
    }catch(e){alert(`No se pudieron generar las imágenes: ${e instanceof Error?e.message:'error desconocido'}`)}
  }

  const printPageSvg=(pageIndex:number,className='print-page-svg')=>{
    if(project.kind==='single')return (
      <svg className={className} style={className==='print-page-full'?{width:`${Math.min(window.innerWidth*.82,window.innerHeight*.76*210/297)}px`}:undefined} viewBox="0 0 210 297" overflow="hidden" role="img" aria-label="Vista completa de la hoja única">
        <rect width="210" height="297" fill="#fff"/>
        <svg x="0" y="0" width="210" height="297" viewBox={`0 0 ${SHEET_W} ${SHEET_H}`} preserveAspectRatio="none"><SingleSheet project={project} face="both"/></svg>
      </svg>
    );
    const count=Math.min(pages.capacity,TOTAL_ITEMS-pageIndex*pages.capacity);
    const actualCols=pages.cols?Math.max(1,Math.min(pages.cols,count)):1,actualRows=pages.cols?Math.ceil(count/Math.max(1,pages.cols)):1;
    const inset=project.perforation?PERFORATION_TOP_MM:0;
    const itemH=inset+project.height,itemStepY=itemH+project.gap;
    const usedW=actualCols*project.width+Math.max(0,actualCols-1)*project.gap;
    const usedH=actualRows*itemH+Math.max(0,actualRows-1)*project.gap;
    const baseX=project.margin+(project.centerOnSheet?Math.max(0,(pages.pw-2*project.margin-usedW)/2):0);
    // Cada mes es un bloque de (1 cm de perforado + mes). El conjunto respeta el margen de la hoja
    // y los bloques quedan separados entre sí por la separación configurada.
    const baseBlockY=project.margin+(project.centerOnSheet?Math.max(0,(pages.ph-2*project.margin-usedH)/2):0);
    const clipId=`page-clip-${className}-${pageIndex}`;
    return (
      <svg className={className} style={className==='print-page-full'?{width:`${Math.min(window.innerWidth*.82,window.innerHeight*.76*pages.pw/pages.ph)}px`}:undefined} viewBox={`0 0 ${pages.pw} ${pages.ph}`} overflow="hidden" role="img" aria-label={`Vista completa de hoja ${pageIndex+1}`}>
        <defs><clipPath id={clipId}><rect width={pages.pw} height={pages.ph}/></clipPath></defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width={pages.pw} height={pages.ph} fill="#fff"/>
          {Array.from({length:count},(_,localIndex)=>{const index=pageIndex*pages.capacity+localIndex,row=Math.floor(localIndex/pages.cols),col=localIndex%pages.cols,x=baseX+col*(project.width+project.gap),blockY=baseBlockY+row*itemStepY,y=blockY+inset;return <g key={index}><svg x={x} y={y} width={project.width} height={project.height} viewBox={`0 0 400 ${400*Math.max(1,project.height)/Math.max(1,project.width)}`} preserveAspectRatio="none">{index===0?<Cover project={project} cover={project.cover}/>:<Calendar project={project} month={index-1} design={project.designs[index-1]}/>}</svg>{project.cut&&<rect x={x} y={blockY} width={project.width} height={itemH} fill="none" stroke="#cfd6cf" strokeOpacity=".55" strokeWidth=".18" strokeDasharray="1 1"/>}</g>})}
        </g>
      </svg>
    );
  };
  const go=(step:number)=>{const next=((active+1+step+TOTAL_ITEMS)%TOTAL_ITEMS)-1;selectActive(next)};
  const factoryAccent=project.accentPalette==='manual'&&project.designs.every(d=>(d.accent||'#5697d2')==='#5697d2');
  const lavenderPreview=ACCENT_PALETTES.find(p=>p.id==='lavender')?.colors;
  // Color de fondo compartido: solo si los 12 meses usan el mismo, si no hay estado mixto.
  const sharedColor=project.designs.every(x=>x.color===project.designs[0].color)?project.designs[0].color:null;

  return (
    <div className="app-shell editor-shell">
      {headerTool&&<div className="header-pop-backdrop" onClick={()=>setHeaderTool(null)}/>}
      <header className="topbar editor-topbar">
        <div className="brand"><div className="brand-icon"><CalendarDays size={21}/></div><div><strong>Mundo Inicial</strong><span>Generador de calendarios</span></div></div>
        <div className="topbar-pills">
          {project.kind==='single'
            ?<><span className="pill"><File size={14}/> 1 hoja A4</span><span className="pill"><CalendarDays size={14}/> 12 meses</span></>
            :<><span className="pill"><CalendarDays size={14}/> 12 meses + portada</span>
              <span className="pill"><LayoutGrid size={14}/> {pages.capacity || '—'} por hoja</span>
              <span className="pill"><Files size={14}/> {pages.capacity?Math.ceil(TOTAL_ITEMS/pages.capacity):'—'} hojas A4</span></>}
          <span className={'pill status'+(saved?' ok':'')}>{saved?<Check size={14}/>:<RefreshCw size={14} className="spin"/>} {saved?'Guardado':'Guardando...'}</span>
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
              <div className="typo-groups">
                {([
                  {key:'title',label:'Título',hint:'Año, mes y encabezados',font:project.titleFont,scale:project.titleScale,weight:project.titleWeight,spacing:project.titleSpacing,textCase:project.titleCase||'original',italic:!!project.titleItalic,underline:!!project.titleUnderline},
                  {key:'content',label:'Contenido',hint:'Días, semanas y notas',font:project.contentFont,scale:project.contentScale,weight:project.contentWeight,spacing:project.contentSpacing,textCase:project.contentCase||'original',italic:!!project.contentItalic,underline:!!project.contentUnderline},
                ] as const).map(g=>{
                  const fontMeta=fontFor(g.font);
                  const previewFamily=g.key==='title'?fontMeta.heading:fontMeta.body;
                  const previewText=g.textCase==='uppercase'?'AA':g.textCase==='lowercase'?'aa':'Aa';
                  const setFont=(id:string)=>update(g.key==='title'?'titleFont':'contentFont',id);
                  const setScale=(v:number)=>update(g.key==='title'?'titleScale':'contentScale',v);
                  const setWeight=(v:number)=>update(g.key==='title'?'titleWeight':'contentWeight',v);
                  const setSpacing=(v:number)=>update(g.key==='title'?'titleSpacing':'contentSpacing',v);
                  const setCase=(v:TextCase)=>update(g.key==='title'?'titleCase':'contentCase',v);
                  const setItalic=(v:boolean)=>update(g.key==='title'?'titleItalic':'contentItalic',v);
                  const setUnderline=(v:boolean)=>update(g.key==='title'?'titleUnderline':'contentUnderline',v);
                  return (
                    <section key={g.key} className="typo-group" aria-label={`Tipografía de ${g.label.toLowerCase()}`}>
                      <div className="typo-group-head">
                        <div>
                          <span className="typo-group-title">{g.label}</span>
                          <span className="typo-group-hint">{g.hint}</span>
                        </div>
                        <span className="typo-group-preview" style={{fontFamily:previewFamily,fontWeight:g.weight||(g.key==='title'?700:500),fontStyle:g.italic?'italic':undefined,textDecoration:g.underline?'underline':undefined}}>{previewText}</span>
                      </div>
                      <label className="typo-select-field">
                        <span className="typo-mini-label">FUENTE</span>
                        <span className="cover-select-wrap">
                          <select className="cover-font-select typo-font-select" aria-label={`Fuente de ${g.label.toLowerCase()}`} value={g.font} style={{fontFamily:fontMeta.body,fontStyle:g.italic?'italic':undefined}} onChange={e=>setFont(e.target.value)}>
                            {FONT_OPTIONS.map(f=><option key={f.id} value={f.id} style={{fontFamily:f.body}}>{f.label}</option>)}
                          </select>
                          <ChevronDown size={16}/>
                        </span>
                      </label>
                      <div className="typo-controls">
                        <label className="typo-range">
                          <span>Tamaño <strong>{g.scale}%</strong></span>
                          <input type="range" min="60" max="160" step="1" value={g.scale} aria-label={`Tamaño de ${g.label.toLowerCase()}`} onChange={e=>setScale(Number(e.target.value))}/>
                        </label>
                        <label className="typo-range">
                          <span>Espaciado <strong>{g.spacing===0?'0':`${g.spacing>0?'+':''}${g.spacing.toFixed(2)}`} em</strong></span>
                          <input type="range" min="-0.05" max="0.2" step="0.01" value={g.spacing} aria-label={`Espaciado entre letras de ${g.label.toLowerCase()}`} onChange={e=>setSpacing(Number(e.target.value))}/>
                        </label>
                      </div>
                      <div className="typo-weight-field">
                        <span className="typo-mini-label">GROSOR</span>
                        <div className="typo-weight-row" role="radiogroup" aria-label={`Grosor de ${g.label.toLowerCase()}`}>
                          {([['0','Original'],['400','Normal'],['500','Medio'],['600','Semi'],['700','Negrita'],['800','Extra']] as const).map(([value,label])=>{
                            const weightValue=Number(value);
                            return <button key={value} type="button" role="radio" aria-checked={g.weight===weightValue} className={g.weight===weightValue?'on':''} onClick={()=>setWeight(weightValue)}>{label}</button>;
                          })}
                        </div>
                      </div>
                      <div className="typo-style-field">
                        <span className="typo-mini-label">MAYÚSCULAS / MINÚSCULAS</span>
                        <div className="typo-case-row" role="radiogroup" aria-label={`Mayúsculas y minúsculas de ${g.label.toLowerCase()}`}>
                          {TEXT_CASE_OPTIONS.map(([value,label])=>{
                            return <button key={value} type="button" role="radio" aria-checked={g.textCase===value} className={g.textCase===value?'on':''} onClick={()=>setCase(value)}>{label}</button>;
                          })}
                        </div>
                        <div className="typo-toggle-row">
                          <button type="button" aria-pressed={g.italic} className={g.italic?'on':''} onClick={()=>setItalic(!g.italic)}><em>I</em> Cursiva</button>
                          <button type="button" aria-pressed={g.underline} className={g.underline?'on':''} onClick={()=>setUnderline(!g.underline)}><u>U</u> Subrayado</button>
                        </div>
                      </div>
                      {g.key==='title'&&<div className="typo-stroke-field">
                        <span className="typo-mini-label">BORDE DEL TEXTO</span>
                        <div className="typo-stroke-row">
                          <label className="typo-stroke-color">COLOR
                            <div className="accent-input"><input type="color" aria-label="Color del borde del texto del título" value={project.titleStrokeColor||'#27362c'} onChange={e=>update('titleStrokeColor',e.target.value)}/><span>{(project.titleStrokeColor||'#27362c').toUpperCase()}</span></div>
                          </label>
                          <label className="typo-range">
                            <span>Grosor <strong>{clampNum(project.titleStrokeWidth,0,0,4).toFixed(1)}</strong></span>
                            <input type="range" min="0" max="4" step="0.1" value={clampNum(project.titleStrokeWidth,0,0,4)} aria-label="Grosor del borde del texto del título" onChange={e=>update('titleStrokeWidth',Number(e.target.value))}/>
                          </label>
                        </div>
                      </div>}
                    </section>
                  );
                })}
              </div>
              <div className="typo-footer">
                <button type="button" className="typo-reset" onClick={resetTypography}><RotateCcw size={14}/> Restablecer tipografía</button>
              </div>
              <p className="tool-hint">Se aplica a los 12 meses y a la exportación en PDF. «Original» conserva el grosor y las mayúsculas propias de cada diseño.</p>
            </div>}
          </div>
          {project.kind!=='single'&&<>
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='layout'?' active':'')} aria-label="Diseño del calendario" aria-expanded={headerTool==='layout'} title="Diseño del calendario" onClick={()=>setHeaderTool(t=>t==='layout'?null:'layout')}><LayoutTemplate size={17}/></button>
            {headerTool==='layout'&&<div className="editor-popover editor-popover-layout" role="dialog" aria-label="Diseño del calendario">
              <div className="panel-head">
                <div className="settings-title"><div className="settings-icon"><LayoutTemplate size={18}/></div><div><div className="eyebrow">CONFIGURACIÓN GENERAL</div><h3>Diseño</h3></div></div>
                <button type="button" className="panel-close" aria-label="Cerrar diseño del calendario" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                <div className="section-label"><LayoutTemplate size={13}/> DISEÑO DEL CALENDARIO</div>
                <div className="layout-thumbs" role="radiogroup" aria-label="Diseño global del calendario">
                  {([['notes-grid','Nota lateral'],['photo-header','Fotografía superior'],['photo-classic','Clásico'],['school-banner','Banner escolar'],['festive','Festivo'],['illustrated','Ilustrado']] as const).map(([value,label])=>{
                    const previewDesign=value==='festive'&&factoryAccent&&lavenderPreview?{...d,accent:lavenderPreview[previewMonth]}:d;
                    return (
                      <button key={value} type="button" role="radio" aria-checked={project.layout===value} aria-label={`Diseño ${label}`} className={'layout-thumb'+(project.layout===value?' selected':'')} onClick={()=>chooseLayout(value)}>
                        <span className="layout-thumb-frame" style={{aspectRatio:`${Math.max(1,project.width)} / ${Math.max(1,project.height)}`}}><Calendar project={{...project,layout:value}} month={previewMonth} design={previewDesign} small/></span>
                        <span className="layout-thumb-label">{label}</span>
                      </button>
                    );
                  })}
                </div>
                <label className="photo-height">
                  <span>Altura de fotografía <strong>{Math.round(project.photoHeight/3)}%</strong></span>
                  <input type="range" min="60" max="180" value={project.photoHeight} onChange={e=>update('photoHeight',Number(e.target.value))}/>
                </label>
                <label className="photo-height">
                  <span>Padding del contenedor <strong>{Math.round(project.containerPadding*10)/10} mm</strong></span>
                  <input type="range" min="0" max="20" step="0.5" value={project.containerPadding} onChange={e=>update('containerPadding',Number(e.target.value))}/>
                </label>
                <label className="photo-height">
                  <span>Padding del área del calendario <strong>{Math.round(project.calendarPadding*10)/10} mm</strong></span>
                  <input type="range" min="0" max="20" step="0.5" value={project.calendarPadding} onChange={e=>update('calendarPadding',Number(e.target.value))}/>
                </label>
                <p className="tool-hint">El diseño y la altura de fotografía se aplican a los 12 meses. El padding del contenedor separa la fotografía y el calendario de los bordes de la hoja; el padding del área del calendario solo ajusta la zona debajo de la fotografía. La portada no se modifica.</p>
              </div>
              <div className="setting-block">
                <div className="section-label"><Palette size={13}/> COLOR DE FONDO GLOBAL</div>
                <div className="color-row panel-color-row">
                  <label>Mismo color para los 12 meses</label>
                  <div className="color-picks">
                    {BACKGROUND_COLOR_OPTIONS.map(c=><button key={c} type="button" aria-label={`Fondo ${c} para todos los meses`} className={sharedColor===c?'selected':''} style={{background:c}} onClick={()=>applyColorToAll(c)}/>)}
                  </div>
                </div>
                <label className="field-label">COLOR PERSONALIZADO
                  <div className="accent-input"><input aria-label="Color de fondo para todos los meses" type="color" value={sharedColor||DEFAULT_MONTH_COLOR} onChange={e=>applyColorToAll(e.target.value)}/><span>{sharedColor?sharedColor.toUpperCase():'VARIOS'}</span></div>
                </label>
                <p className="tool-hint">Se aplica al fondo de los 12 meses a la vez. El color de cada mes sigue editándose en su propia configuración de color.</p>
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
          </>}
          <div className="header-tool-wrap">
            <button type="button" className={'header-tool-btn'+(headerTool==='size'?' active':'')} aria-label="Tamaño del calendario" aria-expanded={headerTool==='size'} title="Tamaño del calendario" onClick={()=>setHeaderTool(t=>t==='size'?null:'size')}><Ruler size={17}/></button>
            {headerTool==='size'&&<div className="editor-popover" role="dialog" aria-label="Tamaño del calendario">
              <div className="panel-head">
                <div className="settings-title"><div className="settings-icon"><Ruler size={18}/></div><div><div className="eyebrow">CONFIGURACIÓN GENERAL</div><h3>Tamaño</h3></div></div>
                <button type="button" className="panel-close" aria-label="Cerrar tamaño" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                {project.kind==='single'
                  ?<>
                    <div className="section-label"><Ruler size={13}/> TAMAÑO DEL CALENDARIO <small>milímetros</small></div>
                    <div className="dimension-fields">
                      <label>Ancho<input type="number" min="100" max="210" value={project.sheetWidth} onChange={e=>update('sheetWidth',clampNum(e.target.value,170,100,210))}/></label>
                      <span>×</span>
                      <label>Alto<input type="number" min="100" max="297" value={project.sheetHeight} onChange={e=>update('sheetHeight',clampNum(e.target.value,283,100,297))}/></label>
                    </div>
                    <button type="button" className="subtle" onClick={()=>{update('sheetWidth',170);update('sheetHeight',283)}}><RotateCcw size={14}/> Restablecer 170 × 283 mm</button>
                    <label className="field-label">PADDING DE LA CARA (4 LADOS)
                      <div className="range-row">
                        <input aria-label="Padding uniforme" type="range" min={0} max={30} step={1} value={clampNum(project.sheetPadding,0,0,40)} onChange={e=>update('sheetPadding',Number(e.target.value))}/>
                        <span>{clampNum(project.sheetPadding,0,0,40)} mm</span>
                      </div>
                    </label>
                    <p className="tool-hint">El padding se aplica dentro de cada cara: separa el año, el texto y las tarjetas de los bordes del contenedor, sin cambiar el tamaño de la hoja ni de la base.</p>
                    <p className="tool-hint">El calendario se centra en la hoja A4 con marcas de corte tenues. La base de 5 cm y la pestaña de 1 cm se mantienen dentro de este tamaño.</p>
                  </>
                  :<>
                    <div className="section-label"><Ruler size={13}/> TAMAÑO DEL CALENDARIO <small>milímetros</small></div>
                    <div className="dimension-fields">
                      <label>Ancho<input type="number" min="20" value={project.width} onChange={e=>update('width',Number(e.target.value))}/></label>
                      <span>×</span>
                      <label>Alto<input type="number" min="20" value={project.height} onChange={e=>update('height',Number(e.target.value))}/></label>
                    </div>
                    <p className="tool-hint">Tamaño de cada mes en milímetros dentro de la hoja A4.</p>
                  </>}
              </div>
            </div>}
          </div>
          {project.kind!=='single'&&<>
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
                <p className="tool-hint">Calculado automáticamente según el tamaño de cada mes, el margen, la separación y, si está activo, 1 cm reservado encima de cada mes para el perforado.</p>
              </div>
            </div>}
          </div>
          </>}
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
            <button type="button" className={'header-tool-btn'+(headerTool==='holidays'?' active':'')} aria-label="Feriados del calendario" aria-expanded={headerTool==='holidays'} title="Feriados del calendario" onClick={()=>setHeaderTool(t=>t==='holidays'?null:'holidays')}><Star size={17}/></button>
            {headerTool==='holidays'&&<div className="editor-popover editor-popover-holidays" role="dialog" aria-label="Feriados del calendario">
              <div className="panel-head">
                <div className="settings-title"><div className="settings-icon"><Star size={18}/></div><div><div className="eyebrow">CONFIGURACIÓN GENERAL</div><h3>Feriados</h3></div></div>
                <button type="button" className="panel-close" aria-label="Cerrar feriados" onClick={()=>setHeaderTool(null)}><X size={16}/></button>
              </div>
              <div className="setting-block">
                <div className="section-label"><Star size={13}/> LISTA DE FERIADOS <small>{parseHolidayList(project.holidaysText)&&Object.values(parseHolidayList(project.holidaysText)).reduce((n,list)=>n+list.length,0)} en total</small></div>
                <label className="field-label">UN FERIADO POR LÍNEA
                  <textarea className="holidays-input" rows={12} spellCheck={false} aria-label="Lista de feriados" value={project.holidaysText} onChange={e=>update('holidaysText',e.target.value)}/>
                </label>
                <p className="tool-hint">Formato: <b>día Mes | Nombre</b>. Ejemplo: <b>28 Julio | Fiestas Patrias</b>. Se aplica a los 12 meses de todos los diseños.</p>
                <button type="button" className="ghost-wide" onClick={()=>update('holidaysText',DEFAULT_HOLIDAYS_TEXT)}><RotateCcw size={15}/> Restaurar lista por defecto</button>
              </div>
            </div>}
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
                <label className="check-row"><input type="checkbox" checked={project.perforation} onChange={e=>update('perforation',e.target.checked)}/> Incluir área de perforado (1 cm)</label>
                <label className="check-row"><input type="checkbox" checked={project.centerOnSheet} onChange={e=>update('centerOnSheet',e.target.checked)}/> Centrar elementos en la hoja</label>
                <p className="tool-hint">Al incluir el área de perforado, cada mes reserva 1 cm encima dentro de su bloque. Las líneas de corte enmarcan cada bloque y el conjunto respeta el margen de la hoja y la separación entre bloques.</p>
              </div>
              <div className="paper-preview">
                <div className="paper-sheet"><div className="paper-grid" style={{gridTemplateColumns:`repeat(${Math.max(1,Math.min(4,pages.cols))},1fr)`,alignContent:project.centerOnSheet?'center':'start'}}>{Array.from({length:Math.min(12,pages.capacity)},(_,i)=><span key={i}/>)}</div></div>
                <p>Previsualización de hoja A4<br/><b>{pages.pw} × {pages.ph} mm</b></p>
              </div>
              <button className="export-wide" onClick={exportPdf}><Download size={16}/> Descargar calendario PDF</button>
            </div>}
          </div>
        </div>
        <button className="secondary" onClick={exportPng}><ImageIcon size={17}/> Descargar PNG</button>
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
            {project.kind==='single'?<>
              <div className="rail-group">
                <button type="button" className={'rail-btn'+(tool==='accent'?' active':'')} aria-label="Paleta de acento de la hoja" aria-pressed={tool==='accent'} title="Paleta de acento de la hoja" onClick={()=>setTool(t=>t==='accent'?null:'accent')}><Droplet size={18}/></button>
                <button type="button" className={'rail-btn'+(tool==='layers'?' active':'')} aria-label="Capas de la hoja" aria-pressed={tool==='layers'} title="Capas de la hoja" onClick={()=>setTool(t=>t==='layers'?null:'layers')}><Layers size={18}/></button>
              </div>
              <span className="rail-divider"/>
              <button type="button" className="rail-btn danger" aria-label="Restablecer la hoja" title="Restablecer la hoja" onClick={resetSheet}><RotateCcw size={18}/></button>
            </>:isCover?<>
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
                  <div className="eyebrow">{isCover?`PORTADA · ${project.year}`:project.kind==='single'?`HOJA ÚNICA · ${project.year}`:`MES ${String(active+1).padStart(2,'0')} · ${project.year}`}</div>
                  <h3>{isCover?(tool==='layers'?'Capas de la portada':'Fondo de la portada'):tool==='photo'?'Fotografía':tool==='color'?'Color de fondo':tool==='notes'?'Notas del mes':'Color de acento'}</h3>
                </div>
              </div>
              <button type="button" className="panel-close" aria-label="Cerrar opciones" onClick={()=>setTool(null)}><X size={16}/></button>
            </div>

            {tool==='layers'&&(isCover||project.kind==='single')&&<div className="setting-block cover-layers-panel">
              <div className="section-label"><Layers size={13}/> {project.kind==='single'?`CAPAS DE LA CARA ${sheetFace==='top'?'SUPERIOR':'INFERIOR'}`:'CAPAS DE LA PORTADA'}</div>
              <div className="cover-add-row">
                <label className="upload-box">
                  <input type="file" accept="image/*" onChange={e=>{void addImageLayer(e.target.files?.[0]);e.target.value=''}}/>
                  <ImagePlus size={15}/><span>Agregar imagen</span>
                </label>
                <button type="button" className="cover-add-text" onClick={addTextLayer}><Type size={15}/> Agregar texto</button>
              </div>
              {faceLayers.length===0
                ?<p className="tool-hint">Agrega imágenes y textos. Puedes superponerlos en cualquier orden y arrastrarlos directamente sobre la hoja.</p>
                :<div className="cover-layer-list">
                  {[...faceLayers].reverse().map(layer=>(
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
                  <div className="cover-mini-label">VOLTEAR</div>
                  <div className="cover-align-row">
                    <button type="button" aria-label="Voltear horizontal" title="Voltear horizontal" aria-pressed={!!selectedLayer.flipX} className={selectedLayer.flipX?'on':''} onClick={()=>updateLayer(selectedLayer.id,{flipX:!selectedLayer.flipX})}><FlipHorizontal size={14}/></button>
                    <button type="button" aria-label="Voltear vertical" title="Voltear vertical" aria-pressed={!!selectedLayer.flipY} className={selectedLayer.flipY?'on':''} onClick={()=>updateLayer(selectedLayer.id,{flipY:!selectedLayer.flipY})}><FlipVertical size={14}/></button>
                  </div>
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
              <p className="tool-hint">{project.kind==='single'?'Arrastra las capas sobre la cara para moverlas; usa los tiradores de las esquinas para cambiar su tamaño y el círculo superior para rotarlas.':'Arrastra las capas sobre la portada para moverlas; usa los tiradores de las esquinas para cambiar su tamaño y el círculo superior para rotarlas.'}</p>
            </div>}

            {tool==='color'&&isCover&&<div className="setting-block">
              <div className="section-label"><ImagePlus size={13}/> IMAGEN DE FONDO</div>
              <label className="upload-box">
                <input type="file" accept="image/*" onChange={e=>{void uploadCoverBackground(e.target.files?.[0]);e.target.value=''}}/>
                <Upload size={16}/><span>{project.cover.image?'Cambiar imagen de fondo':'Subir imagen de fondo'}</span>
              </label>
              {project.cover.image&&<>
                <button type="button" className="cover-bg-remove" onClick={()=>{void removeCoverBackground()}}><Trash2 size={14}/> Quitar imagen</button>
                <label className="cover-slider"><span>Tamaño de la imagen de fondo <strong>{Math.round(clampNum(project.cover.imageScale,100,50,200))}%</strong></span><input type="range" min="50" max="200" step="5" aria-label="Tamaño de la imagen de fondo de la portada" value={clampNum(project.cover.imageScale,100,50,200)} onChange={e=>updateCover({imageScale:Number(e.target.value)})}/></label>
              </>}
              <p className="tool-hint">La imagen se ajusta para cubrir toda la portada, detrás de las capas. El tamaño permite ampliarla o reducirla dejando ver el color de fondo.</p>
              <div className="section-label cover-color-sub"><Palette size={13}/> COLOR DE FONDO</div>
              <div className="color-row panel-color-row">
                <label>Elige un color</label>
                <div className="color-picks">
                  {BACKGROUND_COLOR_OPTIONS.map(c=><button key={c} type="button" aria-label={`Color ${c}`} className={!project.cover.image&&project.cover.background===c?'selected':''} style={{background:c}} onClick={()=>chooseCoverColor(c)}/>)}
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
                <label><span>Tamaño de la imagen <strong>{Math.round(clampNum(d.imageScale,100,50,200))}%</strong></span><input type="range" min="50" max="200" step="5" aria-label="Tamaño de la imagen" value={clampNum(d.imageScale,100,50,200)} onChange={e=>updateMonth({imageScale:Number(e.target.value)})}/></label>
              </div>}
              <p className="tool-hint">La fotografía, su posición y tamaño se aplican solo a {MONTHS[active]}.</p>
            </div>}

            {tool==='color'&&!isCover&&<div className="setting-block">
              <div className="section-label"><Palette size={13}/> COLOR DE FONDO DEL MES</div>
              <div className="color-row panel-color-row">
                <label>Elige un color</label>
                <div className="color-picks">
                  {BACKGROUND_COLOR_OPTIONS.map(c=><button key={c} type="button" aria-label={`Color ${c}`} className={d.color===c?'selected':''} style={{background:c}} onClick={()=>updateMonth({color:c})}/>)}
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

            {tool==='accent'&&project.kind==='single'&&<div className="setting-block">
              <div className="section-label"><Palette size={13}/> PALETA GLOBAL DE ACENTO</div>
              <AccentPalettePicker value={project.accentPalette} current={project.designs.map(x=>x.accent)} onSelect={applyAccentPalette}/>
              <p className="tool-hint">La paleta se aplica a los 12 meses de la hoja: títulos, domingos y feriados.</p>
              <div className="section-label cover-color-sub"><ImagePlus size={13}/> IMAGEN DE FONDO DE LA HOJA</div>
              <label className="upload-box">
                <input type="file" accept="image/*" onChange={e=>{void uploadSheetBackground(e.target.files?.[0]);e.target.value=''}}/>
                <Upload size={16}/><span>{project.sheetImage?'Cambiar imagen de fondo':'Subir imagen de fondo'}</span>
              </label>
              {project.sheetImage&&<button type="button" className="cover-bg-remove" onClick={()=>{void removeSheetBackground()}}><Trash2 size={14}/> Quitar imagen de fondo</button>}
              <label className="field-label">OPACIDAD DE LA IMAGEN
                <div className="range-row">
                  <input aria-label="Opacidad de la imagen de fondo" type="range" min={10} max={100} step={5} value={clampNum(project.sheetImageOpacity,100,10,100)} onChange={e=>setProject(p=>p?{...p,sheetImageOpacity:Number(e.target.value)}:p)}/>
                  <span>{clampNum(project.sheetImageOpacity,100,10,100)}%</span>
                </div>
              </label>
              <p className="tool-hint">Cubre toda la hoja A4 por detrás de las tarjetas de mes. Baja la opacidad para que los meses sigan legibles.</p>
              <div className="section-label cover-color-sub"><Palette size={13}/> COLOR DE FONDO DE LA HOJA</div>
              <div className="color-row panel-color-row">
                <label>Elige un color</label>
                <div className="color-picks">
                  {BACKGROUND_COLOR_OPTIONS.map(c=><button key={c} type="button" aria-label={`Fondo ${c} para la hoja`} className={sharedColor===c?'selected':''} style={{background:c}} onClick={()=>applyColorToAll(c)}/>)}
                </div>
              </div>
              <label className="field-label">COLOR PERSONALIZADO
                <div className="accent-input"><input aria-label="Color de fondo de la hoja" type="color" value={sharedColor||DEFAULT_MONTH_COLOR} onChange={e=>applyColorToAll(e.target.value)}/><span>{sharedColor?sharedColor.toUpperCase():'VARIOS'}</span></div>
              </label>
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
                <div><div className="eyebrow">{project.kind==='single'?'CALENDARIO DE 1 HOJA':isCover?'EDITANDO PORTADA':`EDITANDO MES ${String(active+1).padStart(2,'0')} DE 12`}</div><h2>{project.kind==='single'?'Hoja única':isCover?'Portada':MONTHS[active]} <span>{project.year}</span></h2></div>
                {project.kind!=='single'&&<div className="month-arrows">
                  <button type="button" aria-label="Mes anterior" onClick={()=>go(-1)}><ChevronLeft size={17}/></button>
                  <button type="button" aria-label="Mes siguiente" onClick={()=>go(1)}><ChevronRight size={17}/></button>
                </div>}
                {project.kind==='single'&&<div className="face-switch" role="tablist" aria-label="Cara de la hoja">
                  <button type="button" role="tab" aria-selected={sheetFace==='top'} className={sheetFace==='top'?'on':''} onClick={()=>setSheetFace('top')}>Cara superior</button>
                  <button type="button" role="tab" aria-selected={sheetFace==='bottom'} className={sheetFace==='bottom'?'on':''} onClick={()=>setSheetFace('bottom')}>Cara inferior</button>
                </div>}
              </div>

              {project.kind!=='single'&&<div className="month-strip" role="tablist" aria-label="Portada y meses del calendario">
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
              </div>}

              <div className="preview-stage">
                {project.kind==='single'
                  ?<div className="preview-card" style={{width:`${Math.round(Math.min(560,520*sheetFaceAspect)*zoom)}px`,aspectRatio:`${sheetFaceAspect}`}}><SingleSheet project={project} face={sheetFace} selectedLayerId={selectedLayerId} onSelectLayer={setSelectedLayerId} onMoveLayer={(id,patch)=>updateLayer(id,patch)}/></div>
                  :<div className="preview-card" style={{width:`${Math.round(previewWidth*zoom)}px`,aspectRatio:`${Math.max(1,project.width)} / ${Math.max(1,project.height)}`}}>
                    {isCover
                      ?<Cover project={project} cover={project.cover} selectedLayerId={selectedLayerId} onSelectLayer={setSelectedLayerId} onMoveLayer={(id,patch)=>updateLayer(id,patch)}/>
                      :<Calendar project={project} month={active} design={d}/>}
                  </div>}
                <div className="zoom-control">
                  <button type="button" aria-label="Alejar vista" onClick={()=>setZoom(z=>Math.max(.7,Math.round((z-.1)*10)/10))}><ZoomOut size={14}/></button>
                  <span>{Math.round(zoom*100)}%</span>
                  <button type="button" aria-label="Acercar vista" onClick={()=>setZoom(z=>Math.min(1.3,Math.round((z+.1)*10)/10))}><ZoomIn size={14}/></button>
                </div>
              </div>

              <div className="canvas-foot">
                <div className="canvas-meta">
                  <span><Ruler size={13}/> {project.kind==='single'?210:project.width} × {project.kind==='single'?297:project.height} mm</span>
                  <span><FileText size={13}/> A4 {project.kind==='single'||project.orientation==='portrait'?'vertical':'horizontal'}</span>
                </div>
                <button type="button" className="subtle" onClick={project.kind==='single'?resetSheet:isCover?resetCover:resetMonth}><RotateCcw size={14}/> {project.kind==='single'?'Restablecer hoja':isCover?'Restablecer portada':'Restablecer este mes'}</button>
              </div>
            </div>
          </div>
        </section>

        <section className="all-pages">
          <div className="all-pages-head">
            <div><div className="eyebrow">VISTA DE IMPRESIÓN</div><h2>Todas las hojas</h2><p>Revisa cómo quedará el calendario completo al imprimir.</p></div>
            <span>{totalPages} {totalPages===1?'hoja A4':'hojas A4'}</span>
          </div>
          <div className="page-gallery">
            {pages.capacity>0&&Array.from({length:totalPages},(_,pageIndex)=>(
              <article className="page-card" key={pageIndex} role="button" tabIndex={0} aria-label={`Abrir vista completa de hoja ${pageIndex+1}`} onClick={()=>setSelectedPage(pageIndex)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedPage(pageIndex)}}}>
                <div className="page-card-top"><strong>Hoja {String(pageIndex+1).padStart(2,'0')}</strong><span>{project.orientation==='portrait'?'Vertical':'Horizontal'} · A4</span></div>
                {printPageSvg(pageIndex)}
                <div className="page-months">{Array.from({length:Math.min(pages.capacity,TOTAL_ITEMS-pageIndex*pages.capacity)},(_,i)=>{const index=pageIndex*pages.capacity+i;return <span key={i}>{project.kind==='single'?'Hoja única':index===0?'Portada':MONTHS[index-1]}</span>})}</div>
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

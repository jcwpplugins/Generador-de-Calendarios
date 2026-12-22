export const MONTHS=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export const WEEKDAYS=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
export type Holiday={day:number;name:string;lines:string[]};
// Feriados fijos del Perú (mes 0-11 → día y texto para la celda).
export const FIXED_HOLIDAYS: Record<number, Holiday[]> = {
  0: [{day:1,name:'Año Nuevo',lines:['Año','Nuevo']}],
  4: [{day:1,name:'Día del Trabajo',lines:['Día del','Trabajo']}],
  5: [
    {day:7,name:'Batalla de Arica y Día de la Bandera',lines:['Batalla de Arica','Día de la Bandera']},
    {day:29,name:'San Pedro y San Pablo',lines:['San Pedro','y San Pablo']},
  ],
  6: [
    {day:23,name:'Día de la Fuerza Aérea del Perú',lines:['Día de la','Fuerza Aérea']},
    {day:28,name:'Fiestas Patrias',lines:['Fiestas','Patrias']},
    {day:29,name:'Fiestas Patrias',lines:['Fiestas','Patrias']},
  ],
  7: [
    {day:6,name:'Batalla de Junín',lines:['Batalla','de Junín']},
    {day:30,name:'Santa Rosa de Lima',lines:['Santa Rosa','de Lima']},
  ],
  9: [{day:8,name:'Combate de Angamos',lines:['Combate','de Angamos']}],
  10: [{day:1,name:'Día de Todos los Santos',lines:['Día de Todos','los Santos']}],
  11: [
    {day:8,name:'Inmaculada Concepción',lines:['Inmaculada','Concepción']},
    {day:9,name:'Batalla de Ayacucho',lines:['Batalla','de Ayacucho']},
    {day:25,name:'Navidad',lines:['Navidad']},
  ],
};
export function holidaysForMonth(month:number): Holiday[] { return FIXED_HOLIDAYS[month]||[]; }
// Lista editable de feriados: una línea por feriado con el formato "día Mes | Nombre".
export const DEFAULT_HOLIDAYS_TEXT=[
  '1 Enero | Año Nuevo',
  '25 Marzo | Jueves Santo',
  '26 Marzo | Viernes Santo',
  '1 Mayo | Día del Trabajo',
  '7 Junio | Batalla de Arica y Día de la Bandera',
  '29 Junio | San Pedro y San Pablo',
  '23 Julio | Día de la Fuerza Aérea',
  '28 Julio | Fiestas Patrias',
  '29 Julio | Fiestas Patrias',
  '6 Agosto | Batalla de Junín',
  '30 Agosto | Santa Rosa de Lima',
  '8 Octubre | Combate de Angamos',
  '1 Noviembre | Todos los Santos',
  '8 Diciembre | Inmaculada Concepción',
  '9 Diciembre | Batalla de Ayacucho',
  '25 Diciembre | Navidad',
].join('\n');
const MONTH_KEYS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MONTH_ALIASES:Record<string,number>={ene:0,feb:1,mar:2,abr:3,may:4,jun:5,jul:6,ago:7,sep:8,set:8,oct:9,nov:10,dic:11};
function monthIndex(token:string):number{
  const key=token.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\.$/,'').trim();
  const full=MONTH_KEYS.indexOf(key);
  if(full>=0)return full;
  return MONTH_ALIASES[key.slice(0,3)]??-1;
}
// Divide el nombre en dos líneas equilibradas para que quepa en la celda.
function splitLines(name:string):string[]{
  const words=name.split(/\s+/).filter(Boolean);
  if(words.length<2)return [name];
  let best:[string,string]|null=null,bestDiff=Infinity;
  for(let i=1;i<words.length;i++){
    const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ');
    const diff=Math.abs(a.length-b.length);
    if(diff<bestDiff){bestDiff=diff;best=[a,b]}
  }
  return best?[best[0],best[1]]:[name];
}
export function parseHolidayList(text:string):Record<number,Holiday[]>{
  const map:Record<number,Holiday[]>={};
  for(const raw of (text||'').split(/\r?\n/)){
    const line=raw.trim();
    if(!line||line.startsWith('#'))continue;
    const parts=line.split('|');
    if(parts.length<2)continue;
    const left=parts[0].trim(),name=parts.slice(1).join('|').trim();
    if(!name)continue;
    const match=/^(\d{1,2})\s+([^\d]+)$/.exec(left);
    if(!match)continue;
    const day=Number(match[1]),month=monthIndex(match[2]);
    if(!Number.isFinite(day)||day<1||day>31||month<0)continue;
    (map[month]||(map[month]=[])).push({day,name,lines:splitLines(name)});
  }
  for(const key of Object.keys(map))map[Number(key)].sort((a,b)=>a.day-b.day);
  return map;
}
export function monthCells(year:number, month:number): (number|null)[] { const first=new Date(year,month,1).getDay(); const count=new Date(year,month+1,0).getDate(); return [...Array(first).fill(null),...Array.from({length:count},(_,i)=>i+1)]; }

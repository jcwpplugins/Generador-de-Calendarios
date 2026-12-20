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
export function monthCells(year:number, month:number): (number|null)[] { const first=new Date(year,month,1).getDay(); const count=new Date(year,month+1,0).getDate(); return [...Array(first).fill(null),...Array.from({length:count},(_,i)=>i+1)]; }

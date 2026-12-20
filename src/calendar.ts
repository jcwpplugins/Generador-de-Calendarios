export const MONTHS=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export const WEEKDAYS=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
export function monthCells(year:number, month:number): (number|null)[] { const first=new Date(year,month,1).getDay(); const count=new Date(year,month+1,0).getDate(); return [...Array(first).fill(null),...Array.from({length:count},(_,i)=>i+1)]; }

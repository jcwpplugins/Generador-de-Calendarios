import { describe, expect, it } from 'vitest';
import { monthCells } from './calendar';

describe('monthCells',()=>{
  it('uses Sunday first and places real dates',()=>{expect(monthCells(2023,0).slice(0,3)).toEqual([null,null,1]);expect(monthCells(2023,0).filter(Boolean)).toHaveLength(31)});
  it('handles leap years',()=>{expect(monthCells(2024,1).filter(Boolean)).toHaveLength(29);expect(monthCells(2023,1).filter(Boolean)).toHaveLength(28)});
  it('returns six weeks when required',()=>{expect(Math.ceil(monthCells(2021,4).length/7)).toBe(6)});
});

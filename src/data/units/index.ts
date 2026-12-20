import estimationJson from '../problems.json';
import type { UnitData } from '../../types/trainer';

// To add a new unit later:
// 1. Place `<unit>.json` matching the `UnitData` schema in `src/data/units/`.
// 2. Import it here and append it to `UNITS`.
export const UNITS: UnitData[] = [estimationJson as unknown as UnitData];

export const DEFAULT_UNIT_ID = UNITS[0].unitId;

export function getUnitById(unitId: string): UnitData {
  return UNITS.find((u) => u.unitId === unitId) ?? UNITS[0];
}

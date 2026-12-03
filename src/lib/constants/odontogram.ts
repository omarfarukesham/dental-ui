import { ToothCondition } from '@/types';

export interface ToothMeta {
  fdi: string;
  universal: string;
}

export const ADULT_UPPER_TEETH: ToothMeta[] = [
  { fdi: '18', universal: '1' },
  { fdi: '17', universal: '2' },
  { fdi: '16', universal: '3' },
  { fdi: '15', universal: '4' },
  { fdi: '14', universal: '5' },
  { fdi: '13', universal: '6' },
  { fdi: '12', universal: '7' },
  { fdi: '11', universal: '8' },
  { fdi: '21', universal: '9' },
  { fdi: '22', universal: '10' },
  { fdi: '23', universal: '11' },
  { fdi: '24', universal: '12' },
  { fdi: '25', universal: '13' },
  { fdi: '26', universal: '14' },
  { fdi: '27', universal: '15' },
  { fdi: '28', universal: '16' },
];

export const ADULT_LOWER_TEETH: ToothMeta[] = [
  { fdi: '48', universal: '32' },
  { fdi: '47', universal: '31' },
  { fdi: '46', universal: '30' },
  { fdi: '45', universal: '29' },
  { fdi: '44', universal: '28' },
  { fdi: '43', universal: '27' },
  { fdi: '42', universal: '26' },
  { fdi: '41', universal: '25' },
  { fdi: '31', universal: '24' },
  { fdi: '32', universal: '23' },
  { fdi: '33', universal: '22' },
  { fdi: '34', universal: '21' },
  { fdi: '35', universal: '20' },
  { fdi: '36', universal: '19' },
  { fdi: '37', universal: '18' },
  { fdi: '38', universal: '17' },
];

export const CHILD_UPPER_TEETH: ToothMeta[] = [
  { fdi: '55', universal: 'A' },
  { fdi: '54', universal: 'B' },
  { fdi: '53', universal: 'C' },
  { fdi: '52', universal: 'D' },
  { fdi: '51', universal: 'E' },
  { fdi: '61', universal: 'F' },
  { fdi: '62', universal: 'G' },
  { fdi: '63', universal: 'H' },
  { fdi: '64', universal: 'I' },
  { fdi: '65', universal: 'J' },
];

export const CHILD_LOWER_TEETH: ToothMeta[] = [
  { fdi: '85', universal: 'T' },
  { fdi: '84', universal: 'S' },
  { fdi: '83', universal: 'R' },
  { fdi: '82', universal: 'Q' },
  { fdi: '81', universal: 'P' },
  { fdi: '71', universal: 'O' },
  { fdi: '72', universal: 'N' },
  { fdi: '73', universal: 'M' },
  { fdi: '74', universal: 'L' },
  { fdi: '75', universal: 'K' },
];

export const CONDITION_PALETTE: Array<{
  condition: ToothCondition;
  label: string;
  color: string;
  wholeToothRecommended?: boolean;
}> = [
  { condition: ToothCondition.CAVITY, label: 'Cavity', color: '#ef4444' },
  { condition: ToothCondition.FILLING, label: 'Filling', color: '#3b82f6' },
  { condition: ToothCondition.CROWN, label: 'Crown', color: '#eab308', wholeToothRecommended: true },
  { condition: ToothCondition.ROOT_CANAL, label: 'Root Canal', color: '#a855f7', wholeToothRecommended: true },
  { condition: ToothCondition.IMPLANT, label: 'Implant', color: '#06b6d4', wholeToothRecommended: true },
  { condition: ToothCondition.FRACTURE, label: 'Fracture', color: '#f97316' },
  { condition: ToothCondition.WATCH, label: 'Watch', color: '#f59e0b' },
  { condition: ToothCondition.MISSING, label: 'Missing', color: '#64748b', wholeToothRecommended: true },
  { condition: ToothCondition.HEALTHY, label: 'Healthy / Clear', color: '#ffffff', wholeToothRecommended: true },
];

export function getConditionColor(condition?: ToothCondition): string {
  if (!condition) return '#ffffff';
  return CONDITION_PALETTE.find((c) => c.condition === condition)?.color ?? '#ffffff';
}

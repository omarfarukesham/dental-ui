export interface ChairColorTheme {
  dot: string;
  bg: string;
  border: string;
  accent: string;
  text: string;
}

export const CHAIR_COLOR_THEMES: ChairColorTheme[] = [
  {
    dot: 'bg-teal-600',
    bg: 'bg-teal-50 dark:bg-teal-950/50',
    border: 'border-teal-300 dark:border-teal-800',
    accent: '#0d9488',
    text: 'text-teal-950 dark:text-teal-100',
  },
  {
    dot: 'bg-sky-600',
    bg: 'bg-sky-50 dark:bg-sky-950/50',
    border: 'border-sky-300 dark:border-sky-800',
    accent: '#0284c7',
    text: 'text-sky-950 dark:text-sky-100',
  },
  {
    dot: 'bg-violet-600',
    bg: 'bg-violet-50 dark:bg-violet-950/50',
    border: 'border-violet-300 dark:border-violet-800',
    accent: '#7c3aed',
    text: 'text-violet-950 dark:text-violet-100',
  },
  {
    dot: 'bg-amber-600',
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    border: 'border-amber-300 dark:border-amber-800',
    accent: '#d97706',
    text: 'text-amber-950 dark:text-amber-100',
  },
];

export function getChairColorTheme(chairIndex: number): ChairColorTheme {
  return CHAIR_COLOR_THEMES[Math.abs(chairIndex) % CHAIR_COLOR_THEMES.length];
}

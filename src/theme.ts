import type { ThemeMode } from './types';

export interface ThemeTokens {
  bgApp: string;
  bgPanel: string;
  bgElevated: string;
  bgHover: string;
  bgActive: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  inputBg: string;
}

export const THEMES: Record<ThemeMode, ThemeTokens> = {
  paper: {
    bgApp: 'bg-[#FAF8F5]',
    bgPanel: 'bg-[#F4F0EA]',
    bgElevated: 'bg-white',
    bgHover: 'hover:bg-[#EAE4DA]',
    bgActive: 'bg-[#E6DFD3]',
    border: 'border-[#E2DCD2]',
    textPrimary: 'text-[#1F1D1A]',
    textSecondary: 'text-[#57524A]',
    textMuted: 'text-[#8A8277]',
    accent: 'bg-[#8C4A27] text-white hover:bg-[#743C1F]',
    accentSoft: 'bg-[#8C4A27]/10 text-[#8C4A27]',
    inputBg: 'bg-white',
  },
  sepia: {
    bgApp: 'bg-[#F3EBD8]',
    bgPanel: 'bg-[#E9DEC7]',
    bgElevated: 'bg-[#FAF3E3]',
    bgHover: 'hover:bg-[#DFD2B7]',
    bgActive: 'bg-[#D7C7A8]',
    border: 'border-[#D4C5A9]',
    textPrimary: 'text-[#2D2418]',
    textSecondary: 'text-[#5E4E3B]',
    textMuted: 'text-[#8C7A62]',
    accent: 'bg-[#7A4419] text-[#FAF3E3] hover:bg-[#613512]',
    accentSoft: 'bg-[#7A4419]/12 text-[#7A4419]',
    inputBg: 'bg-[#FAF3E3]',
  },
  ink: {
    bgApp: 'bg-[#141517]',
    bgPanel: 'bg-[#1B1D21]',
    bgElevated: 'bg-[#22252A]',
    bgHover: 'hover:bg-[#2A2E35]',
    bgActive: 'bg-[#31363F]',
    border: 'border-[#2D3139]',
    textPrimary: 'text-[#EAE7E1]',
    textSecondary: 'text-[#A9A49B]',
    textMuted: 'text-[#6F6B64]',
    accent: 'bg-[#D48C54] text-[#141517] hover:bg-[#DF9B66]',
    accentSoft: 'bg-[#D48C54]/15 text-[#E5A370]',
    inputBg: 'bg-[#191B1F]',
  },
};

export function countWordsClient(text: string): number {
  if (!text) return 0;
  const cleaned = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`~>\[\]()]/g, ' ')
    .trim();
  if (!cleaned) return 0;

  const cjkMatches = cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const withoutCjk = cleaned.replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g, ' ').trim();
  const latinCount = withoutCjk ? withoutCjk.split(/\s+/).filter(Boolean).length : 0;

  return cjkCount + latinCount;
}

export function estimateReadingMinutes(text: string): number {
  if (!text) return 1;
  const cjkMatches = text.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const withoutCjk = text.replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g, ' ').trim();
  const latinCount = withoutCjk ? withoutCjk.split(/\s+/).filter(Boolean).length : 0;
  return Math.max(1, Math.ceil(cjkCount / 400 + latinCount / 225));
}

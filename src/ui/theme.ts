export interface Palette {
  bg: string;
  ink: string;
  accent: string;
  accent2: string;
  soft: string;
}

export const PALETTES = {
  grape: { bg: '#2A0B57', ink: '#F4EEFF', accent: '#C8F53A', accent2: '#FF6BD6', soft: 'rgba(255,255,255,0.09)' },
  lemon: { bg: '#C8F53A', ink: '#1A0B3B', accent: '#5B1FD1', accent2: '#FF3D8B', soft: 'rgba(26,11,59,0.08)' },
  navy: { bg: '#0B1640', ink: '#F2F5FF', accent: '#FF3D8B', accent2: '#3CF0C5', soft: 'rgba(255,255,255,0.08)' },
  hot: { bg: '#FF3D8B', ink: '#1B0623', accent: '#FFF3B0', accent2: '#2E1BBF', soft: 'rgba(27,6,35,0.1)' },
  butter: { bg: '#FFF3B0', ink: '#14123A', accent: '#2E5BFF', accent2: '#FF6A1A', soft: 'rgba(20,18,58,0.07)' },
  electric: { bg: '#2E5BFF', ink: '#FFFFFF', accent: '#C8F53A', accent2: '#FFF3B0', soft: 'rgba(255,255,255,0.12)' },
  plum: { bg: '#3B0A2A', ink: '#FFF0E8', accent: '#FF6A1A', accent2: '#FFD23F', soft: 'rgba(255,255,255,0.08)' },
  tangerine: { bg: '#FF6A1A', ink: '#1E0A00', accent: '#FFF3B0', accent2: '#3B0A2A', soft: 'rgba(30,10,0,0.1)' },
  ink: { bg: '#0A0A0A', ink: '#F5F5F5', accent: '#3CF0C5', accent2: '#C8F53A', soft: 'rgba(255,255,255,0.08)' },
  mint: { bg: '#3CF0C5', ink: '#062A22', accent: '#2A0B57', accent2: '#FF3D8B', soft: 'rgba(6,42,34,0.08)' },
  forest: { bg: '#0F3D2E', ink: '#F3FFF8', accent: '#C9A7FF', accent2: '#FFB4A2', soft: 'rgba(255,255,255,0.08)' },
  lilac: { bg: '#C9A7FF', ink: '#1A0B3B', accent: '#0F3D2E', accent2: '#FF3D8B', soft: 'rgba(26,11,59,0.08)' },
} satisfies Record<string, Palette>;

export type PaletteName = keyof typeof PALETTES;

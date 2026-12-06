import type { Persona } from './types';

export const PERSONA_THRESHOLDS = {
  replier: 0.5,
  amplifierRepostShare: 0.3,
  amplifierLikesPerPost: 15,
  night: 0.25,
  bursty: 0.4,
  minPosts: 20,
};

export interface PersonaInput {
  original: number;
  reply: number;
  thread: number;
  quote: number;
  repost: number;
  likesGiven: number | null;
  nightShare: number;
  dailyCounts: number[];
}

export function burstiness(dailyCounts: number[]): number {
  const active = dailyCounts.filter((n) => n > 0).sort((a, b) => b - a);
  const total = active.reduce((s, n) => s + n, 0);
  if (!total) return 0;
  const k = Math.max(1, Math.ceil(active.length * 0.1));
  return active.slice(0, k).reduce((s, n) => s + n, 0) / total;
}

export function computePersona(x: PersonaInput): Persona | null {
  const T = PERSONA_THRESHOLDS;
  const written = x.original + x.reply + x.thread + x.quote;
  const all = written + x.repost;
  if (all < T.minPosts) return null;

  const replyShare = written ? x.reply / written : 0;
  const repostShare = x.repost / all;
  const likesPerPost = x.likesGiven != null && written ? x.likesGiven / written : 0;
  const amplifier = repostShare >= T.amplifierRepostShare || likesPerPost > T.amplifierLikesPerPost;
  const burst = burstiness(x.dailyCounts);

  const voice = { letter: (replyShare >= T.replier ? 'R' : 'P') as 'R' | 'P', value: replyShare };
  const mode = {
    letter: (amplifier ? 'A' : 'C') as 'C' | 'A',
    value: Math.max(repostShare / T.amplifierRepostShare, likesPerPost / T.amplifierLikesPerPost) / 2,
  };
  const clock = { letter: (x.nightShare >= T.night ? 'N' : 'D') as 'N' | 'D', value: x.nightShare };
  const rhythm = { letter: (burst >= T.bursty ? 'B' : 'S') as 'S' | 'B', value: burst };

  return {
    code: voice.letter + mode.letter + clock.letter + rhythm.letter,
    axes: { voice, mode, clock, rhythm },
  };
}

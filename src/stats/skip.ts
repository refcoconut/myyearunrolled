export interface SkipRange {
  from: string;
  to: string;
}

export const OCT7_RANGE: SkipRange = { from: '2023-10-07', to: '2023-10-14' };

export const inSkip = (key: string, skip: SkipRange | null | undefined) => !!skip && key >= skip.from && key <= skip.to;

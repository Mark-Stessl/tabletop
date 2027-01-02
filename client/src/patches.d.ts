declare module 'virtual:patches' {
  /** the patch notes, one patch a day, newest first (scripts/patchdays.mjs) */
  const days: { date: string; v: string; title?: string; games: { name: string; notes: [kind: 'neu' | 'besser' | 'fix', text: string][] }[] }[];
  export default days;
}

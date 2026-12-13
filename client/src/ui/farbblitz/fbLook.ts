/** Farbblitz look for the shared host chip and its tooltip (lobby and game); needs the --b-* variables on the root */
export const HOST_LOOK = [
  '[&_.host-chip]:![border:2px_solid_#1b1d2e]',
  '[&_.host-chip]:![background:linear-gradient(180deg,_var(--b-1),_var(--b-2))]',
  '[&_.host-chip]:!text-[color:var(--b-ink)]',
  '[&_.host-chip]:!font-[900]',
  '[&_.host-chip]:!italic',
  '[&_.host-chip]:![text-shadow:none]',
  '[&_.host-chip]:![box-shadow:0_3px_0_var(--b-lip),_0_10px_18px_-10px_rgba(0,_0,_0,_0.7)]',
  '[&_[role=tooltip]]:![border:2px_solid_#5a3a22]',
  '[&_[role=tooltip]]:![background:radial-gradient(120%_160%_at_50%_0%,_#1f6a47,_#0e3624_80%)]',
  '[&_[role=tooltip]]:!text-[color:#fff8ec]',
  '[&_[role=tooltip]]:![box-shadow:0_4px_0_#3c2716,_0_14px_26px_-14px_rgba(0,_0,_0,_0.85)]',
  '[&_[role=tooltip]_b]:!block',
  '[&_[role=tooltip]_b]:!italic',
  '[&_[role=tooltip]_b]:!text-[color:var(--b-1)]',
  'data-[mode=gnadenlos]:[&_[role=tooltip]]:![border-color:#f5c518]',
  'data-[mode=gnadenlos]:[&_[role=tooltip]]:![background:radial-gradient(120%_160%_at_50%_0%,_#4a1712,_#170606_80%)]',
].join(' ');

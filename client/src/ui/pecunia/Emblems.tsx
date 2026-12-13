const paths = {
  reset: 'M4 10a8.5 8.5 0 1 1 1.8 8M4 4v6h6M12 9v6m-3-3h6',
  coin: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 9q-3-3-6 0c-2 4 8 2 6 6q-3 3-6 0m3-9v2m0 8v2',
  cards: 'M6 4h13v17H6zM3 17V2h13M12.5 8l3 4-3 4-3-4z',

  book: 'M12 6C8 3 5 4 2 4v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-3 0-6-1-10 2Zm0 0v14',
  adjust: 'M3 6h4m4 0h10M3 17h10m4 0h4M7 3h4v6H7zm6 11h4v6h-4z',
  top: 'M3 5h18v14H3zM7 5V2m10 3V2M7 19v3m10-3v3M3 12H1m20 0h2',
  seat: 'M5 13 4 4q8-3 16 0l-1 9M4 13h16v4H4zM6 17v5m12-5v5',
  users:
    'M3 20v-2a6 6 0 0 1 12 0v2M9 10a3.5 3.5 0 1 1 0-7 3.5 3.5 0 1 1 0 7m7-7a3.5 3.5 0 0 1 0 7m1 3q5 1 4 7',
  time: 'M6 3h12M6 21h12M7 3q0 7 5 9-5 2-5 9m10-18q0 7-5 9 5 2 5 9M9 7h6M9 18h6',
};
export function Mark({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      className="pn-mark"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Laurel() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 24" className="pn-laurel" fill="currentColor">
      <path d="M1 21Q26 20 46 3Q27 22 1 22" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          transform={'translate(' + (9 + i * 7) + ' ' + (21 - i * i * 0.58) + ') rotate(' + -i * 7 + ')'}
          d="M0 0Q-5 -3 -5 -9Q0 -7 0 0M0 1Q7 0 10 3Q4 6 0 1"
        />
      ))}
    </svg>
  );
}

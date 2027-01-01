const paths = {
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7',
  moon: 'M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z',
  panel: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 4v16',
  plus: 'M12 5v14M5 12h14',
  chat: 'M20 14a3 3 0 0 1-3 3H9l-5 4V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z',
  settings: 'M10 2h4l.6 2.5 2 .9 2.3-1.1 2 3.5-1.8 1.9.2 2.3 2.1 1.5-1.2 3.8-2.6-.1-1.7 1.6-.1 2.5-3.8.7-1.3-2.2-2.2-.5-2.1 1.4-2.8-2.9 1.3-2.2-.6-2.2L2 12.3l.6-4 2.5-.2 1.6-1.8-.1-2.5L10 2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  down: 'm6 9 6 6 6-6',
  arrow: 'M6 18 18 6M7 6h11v11',
  send: 'M12 20V4m-7 7 7-7 7 7',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  bug: 'M7 11a5 5 0 0 1 10 0v5a5 5 0 0 1-10 0ZM9 7 7 3m8 4 2-4M3 8l4 3h10l4-3M3 14h4m10 0h4M3 20l4-3m10 0 4 3M12 16v5',
  compare: 'M3 7h17l-4-4m5 14H4l4 4',
  bulb: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 15q-1 0-1-2V5q0-2 2-2h8q2 0 2 1',
  check: 'm4 12 5 5L20 6',
}

export default function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

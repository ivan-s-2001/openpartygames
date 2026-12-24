const COLORS = ["#9a4438", "#3e7967", "#ba8c40", "#4d638f", "#885d80", "#7d8060", "#ac6338", "#7b4e56"];
const EYES = ["#261e20", "#272325", "#352820", "#22242d"];

export function Doll({ slot, ghost = false }: { slot: number; ghost?: boolean }) {
  const shade = COLORS[slot % COLORS.length];
  const eye = EYES[slot % EYES.length];
  return <svg className="opg-midnight-doll" data-ghost={ghost ? "" : undefined} viewBox="0 0 124 148" aria-hidden="true" focusable="false" style={{ color: shade }}>
    <ellipse cx="62" cy="141" rx="43" ry="5" fill="#0b0809" opacity=".8" />
    <g stroke="#332523" strokeWidth="3" strokeLinejoin="round">
      <path d="M37 84c-15-2-29 17-28 34 1 11 12 13 19 5l19-20m40-19c15-2 29 17 28 34-1 11-12 13-19 5l-19-20" fill="#a88a6d"/>
      <path d="M41 117 35 138q10 10 24 1l4-16 5 16q12 9 23-1l-6-21" fill="currentColor"/>
      <path d="M40 77q-11 13-11 38 6 13 33 12 27 1 33-12 0-25-11-38" fill="currentColor"/>
      <path d="M23 41q-2-29 39-31 42 2 39 31l-4 30q-5 29-35 28-30 1-35-28Z" fill="#c6ab8b"/>
      <path d="M24 39Q13 7 53 5q34-9 49 14 8 11 0 26-11-14-40-15-23 0-38 9" fill="currentColor"/>
      <path d="M25 42q38-19 76 1" stroke="#ded0ac" strokeWidth="6" fill="none"/>
      <circle cx="45" cy="57" r="10" fill={eye}/><circle cx="79" cy="57" r="10" fill={eye}/>
      <path d="m41 53 8 8m0-8-8 8m34-8 8 8m0-8-8 8" stroke="#d7bb98" strokeWidth="2"/>
      <path d="M59 66 64 73 58 74Z" fill="#946d52" stroke="none"/>
      <path d="M44 78q18 10 35 0" fill="none" stroke="#4c3230" strokeWidth="3"/>
      <path d="M52 79v8m10-6v8m10-10v8" stroke="#4c3230" strokeWidth="2"/>
      <path d="M37 99q26-10 50 0l-4 12q-23-8-42 0Z" fill="#ded1a6" strokeWidth="2"/>
      <circle cx="62" cy="115" r="4" fill="#392923" stroke="#c5a27c" strokeWidth="1.5"/>
      <path d="M22 111l6 3M103 111l-6 3M41 128l8 3m26 0 8-3M35 42l1 5m61-5-1 5" fill="none" stroke="#bca17e" strokeWidth="2" strokeDasharray="2 3"/>
    </g>
    {slot % 3 === 0 ? <path d="m34 16 6-10 5 10 11 2-8 8 2 10-10-5-10 5 2-10-8-8Z" fill="#e1ae56" stroke="#6b4c29" strokeWidth="2"/> : null}
    {slot % 3 === 1 ? <path d="M79 19q17-15 24-2-7 10-24 2m0 0q1 18 14 15 3-10-14-15" fill="#b14b3f" stroke="#613b2b" strokeWidth="2"/> : null}
    {slot % 3 === 2 ? <path d="m90 15 5-6 4 6 8 1-6 5 2 7-8-3-7 3 2-7-6-5Z" fill="#e1d6b3" stroke="#6b4c29" strokeWidth="2"/> : null}
  </svg>;
}

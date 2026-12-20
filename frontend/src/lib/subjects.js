// Soft, per-department tints so groups are scannable by subject.
// Class strings are written out in full so Tailwind can find them.
const TONES = {
  computing: 'bg-[#E3EAFF] text-[#1D3FA6] dark:bg-[#1A2856] dark:text-[#A9BEFF]',
  math:      'bg-[#ECE6FB] text-[#4C2F9E] dark:bg-[#2A2050] dark:text-[#C7B6FF]',
  science:   'bg-[#DDF2E7] text-[#17663F] dark:bg-[#123A2A] dark:text-[#8FDDB5]',
  social:    'bg-[#FCEBD2] text-[#8A4B00] dark:bg-[#3D2A12] dark:text-[#F7C27C]',
  humanities:'bg-[#F8E1E1] text-[#922B2B] dark:bg-[#40191D] dark:text-[#F4A6A6]',
  business:  'bg-[#DDF0F6] text-[#165C73] dark:bg-[#12313D] dark:text-[#8ED3EA]',
  health:    'bg-[#DCF3F0] text-[#13665C] dark:bg-[#11352F] dark:text-[#87DCCD]',
  arts:      'bg-[#F9E2EE] text-[#8A2452] dark:bg-[#3E1830] dark:text-[#F2A7CB]',
  other:     'bg-sunken text-ink',
}

const GROUPS = [
  ['computing',  ['CAIS', 'CIS', 'CS', 'CSC', 'COMP']],
  ['math',       ['MATH', 'STAT']],
  ['science',    ['BIOL', 'CHEM', 'PHYS', 'ENVS', 'GEOG', 'ESCI']],
  ['social',     ['PSYC', 'SOCI', 'ANTH', 'ECON', 'POLI', 'CRJU', 'SOCW']],
  ['humanities', ['HIST', 'ENGL', 'PHIL', 'LITR', 'LANG', 'SPAN', 'FREN', 'EDUC']],
  ['business',   ['BUSN', 'ACCT', 'MGMT', 'MKTG', 'FINA', 'ECON']],
  ['health',     ['NURS', 'HLTH', 'MVSC', 'EXSC', 'KINE']],
  ['arts',       ['COMM', 'JOUR', 'ART', 'ARTS', 'MUSC', 'THEA', 'MUS']],
]

export function deptOf(courseCode) {
  return (courseCode ?? '').split(/[\s-]/)[0].toUpperCase()
}

export function subjectTone(courseCode) {
  const d = deptOf(courseCode)
  for (const [tone, prefixes] of GROUPS) {
    if (prefixes.some(p => d.startsWith(p))) return TONES[tone]
  }
  return TONES.other
}

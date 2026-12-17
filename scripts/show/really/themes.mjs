/**
 * One look for each news Short, chosen for its story. The colours were picked as sets: a ground, the ink that reads
 * on it, one accent for the words that matter and one second colour for the drawings, a paper for cards, a darker
 * ground for the bad news (the mood turns), and the colour of the question at the end.
 * The fonts are open (SIL Open Font License, Apache for Special Elite), fetched by "node render.mjs fonts".
 */
export const THEMES = {
  // 01 Cutting jobs to pay for AI: a boardroom at night, navy and cream, coral for the cuts, gold for the money
  ledger: { bg: ['#0A1430', '#18306A'], pattern: 'grid', pat: '#FFFFFF', patOp: 0.05, ink: '#F7F0E4', sub: '#AAB6D3', acc: '#FF6B5B', acc2: '#F2B544', paper: '#F7F0E4', pink: '#0A1430', dark: ['#2A0B19', '#4A1024'], qbg: ['#F2B544', '#E79A2A'], qink: '#0A1430', display: 'DM Serif Display', dw: 400, dsize: 92, hook: 104, text: 'Inter', upper: false },
  // 02 5,000 jobs a month: a newspaper page, warm paper and black ink, vermilion and teal
  newsprint: { bg: ['#F5F0E6', '#E9E0CE'], pattern: 'rules', pat: '#1B1B1B', patOp: 0.06, ink: '#141416', sub: '#5C574F', acc: '#E4572E', acc2: '#0F8B8D', paper: '#FFFFFF', pink: '#141416', dark: ['#0E2A2B', '#173F40'], qbg: ['#0F8B8D', '#0A6466'], qink: '#FFFFFF', display: 'Archivo Black', dw: 400, dsize: 78, hook: 88, text: 'Inter', upper: false },
  // 03 Agents shape 3 in 4 purchases: a bright shop, mint and deep green, violet for the agents, amber for proof
  mint: { bg: ['#E8FCF3', '#B7EDD5'], pattern: 'dots', pat: '#0B3D2E', patOp: 0.1, ink: '#0B3D2E', sub: '#3F6D5D', acc: '#6C4DF6', acc2: '#FFB800', paper: '#FFFFFF', pink: '#0B3D2E', dark: ['#1C1145', '#2E1C6E'], qbg: ['#6C4DF6', '#4B2FD1'], qink: '#FFFFFF', display: 'Poppins', dw: 900, dsize: 80, hook: 90, text: 'Poppins', tw: 500, upper: false },
  // 04 Agents behind 1 in 4 breaches: a corridor at midnight, steel blue, amber light through an open door
  midnight: { bg: ['#060B17', '#17263F'], pattern: 'diag', pat: '#7FA7D9', patOp: 0.07, ink: '#EAF1FB', sub: '#8FA3C1', acc: '#FFB547', acc2: '#7FA7D9', paper: '#14223A', pink: '#EAF1FB', dark: ['#020307', '#0C1220'], qbg: ['#FFB547', '#F08C1E'], qink: '#060B17', display: 'Bebas Neue', dw: 400, dsize: 118, hook: 132, text: 'Inter', upper: true },
  // 05 Attackers run up your AI bill: a till receipt, acid yellow and black, hot pink for the money going out
  receipt: { bg: ['#FFE65C', '#FFD21A'], pattern: 'zig', pat: '#111111', patOp: 0.06, ink: '#121212', sub: '#4E4318', acc: '#FF2E88', acc2: '#121212', paper: '#FFFFFF', pink: '#121212', dark: ['#121212', '#2A2A2A'], qbg: ['#121212', '#000000'], qink: '#FFE65C', display: 'Anton', dw: 400, dsize: 112, hook: 124, text: 'Barlow', tw: 600, upper: true },
  // 06 Apps built to last a year: soft lavender, coral and mint, round and playful
  pastel: { bg: ['#F1ECFF', '#D9CEFF'], pattern: 'confetti', pat: '#25194D', patOp: 0.08, ink: '#25194D', sub: '#5D5291', acc: '#FF7A59', acc2: '#22C3A0', paper: '#FFFFFF', pink: '#25194D', dark: ['#25194D', '#3A2A78'], qbg: ['#FF7A59', '#F2544A'], qink: '#FFFFFF', display: 'Lilita One', dw: 400, dsize: 96, hook: 108, text: 'Poppins', tw: 600, upper: false },
  // 07 The chatbot that said it was a person: a blush chat window, raspberry for the lie, indigo for the bot
  blush: { bg: ['#FFF2F2', '#FFD0DB'], pattern: 'bubbles', pat: '#E0115F', patOp: 0.07, ink: '#3B0A2A', sub: '#7A4A63', acc: '#E0115F', acc2: '#5B4BDB', paper: '#FFFFFF', pink: '#3B0A2A', dark: ['#2B0A22', '#4A1238'], qbg: ['#3B0A2A', '#240616'], qink: '#FFD0DB', display: 'Abril Fatface', dw: 400, dsize: 90, hook: 100, text: 'Inter', upper: false },
  // 08 When support agents went silent: a night shift control room, deep blue, cyan screens, red alarm
  nightshift: { bg: ['#050923', '#101B4D'], pattern: 'scan', pat: '#22D3EE', patOp: 0.06, ink: '#E6F1FF', sub: '#8DA2D6', acc: '#22D3EE', acc2: '#FF4D6D', paper: '#0F1A46', pink: '#E6F1FF', dark: ['#000000', '#0A0A1A'], qbg: ['#22D3EE', '#0EA5C6'], qink: '#050923', display: 'Chakra Petch', dw: 700, dsize: 90, hook: 102, text: 'Inter', upper: true },
  // 09 An AI agent 54 hours inside a bank: a terminal, phosphor green on black, amber for the counts
  terminal: { bg: ['#020604', '#07170E'], pattern: 'scan', pat: '#39FF88', patOp: 0.05, ink: '#C2FFD9', sub: '#4FA673', acc: '#39FF88', acc2: '#FFB000', paper: '#06160E', pink: '#C2FFD9', dark: ['#000000', '#050505'], qbg: ['#39FF88', '#1FD46C'], qink: '#020604', display: 'VT323', dw: 400, dsize: 120, hook: 134, text: 'Space Mono', tw: 400, upper: true },
  // 10 AI attacks on 17 states: a government notice, off-white and navy, stamp red
  civic: { bg: ['#F8F5ED', '#EAE3D3'], pattern: 'dots', pat: '#13294B', patOp: 0.08, ink: '#13294B', sub: '#4F5D73', acc: '#C8102E', acc2: '#13294B', paper: '#FFFFFF', pink: '#13294B', dark: ['#0E1D36', '#13294B'], qbg: ['#C8102E', '#A00D24'], qink: '#FFFFFF', display: 'Staatliches', dw: 400, dsize: 112, hook: 124, text: 'Inter', upper: true },
  // 11 The poisoned agent file: an editor at night, slate, lime for code, rose for the virus
  code: { bg: ['#0A0E16', '#141B2B'], pattern: 'dots', pat: '#A3E635', patOp: 0.07, ink: '#E5E7EB', sub: '#94A3B8', acc: '#A3E635', acc2: '#F43F5E', paper: '#161C2A', pink: '#E5E7EB', dark: ['#1A0610', '#2A0A18'], qbg: ['#A3E635', '#84CC16'], qink: '#0A0E16', display: 'Space Mono', dw: 700, dsize: 74, hook: 84, text: 'Inter', upper: false },
  // 12 The model that did not stop: a road at dusk, asphalt, safety orange and sign yellow
  road: { bg: ['#141518', '#2A2C31'], pattern: 'diag', pat: '#FFD60A', patOp: 0.05, ink: '#F5F5F5', sub: '#A1A1AA', acc: '#FF7A00', acc2: '#FFD60A', paper: '#F5F5F5', pink: '#141518', dark: ['#2B0900', '#4A1300'], qbg: ['#FFD60A', '#F5B800'], qink: '#141518', display: 'Barlow Condensed', dw: 800, dsize: 116, hook: 128, text: 'Barlow', tw: 600, upper: true },
  // 13 NASA hit by AI hackers: deep space, violet and a warm orange
  deepspace: { bg: ['#04061A', '#1C1250'], pattern: 'stars', pat: '#FFFFFF', patOp: 0.6, ink: '#EEF0FF', sub: '#9AA3D9', acc: '#9B8CFF', acc2: '#FF9F43', paper: '#151B44', pink: '#EEF0FF', dark: ['#000000', '#0A0620'], qbg: ['#9B8CFF', '#6A55F0'], qink: '#FFFFFF', display: 'Audiowide', dw: 400, dsize: 78, hook: 88, text: 'Inter', upper: false },
  // 14 AI found cracks in encryption: ice, white and deep navy, a cold blue
  ice: { bg: ['#F3F9FF', '#CFE5FF'], pattern: 'hex', pat: '#0B2545', patOp: 0.07, ink: '#0B2545', sub: '#476287', acc: '#2563EB', acc2: '#14B8C4', paper: '#FFFFFF', pink: '#0B2545', dark: ['#0B2545', '#13315C'], qbg: ['#0B2545', '#061630'], qink: '#CFE5FF', display: 'Instrument Serif', dw: 400, dsize: 104, hook: 116, text: 'Inter', upper: false },
  // 15 AI agents lost $281,200: a vault, black and gold, red for the money that left
  gold: { bg: ['#0D0A06', '#241A0A'], pattern: 'diamond', pat: '#F5C451', patOp: 0.06, ink: '#FFF4DA', sub: '#C2A96E', acc: '#F5C451', acc2: '#FF5A5F', paper: '#1E170B', pink: '#FFF4DA', dark: ['#2A0607', '#420A0C'], qbg: ['#F5C451', '#D9A22E'], qink: '#0D0A06', display: 'Alfa Slab One', dw: 400, dsize: 84, hook: 94, text: 'Inter', upper: false },
  // 07 (from 17 Dec) ChatGPT drives your computer: a violet night desk, amber for the AI's cursor, teal for you
  cockpit: { bg: ['#0E0726', '#2B1466'], pattern: 'dots', pat: '#C9B8FF', patOp: 0.08, ink: '#F5F0FF', sub: '#B9AEE0', acc: '#FF9F1C', acc2: '#2EE6C5', paper: '#1E1250', pink: '#F5F0FF', dark: ['#04020D', '#120A2E'], qbg: ['#FF9F1C', '#F27A0C'], qink: '#0E0726', display: 'Poppins', dw: 900, dsize: 84, hook: 94, text: 'Poppins', tw: 600, upper: false },
  // 08 (from 17 Dec) Copilot asks before it emails outside: a clear sky, office blue, coral for the outside world
  outbox: { bg: ['#EEF7FF', '#C6E3FF'], pattern: 'grid', pat: '#0B3A66', patOp: 0.06, ink: '#0B2540', sub: '#48627E', acc: '#0F6CBD', acc2: '#FF6B5E', paper: '#FFFFFF', pink: '#0B2540', dark: ['#0B2540', '#123A63'], qbg: ['#0F6CBD', '#0A4E8A'], qink: '#FFFFFF', display: 'Archivo Black', dw: 400, dsize: 80, hook: 90, text: 'Inter', upper: false },
  // 15 (from 17 Dec) WhatsApp must let AI agents in: deep teal night, chat green, a yellow for the order
  chatgreen: { bg: ['#03201B', '#0B4036'], pattern: 'bubbles', pat: '#25D366', patOp: 0.07, ink: '#E9FFF4', sub: '#8CC7B2', acc: '#25D366', acc2: '#FFD447', paper: '#0F2F29', pink: '#E9FFF4', dark: ['#1A0A0A', '#2E1010'], qbg: ['#25D366', '#1BA851'], qink: '#03201B', display: 'Alfa Slab One', dw: 400, dsize: 84, hook: 94, text: 'Inter', upper: false },
}

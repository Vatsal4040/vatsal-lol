/* ============================================================
   VATSAL.LOL PORTFOLIO — DATA (edit content here)
   Classic script (no ES modules) so the site also works from file://
   ============================================================ */
window.VL = window.VL || {};

// Colour grade — CSS custom properties in css/style.css are the single source of truth.
// Three.js + canvas art read them from here (fallbacks match the stylesheet).
(function () {
  var cs = null; try { cs = getComputedStyle(document.documentElement); } catch (e) {}
  function v(n, d) { var x = cs && cs.getPropertyValue(n); return (x && x.trim()) || d; }
  VL.theme = {
    bg: '#000000',
    text: v('--text', '#ECE8E1'), muted: v('--muted', '#85837E'), soft: v('--soft', '#A9A69F'),
    accent: v('--accent', '#3DBE8B'), clay: v('--clay', '#F2765A'), sand: v('--sand', '#F0A04B'),
    blue: v('--blue', '#4F9DF0'), rose: v('--rose', '#EA5F82')
  };
  VL.rgba = function (hex, a) { var n = parseInt(hex.replace('#', ''), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
})();

VL.config = {
  siteBase: 'https://vatsal.lol/',
  // Drop 8 compressed loops at assets/videos/<slug>.mp4 (720p, <2MB) and set this to true.
  // Videos only load over http(s) — on file:// the animated canvas screens are used instead.
  useVideos: false
};

/* FEATURED SCREENS — the first 10 entries of vatsal.lol's `homeOrder`.
   `path` is the section from sitemap.xml ('games' or 'pages'). To swap one, replace an entry:
   slug = folder name on vatsal.lol, title/tag = label on the 3D screen, color = accent of its screen.
   A slug with no custom animation falls back to a clean generic screen. */
VL.games = [
  { slug: 'space-expo',           path: 'games', title: 'Space Expo',           tag: 'Explore',   color: '#4F9DF0' },
  { slug: 'hunch',                path: 'games', title: 'Hunch',                tag: 'Intuition', color: '#F0A04B' },
  { slug: 'what-beats',           path: 'games', title: 'What Beats What?',     tag: 'Logic',     color: '#3DBE8B' },
  { slug: 'trust-issues',         path: 'games', title: 'Trust Issues',         tag: 'Platformer',color: '#F2765A' },
  { slug: 'vision',               path: 'pages', title: 'Vision',               tag: 'Simulator', color: '#EA5F82' },
  { slug: 'dimensions',           path: 'pages', title: 'Dimensions',           tag: 'WebGL',     color: '#4F9DF0' },
  { slug: 'balance',              path: 'games', title: 'Balance',              tag: 'Physics',   color: '#F0A04B' },
  { slug: 'memories',             path: 'pages', title: 'Memories',             tag: 'Ambient',   color: '#F2765A' },
  { slug: 'wordle',               path: 'games', title: 'Wordle',               tag: 'Word',      color: '#3DBE8B' },
  { slug: 'your-life-in-numbers', path: 'pages', title: 'Your Life in Numbers', tag: 'Story',     color: '#EA5F82' }
];
VL.gameUrl = function (g) { return VL.config.siteBase + (g.path || 'games') + '/' + g.slug + '/'; };

// 8 stops on the rotary dial (the 8th is "Next")
VL.milestones = [
  { year: '2018', short: '2018', title: 'I spent years understanding people.',
    text: 'Five years across accounting, data management, and operational support — where attention to detail and process thinking became second nature.' },
  { year: '2023', short: '2023', title: 'Then I started understanding products.',
    text: 'Started in customer support for Shopify merchants — chat, email, troubleshooting. First-hand exposure to how software actually fails and how people actually use it.' },
  { year: '2023', short: '2023', title: 'Shopcircle Apps. Every ticket taught me.',
    text: 'Three-plus years supporting merchants across time zones. Every confused user, every edge case — the unglamorous training ground for everything that came after.' },
  { year: '2024', short: '2024', title: 'Every bug report taught me something.',
    text: 'Wrote the escalation reports engineers actually wanted to read. Learned to think in reproduction steps, root causes, and fixes — the language of building, not just reporting.' },
  { year: '2024', short: '2024', title: 'Then I started building it.',
    text: 'Started fixing what I could see. HTML, CSS, JavaScript — taught through curiosity, sharpened through real escalations, shipped through repetition.' },
  { year: '2025', short: '2025', title: 'Then building got playful.',
    text: 'Took frontend skills somewhere fun. Built game logic, animation, and interaction systems from scratch — for curiosity first, then for real users.' },
  { year: '2026', short: '2026', title: 'VATSAL.LOL',
    text: 'An independent browser gaming platform — 40+ games and counting, built one evening session at a time.' },
  { year: 'Next', short: 'Next', title: 'Bigger worlds.',
    text: 'Hand-written WebGL, 3D browser games, and more ambitious builds. Still vanilla. Still one evening session at a time.' }
];

// Skill pills. cat = category (pill colour + legend filter), core = solid-filled pill, icon = key in VL.icons (js/icons.js),
// mono = letter badge when no official mark is bundled, desc = shown when a pill is tapped.
VL.skillCats = [
  { id: 'build',   label: 'Web Build',         color: VL.theme.accent },
  { id: 'game',    label: 'Game Dev',          color: VL.theme.clay },
  { id: 'support', label: 'SaaS & Support',    color: VL.theme.blue },
  { id: 'office',  label: 'Accounts & Office', color: VL.theme.sand },
  { id: 'people',  label: 'People & Process',  color: VL.theme.rose }
];
VL.skills = [
  { label: 'HTML5', cat: 'build', core: true, icon: 'html5', desc: 'Semantic, accessible markup — the base of every VATSAL.LOL page.' },
  { label: 'CSS3', cat: 'build', icon: 'css3', desc: 'Layout, animation and responsive polish, written by hand.' },
  { label: 'JavaScript', cat: 'build', core: true, icon: 'javascript', desc: 'Vanilla JS: game logic, state and render loops — no frameworks.' },
  { label: 'Canvas', cat: 'build', desc: '2D canvas for games, effects and the live screens in this scene.' },
  { label: 'Three.js / WebGL', cat: 'build', core: true, icon: 'threedotjs', desc: '3D scenes, raycasting and scroll-driven cameras — like this page.' },
  { label: 'UI / UX Polish', cat: 'build', desc: 'The last 10%: spacing, motion, states and feel.' },
  { label: 'Unity', cat: 'game', core: true, icon: 'unity', desc: 'Game prototyping and 2D/3D gameplay systems.' },
  { label: 'Unreal Engine', cat: 'game', icon: 'unrealengine', desc: 'Low-poly 3D worlds and third-person exploration prototypes.' },
  { label: 'Godot', cat: 'game', icon: 'godotengine', desc: 'Lightweight 2D games and quick game-jam builds.' },
  { label: 'Blender', cat: 'game', core: true, icon: 'blender', desc: 'Low-poly modelling and props for game scenes.' },
  { label: 'Game Logic', cat: 'game', desc: 'Rules, scoring, collisions and progression systems from scratch.' },
  { label: 'Shopify', cat: 'support', core: true, icon: 'shopify', desc: 'Years supporting merchants and apps across the Shopify ecosystem.' },
  { label: 'Slack', cat: 'support', icon: 'slack', desc: 'Day-to-day team and customer communication.' },
  { label: 'Freshchat', cat: 'support', mono: 'F', desc: 'Live chat support — fast, clear, human replies.' },
  { label: 'Jira', cat: 'support', core: true, icon: 'jira', desc: 'Raising and tracking bugs and escalations to engineering.' },
  { label: 'Confluence', cat: 'support', icon: 'confluence', desc: 'Knowledge-base articles and internal docs that cut repeat tickets.' },
  { label: 'Atlassian', cat: 'support', icon: 'atlassian', desc: 'The Atlassian suite for support-to-engineering workflows.' },
  { label: 'Loom', cat: 'support', icon: 'loom', desc: 'Screen recordings that show the problem instead of describing it.' },
  { label: 'HiBob', cat: 'support', mono: 'b', desc: 'HR and team tooling in a remote-first company.' },
  { label: 'Technical Escalation', cat: 'support', desc: 'Escalation reports engineers actually want to read.' },
  { label: 'Bug Reproduction', cat: 'support', desc: 'Minimal reproduction steps, expected vs actual, evidence attached.' },
  { label: 'Root Cause Analysis', cat: 'support', desc: 'Tracing symptoms back to the real cause, not the first guess.' },
  { label: 'Tally Prime', cat: 'office', core: true, mono: 'T', desc: 'Accounting and bookkeeping background before tech.' },
  { label: 'Excel', cat: 'office', mono: 'X', desc: 'Data clean-up, formulas and reports.' },
  { label: 'Word', cat: 'office', mono: 'W', desc: 'Documents, SOPs and clear written communication.' },
  { label: 'Google Sheets', cat: 'office', icon: 'googlesheets', desc: 'Shared trackers and quick dashboards.' },
  { label: 'Customer Success', cat: 'people', desc: 'Turning a one-off fix into a merchant who stays.' },
  { label: 'Remote Work', cat: 'people', desc: 'Async-first, self-directed, comfortable across time zones.' },
  { label: 'Problem Solving', cat: 'people', desc: 'Break it down, test the smallest thing, ship the fix.' }
];

// Colour per section — 60% pure black, 30% a dark shade of the accent (panels, grid, lines), 10% the bright accent itself.
VL.palette = [
  '#3DBE8B',  // portal   emerald
  '#4F9DF0',  // journey  azure
  '#F2765A',  // screens  coral
  '#2FC3BD',  // stack    teal
  '#EA5F82',  // reel     raspberry
  '#A6CF4A',  // resume   lime
  '#F0A04B'   // connect  tangerine
];

// Showreel: YouTube Shorts (ids from the URLs). Edit titles here.
VL.reel = [
  { id: 've_2YJzcCbw', title: 'ORBIT Short 01', tag: 'SHORT 01' },
  { id: '32PJTajHg3k', title: 'ORBIT Short 02', tag: 'SHORT 02' }
];

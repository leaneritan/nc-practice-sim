import { generalTolerance, plateFinishes, plateMaterials, toleranceTable } from './drills';
import type { CodeId, DrillId, Question } from './drills';

/** Numbers in questions: real minus sign, no trailing zeros. */
export const fmt = (n: number) => String(Number(n.toFixed(3))).replace('-', '−');

export interface DrillText {
  title: string; lesson: string; intro: string;
  prompt: (q: Question) => string;
  field: (q: Question, id: string) => string;
  explain: (q: Question) => string;
  /** Text for a choice when it depends on the question (G/M codes); otherwise the shared choice text is used. */
  choice?: (q: Question, id: string) => string;
  /** Words for a scale picture (screen readers), for questions that show one. */
  picture?: (q: Question) => string;
}
/** Questions that show a caliper or micrometer picture instead of describing the scale in words. */
export const hasPicture = (q: Question) => q.drill === 'drawing' || (q.drill === 'measure' && (q.variant === 'caliper' || q.variant === 'micrometer'));
type Choices = Record<'+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z' | 'deep' | 'shallow' | 'larger' | 'smaller' | 'max' | 'min' | 'pass' | 'fail'
  | 'diameter' | 'radius' | 'chamfer' | 'thread' | 'drill' | 'counterbore', string>;
const cls = (q: Question) => (['f', 'm', 'c', 'v'] as const)[q.p.c!]!;
const marks = ['φ20', 'R5', 'C0.5', 'M6', '6キリ', '11ザグリ深さ6.5'];
const codeEn: Record<CodeId, string> = {
  G00: 'Rapid positioning', G01: 'Straight-line cutting feed', G02: 'Arc, clockwise', G03: 'Arc, counter-clockwise', G17: 'XY plane',
  G28: 'Return to machine home (reference point)', G40: 'Cutter radius compensation off', G41: 'Cutter radius compensation, left', G42: 'Cutter radius compensation, right',
  G43: 'Tool length offset on (with H)', G49: 'Tool length offset off', G54: 'Work coordinate system 1', G80: 'Cancel canned cycle', G81: 'Drilling cycle',
  G82: 'Drilling with a pause at the bottom (spot, counterbore)', G83: 'Peck drilling (deep holes)', G84: 'Tapping cycle', G90: 'Absolute positions', G91: 'Incremental moves',
  G94: 'Feed per minute (mm/min)', M00: 'Program stop', M01: 'Optional stop', M03: 'Spindle on, clockwise', M04: 'Spindle on, counter-clockwise', M05: 'Spindle stop',
  M06: 'Tool change', M08: 'Coolant on', M09: 'Coolant off', M30: 'Program end and rewind',
};
const codeJa: Record<CodeId, string> = {
  G00: '早送り位置決め', G01: '直線補間（切削送り）', G02: '円弧補間（時計回り）', G03: '円弧補間（反時計回り）', G17: 'XY平面選択',
  G28: '原点復帰（機械原点へ戻る）', G40: '工具径補正キャンセル', G41: '工具径補正（左）', G42: '工具径補正（右）',
  G43: '工具長補正（Hで指定）', G49: '工具長補正キャンセル', G54: 'ワーク座標系1', G80: '固定サイクルキャンセル', G81: 'ドリルサイクル',
  G82: '穴底で一時停止するドリルサイクル（スポット・座ぐり）', G83: '深穴あけサイクル（ペック）', G84: 'タッピングサイクル', G90: '絶対値指令', G91: '増分値指令',
  G94: '毎分送り（mm/min）', M00: 'プログラムストップ', M01: 'オプショナルストップ', M03: '主軸正転', M04: '主軸逆転', M05: '主軸停止',
  M06: '工具交換', M08: 'クーラントON', M09: 'クーラントOFF', M30: 'プログラム終了・頭出し',
};


const tol = (q: Question, size: number) => generalTolerance(size, q.p.cls ? 'm' : 'f')!;
const clsName = (q: Question) => (q.p.cls ? 'm' : 'f');
const tableDirEn = ['to the left', 'to the right', 'toward you', 'away from you'];
const headDirEn = ['up', 'down', 'toward the back (away from you)', 'toward you'];
const goalEn = ['move the tool up, away from the top of the part', 'move the tool down, toward the top of the part', 'move the tool to the right relative to the part', 'move the tool toward the back of the part'];

const en: Record<DrillId, DrillText> = {
  axes: {
    title: 'Axes and directions', lesson: '1.4',
    intro: 'Program coordinates always describe the tool moving relative to the part. When the table moves, the tool moves the opposite way relative to the part.',
    prompt: q => q.variant === 'table' ? `The table moves ${tableDirEn[q.p.dir!]}. Relative to the part, which way does the tool move?`
      : q.variant === 'head' ? `The spindle head moves ${headDirEn[q.p.dir!]}. Which axis direction is that?`
      : `You want to ${goalEn[q.p.goal!]}. Which jog key do you press?`,
    field: () => '',
    explain: q => q.variant === 'table' ? 'The tool stands still, so relative to the part it moves the opposite way to the table: table left = tool right = +X; table toward you = tool toward the back = +Y.'
      : q.variant === 'head' ? '+Z is up, away from the part. +Y is toward the back of the machine, away from the operator.'
      : 'Think of the tool moving over a still part: +Z up, −Z down toward the part, +X right, +Y toward the back. Before pressing −Z near the part, slow down with HANDLE.',
  },
  zeros: {
    title: 'Machine zero and work zero', lesson: '1.5',
    intro: 'In this simulator, machine X = G54 X + work X, machine Y = G54 Y + work Y, and with G43 H the machine Z = G54 Z + work Z + tool length. G54 is the machine position of the work zero.',
    prompt: q => q.variant === 'toMachine' ? `G54 is X${fmt(q.p.gx!)} Y${fmt(q.p.gy!)}. The tool is at work X${fmt(q.p.x!)} Y${fmt(q.p.y!)}. What do the machine coordinates show?`
      : q.variant === 'toWork' ? `G54 is X${fmt(q.p.gx!)} Y${fmt(q.p.gy!)}. POSITION shows machine X${fmt(q.p.mx!)} Y${fmt(q.p.my!)}. Where is the tool in work coordinates?`
      : q.variant === 'zWithLength' ? `G54 Z is ${fmt(q.p.gz!)} and H1 is ${fmt(q.p.h!)} mm. The program says G43 H1 Z${fmt(q.p.z!)}. What is the machine Z?`
      : `G54 is X${fmt(q.p.gx!)} Y${fmt(q.p.gy!)} at the front-left corner of a ${q.p.w} × ${q.p.d} mm block. You move the work zero to the centre of the block. What are the new G54 X and Y?`,
    field: (_q, id) => ({ x: 'X', y: 'Y', z: 'Z' } as Record<string, string>)[id] ?? id,
    explain: q => q.variant === 'toMachine' ? `Machine = G54 + work: X ${fmt(q.p.gx!)} + ${fmt(q.p.x!)} = ${fmt(q.p.gx! + q.p.x!)}, Y ${fmt(q.p.gy!)} + ${fmt(q.p.y!)} = ${fmt(q.p.gy! + q.p.y!)}.`
      : q.variant === 'toWork' ? `Work = machine − G54: X ${fmt(q.p.mx!)} − (${fmt(q.p.gx!)}) = ${fmt(q.p.mx! - q.p.gx!)}, Y ${fmt(q.p.my!)} − (${fmt(q.p.gy!)}) = ${fmt(q.p.my! - q.p.gy!)}.`
      : q.variant === 'zWithLength' ? `Z ${fmt(q.p.gz!)} + ${fmt(q.p.z!)} + ${fmt(q.p.h!)} = ${fmt(q.p.gz! + q.p.z! + q.p.h!)}. The spindle sits one tool length above the tip.`
      : `The centre is half the block away: X ${fmt(q.p.gx!)} + ${fmt(q.p.w! / 2)} = ${fmt(q.p.gx! + q.p.w! / 2)}, Y ${fmt(q.p.gy!)} + ${fmt(q.p.d! / 2)} = ${fmt(q.p.gy! + q.p.d! / 2)}. The program must then use coordinates from the centre.`,
  },
  offsets: {
    title: 'Tool length and wear offsets', lesson: '1.6',
    intro: 'The control places the tool tip using the stored tool length. If the real tool differs, every Z move is wrong by the difference. Most crashes come from setup data like this, not from the program.',
    prompt: q => q.variant === 'longer' ? `Tool ${q.p.tool} is really ${fmt(q.p.d!)} mm longer than the length stored in TOOL DATA. Does it cut too deep or too shallow, and by how much?`
      : q.variant === 'shorter' ? `Tool ${q.p.tool} is really ${fmt(q.p.d!)} mm shorter than the length stored in TOOL DATA. Does it cut too deep or too shallow, and by how much?`
      : q.variant === 'wrongH' ? `Tool ${q.p.tool} (length ${q.p.real} mm) is in the spindle, but the program says G43 H${q.p.other}, and H${q.p.other} is ${q.p.stored} mm. What happens, and by how much?`
      : `With tool ${q.p.tool}, you measure a pocket ${fmt(q.p.d!)} mm too ${q.p.deep ? 'deep' : 'shallow'}. To correct it, should the stored tool length (wear) get larger or smaller, and by how much?`,
    field: (q, id) => id === 'change' ? 'Change (mm)' : q.variant === 'wear' ? id : 'Error (mm)',
    explain: q => q.variant === 'longer' ? `The tip sits ${fmt(q.p.d!)} mm lower than the control thinks, so it cuts ${fmt(q.p.d!)} mm too deep.`
      : q.variant === 'shorter' ? `The tip sits ${fmt(q.p.d!)} mm higher than the control thinks, so it cuts ${fmt(q.p.d!)} mm too shallow (or in the air).`
      : q.variant === 'wrongH' ? (q.p.real! > q.p.stored! ? `The real tool is ${fmt(q.p.real! - q.p.stored!)} mm longer than H${q.p.other}, so it goes ${fmt(q.p.real! - q.p.stored!)} mm too deep: a crash into the part. Always check that H matches T.` : `The real tool is ${fmt(q.p.stored! - q.p.real!)} mm shorter than H${q.p.other}, so it stays ${fmt(q.p.stored! - q.p.real!)} mm too high and cuts air. Always check that H matches T.`)
      : q.p.deep ? `Too deep means the tip must go up. A larger stored length makes the control lift the spindle, so add ${fmt(q.p.d!)} mm. Sign rules differ between controls: follow the shop's sheet.` : `Too shallow means the tip must go down. A smaller stored length makes the control lower the spindle, so subtract ${fmt(q.p.d!)} mm. Sign rules differ between controls: follow the shop's sheet.`,
  },
  absinc: {
    title: 'G90, G91, decimal points and microns', lesson: '1.7',
    intro: 'G90 (absolute): every position is measured from work zero. G91 (incremental): every move is measured from where the tool is now. With strict decimal input, X25 means 0.025 mm and X25. means 25 mm. 1 µm = 0.001 mm.',
    prompt: q => q.variant === 'write' ? `The tool is at X${fmt(q.p.x0!)} Y${fmt(q.p.y0!)}. Write the move to X${fmt(q.p.x1!)} Y${fmt(q.p.y1!)} in G90 and in G91.`
      : q.variant === 'where' ? `The tool is at X${fmt(q.p.x0!)} Y${fmt(q.p.y0!)} (absolute). The next block is G91 X${fmt(q.p.dx!)}. Y${fmt(q.p.dy!)}. Where is the tool now, in absolute coordinates?`
      : q.variant === 'decimal' ? `Strict decimal input is on. How far in mm is X${q.p.n}${q.p.point ? '.' : ''}?`
      : `How many µm (microns) is ${fmt(q.p.value!)} mm?`,
    field: (_q, id) => ({ ax: 'G90 X', ay: 'G90 Y', ix: 'G91 X', iy: 'G91 Y', x: 'X', y: 'Y', mm: 'mm', um: 'µm' } as Record<string, string>)[id] ?? id,
    explain: q => q.variant === 'write' ? `G90 X${fmt(q.p.x1!)}. Y${fmt(q.p.y1!)}. — G91 X${fmt(q.p.x1! - q.p.x0!)}. Y${fmt(q.p.y1! - q.p.y0!)}. (end minus start). Switch back to G90 after G91 moves.`
      : q.variant === 'where' ? `Add the moves to the start: X ${fmt(q.p.x0!)} + (${fmt(q.p.dx!)}) = ${fmt(q.p.x0! + q.p.dx!)}, Y ${fmt(q.p.y0!)} + (${fmt(q.p.dy!)}) = ${fmt(q.p.y0! + q.p.dy!)}.`
      : q.variant === 'decimal' ? (q.p.point ? `With the point, the number is in mm: ${q.p.n} mm.` : `Without the point the control counts in 0.001 mm: ${q.p.n} × 0.001 = ${fmt(q.p.n! / 1000)} mm. A missing point is a classic crash or scrap cause.`)
      : `1 mm = 1000 µm, so ${fmt(q.p.value!)} mm = ${fmt(q.p.value! * 1000)} µm. The shop works at 0.01 mm (10 µm) and finer.`,
  },
  measure: {
    title: 'Reading a caliper and a micrometer', lesson: '1.8–1.9',
    intro: 'Caliper (0.05 mm): main scale + the vernier line that lines up × 0.05. Micrometer (0.01 mm): sleeve mm + 0.5 if the half line shows + thimble × 0.01. Use the ratchet on a micrometer.',
    prompt: q => q.variant === 'caliper' ? 'Read the 0.05 mm caliper in the picture. Main-scale numbers are centimetres (3 = 30 mm). Scroll the picture sideways if it does not fit.'
      : q.variant === 'micrometer' ? 'Read the 0.01 mm micrometer in the picture: sleeve millimetres above the line, half millimetres below it, thimble on the right.'
      : `You measure ${['an inside diameter (bore)', 'a groove width', 'a depth'][q.p.what!]} with a caliper while rocking it slightly. Which reading do you keep?`,
    field: () => 'mm',
    explain: q => q.variant === 'caliper' ? `The vernier zero is just past ${q.p.main} mm, and vernier line ${q.p.line} lines up (that is ${fmt(q.p.line! / 2)} on the vernier's tenths numbers). ${q.p.main} + ${q.p.line} × 0.05 = ${fmt(q.p.main! + q.p.line! * 0.05)} mm. Read the vernier straight on to avoid parallax.`
      : q.variant === 'micrometer' ? `The sleeve shows ${q.p.sleeve} mm${q.p.half ? ' and the half line' : ' and no half line'}; the thimble line on the sleeve line is ${q.p.thimble}. ${q.p.sleeve}${q.p.half ? ' + 0.5' : ''} + ${q.p.thimble} × 0.01 = ${fmt(q.p.sleeve! + q.p.half! * 0.5 + q.p.thimble! * 0.01)} mm. Check zero first and hold the frame by the insulator.`
      : q.p.what === 0 ? 'For a bore, the largest reading is the true diameter; any tilt makes it read smaller.' : 'For a groove width or a depth, the smallest reading is the true size; any tilt makes it read larger.',
    picture: q => q.variant === 'caliper' ? `Caliper: the vernier zero is just past ${q.p.main} mm on the main scale, and vernier line ${q.p.line} (of 20) lines up with a main-scale line.`
      : `Micrometer: the sleeve shows ${q.p.sleeve} mm, the half-millimetre line is ${q.p.half ? 'visible' : 'not visible'}, and the thimble reads ${q.p.thimble}.`,
  },
  thermal: {
    title: 'Growth with temperature', lesson: '1.10',
    intro: 'Parts are measured at 20 °C. Growth = length × α × temperature difference. α is about 23 × 10⁻⁶ per °C for aluminium and about 11.5 × 10⁻⁶ for steel (approximate values).',
    prompt: q => `A ${q.p.length} mm ${q.variant === 'steel' ? 'steel' : 'aluminium'} part is ${q.p.delta} °C warmer than 20 °C. About how much longer is it, in mm?`,
    field: () => 'mm',
    explain: q => `${q.p.length} × ${q.variant === 'steel' ? '11.5' : '23'} × 10⁻⁶ × ${q.p.delta} ≈ ${fmt(q.p.length! * (q.variant === 'steel' ? 11.5e-6 : 23e-6) * q.p.delta!)} mm. A warm long part can look out of tolerance.`,
  },
  speeds: {
    title: 'Speeds and feeds', lesson: '1.11',
    intro: 'n = vc × 1000 ÷ (π × D). vc = π × D × n ÷ 1000. Table feed vf = fz × flutes × n. A Mazatrol FR is mm per revolution, so F (mm/min) = n × FR. A G84 tap: F = S × pitch. Answers within 2% count. A real example from an OSG catalogue: a Ø10 carbide 3-flute end mill in A5052 at vc 200 m/min and fz 0.08 mm turns at about 6370 min⁻¹ and feeds about 1530 mm/min.',
    prompt: q => q.variant === 'rpm' ? `Cutting speed ${q.p.vc} m/min with a Ø${q.p.d} mm tool. What spindle speed n (min⁻¹)?`
      : q.variant === 'vc' ? `A Ø${q.p.d} mm tool turns at ${q.p.n} min⁻¹. What is the cutting speed vc (m/min)?`
      : q.variant === 'feed' ? `An end mill with ${q.p.z} flutes at ${q.p.n} min⁻¹, feed per tooth ${fmt(q.p.fz!)} mm. What table feed vf (mm/min)?`
      : q.variant === 'mazatrol' ? `A Mazatrol tool sequence has FR ${fmt(q.p.fr!)} (mm/rev) at ${q.p.n} min⁻¹. What F (mm/min) appears in View as G-code?`
      : `You tap M${q.p.size} (pitch ${fmt(q.p.pitch!)} mm) with G84 at S${q.p.s}. What F (mm/min)?`,
    field: q => ({ rpm: 'n (min⁻¹)', vc: 'vc (m/min)', feed: 'vf (mm/min)', mazatrol: 'F (mm/min)', tap: 'F (mm/min)' } as Record<string, string>)[q.variant]!,
    explain: q => q.variant === 'rpm' ? `${q.p.vc} × 1000 ÷ (π × ${q.p.d}) ≈ ${Math.round(q.p.vc! * 1000 / (Math.PI * q.p.d!))} min⁻¹.`
      : q.variant === 'vc' ? `π × ${q.p.d} × ${q.p.n} ÷ 1000 ≈ ${Math.round(Math.PI * q.p.d! * q.p.n! / 1000)} m/min.`
      : q.variant === 'feed' ? `${fmt(q.p.fz!)} × ${q.p.z} × ${q.p.n} = ${fmt(q.p.fz! * q.p.z! * q.p.n!)} mm/min.`
      : q.variant === 'mazatrol' ? `${q.p.n} × ${fmt(q.p.fr!)} = ${fmt(q.p.n! * q.p.fr!)} mm/min. The control turns feed per revolution into feed per minute.`
      : `${q.p.s} × ${fmt(q.p.pitch!)} = ${fmt(q.p.s! * q.p.pitch!)} mm/min. One turn = one pitch, or the tap breaks or strips the thread.`,
  },
  codes: {
    title: 'G and M codes', lesson: '1.12',
    intro: 'Learn the core codes until you can say them without thinking. Meanings are for Fanuc-style EIA/ISO controls, as in this simulator.',
    prompt: q => q.variant === 'meaning' ? `What does ${q.correct} do?` : `Which code means: “${codeEn[q.correct as CodeId]}”?`,
    field: () => '',
    choice: (q, id) => q.variant === 'meaning' ? codeEn[id as CodeId] : id,
    explain: q => `${q.correct}: ${codeEn[q.correct as CodeId]}.`,
  },
  tolerance: {
    title: 'General tolerances and drawing marks', lesson: '1.13',
    intro: 'A size with no tolerance uses the general tolerance named on the drawing (JIS B 0405, same as ISO 2768-1). Class m for 6–30 mm is ±0.2, for 30–120 mm ±0.3. Ranges include their upper limit: 30 belongs to "over 6 up to 30".',
    prompt: q => q.variant === 'notation' ? `On a Japanese drawing, what does “${marks[q.p.mark!]}” mean?`
      : q.variant === 'range' ? `A ${q.p.size} mm size has no tolerance written. The drawing says JIS B 0405-${cls(q)}. What are the smallest and largest acceptable sizes?`
      : q.variant === 'plusminus' ? `JIS B 0405 class ${cls(q)}: what is the ± tolerance for a ${q.p.size} mm size?`
      : `A ${q.p.size} mm size, general tolerance class ${cls(q)}. You measure ${fmt(q.p.measured!)} mm. Pass or fail?`,
    field: (_q, id) => ({ min: 'Smallest (mm)', max: 'Largest (mm)', plus: '± (mm)' } as Record<string, string>)[id] ?? id,
    explain: q => q.variant === 'notation' ? ['φ20 is a 20 mm diameter.', 'R5 is a 5 mm radius.', 'C0.5 is a 0.5 mm × 45° chamfer.', 'M6 is a metric thread, 6 mm, coarse pitch 1.0 unless written.', '6キリ (roku kiri) is a Ø6 drilled hole, through.', '11ザグリ深さ6.5 is a Ø11 counterbore, 6.5 mm deep.'][q.p.mark!]!
      : `Class ${cls(q)} at ${q.p.size} mm is ±${fmt(toleranceTable[cls(q)][[3, 6, 30, 120, 400, 1000, 2000, 4000].findIndex(l => q.p.size! <= l)]!)} mm` + (q.variant === 'judge' ? `, so ${fmt(q.p.measured!)} is ${q.correct === 'pass' ? 'inside: pass' : 'outside: fail'}.` : '.') + ' Confirm the class in the title block of each drawing.',
  },
  drawing: {
    title: 'Reading a whole drawing', lesson: '1.13',
    intro: 'A made-up practice plate in Japanese drawing style: title block, general tolerance, hole notes, a fit and one tight size. Read the drawing, then answer. A new plate every question.',
    prompt: q => ({
      material: 'What material is the part?',
      finish: 'What does the surface treatment (表面処理 hyōmen shori) box ask for?',
      length: `The ${q.p.L} mm length has no tolerance written. What are the smallest and largest acceptable sizes?`,
      thickness: `The ${q.p.T} mm thickness has no tolerance written. What are the smallest and largest acceptable sizes?`,
      pitch: `What are the smallest and largest acceptable distances between the two Ø8 holes?`,
      fit: 'The two reamed holes say φ8H7. What are the smallest and largest acceptable hole diameters?',
      counterbore: 'Read the note “4-6.6キリ 11ザグリ深さ6.5”. Drill diameter, counterbore diameter and counterbore depth?',
      count: 'How many holes does the plate have in total, of every kind?',
      spacing: 'How far apart are the counterbored holes centre to centre, in X and in Y?',
      projection: 'Which projection does the title block symbol show?',
    } as Record<string, string>)[q.variant]!,
    field: (_q, id) => ({ min: 'Smallest (mm)', max: 'Largest (mm)', drill: 'Drill Ø (mm)', dia: 'Counterbore Ø (mm)', depth: 'Depth (mm)', holes: 'Holes', x: 'X pitch (mm)', y: 'Y pitch (mm)' } as Record<string, string>)[id] ?? id,
    choice: (_q, id) => ({ A5052: 'A5052 (aluminium)', A6061: 'A6061 (aluminium)', S45C: 'S45C (carbon steel)', SUS304: 'SUS304 (stainless)',
      clear: 'Clear anodizing (白アルマイト), done by an outside shop', black: 'Black anodizing (黒アルマイト), done by an outside shop', paint: 'Painting', none: 'Nothing, leave it as machined',
      third: 'Third-angle projection (第三角法 daisan kakuhō)', first: 'First-angle projection (第一角法 daiichi kakuhō)' } as Record<string, string>)[id] ?? id,
    explain: q => ({
      material: `The title block says ${plateMaterials[q.p.material!]}. Check the material box before you order stock, and ask for the mill sheet (ミルシート) if the customer wants one.`,
      finish: `${plateFinishes[q.p.finish!]} is ${q.p.finish ? 'black' : 'clear'} anodizing, an oxide film made by an outside shop (外注 gaichū). It grows the part slightly, so fits like H7 are usually agreed with the customer.`,
      length: `General tolerance JIS B 0405-${clsName(q)}: ${q.p.L} mm is ±${fmt(tol(q, q.p.L!))}, so ${fmt(q.p.L! - tol(q, q.p.L!))} to ${fmt(q.p.L! + tol(q, q.p.L!))} mm.`,
      thickness: `General tolerance JIS B 0405-${clsName(q)}: ${q.p.T} mm is in the "over 6 up to 30" range, ±${fmt(tol(q, q.p.T!))}, so ${fmt(q.p.T! - tol(q, q.p.T!))} to ${fmt(q.p.T! + tol(q, q.p.T!))} mm.`,
      pitch: `A written tolerance beats the general one: ${q.p.P}±0.02 means ${fmt(q.p.P! - 0.02)} to ${fmt(q.p.P! + 0.02)} mm. Sizes like this are why the two holes are reamed in one setup.`,
      fit: 'H7 for a hole over 6 up to 10 mm is +0.015 / 0, so 8.000 to 8.015 mm. The hole is drilled under size and finished with an 8 mm H7 reamer; check it with a pin gauge.',
      counterbore: '4- means four holes. 6.6キリ is a Ø6.6 drilled hole (through), and 11ザグリ深さ6.5 is a Ø11 counterbore 6.5 mm deep: the standard hole for an M6 socket head screw.',
      count: `4 counterbored holes + 2 reamed holes + ${q.p.k} M5 tapped holes = ${6 + q.p.k!}. Count every note's "n-" before you quote or program.`,
      spacing: `The holes are 10 mm in from each edge: X ${q.p.L} − 20 = ${q.p.L! - 20} mm, Y ${q.p.W} − 20 = ${q.p.W! - 20} mm.`,
      projection: 'JIS drawings use third-angle projection (JIS B 0001): the top view sits above the front view. In the symbol the cone narrows toward the circles.',
    } as Record<string, string>)[q.variant]!,
    picture: q => `Drawing of a practice plate ${q.p.L} × ${q.p.W} × ${q.p.T} mm. Notes: 4-6.6キリ 11ザグリ深さ6.5 at the corners, 10 mm from each edge; 2-φ8H7 reamed through on the centre line, ${q.p.P}±0.02 apart; ${q.p.k}-M5 through. Title block: material ${plateMaterials[q.p.material!]}, surface treatment ${plateFinishes[q.p.finish!]}, general tolerance JIS B 0405-${clsName(q)}, unit mm, third-angle symbol. Unspecified corners C0.5.`,
  },
};

const tableDirJa = ['左', '右', '手前', '奥'];
const headDirJa = ['上', '下', '奥（作業者から離れる方向）', '手前'];
const goalJa = ['工具を上げて部品の上面から離す', '工具を下げて部品の上面に近づける', '部品に対して工具を右へ動かす', '部品に対して工具を奥へ動かす'];
const ja: Record<DrillId, DrillText> = {
  axes: {
    title: '軸（jiku）と方向', lesson: '1.4',
    intro: 'プログラムの座標は、いつも「部品に対して工具がどう動くか」を表します。テーブルが動くとき、部品から見た工具はその逆へ動きます。',
    prompt: q => q.variant === 'table' ? `テーブルが${tableDirJa[q.p.dir!]}へ動きました。部品から見て、工具はどちらへ動きましたか。`
      : q.variant === 'head' ? `主軸頭（shujikutō）が${headDirJa[q.p.dir!]}へ動きました。どの軸のどの向きですか。`
      : `${goalJa[q.p.goal!]}には、どのジョグキーを押しますか。`,
    field: () => '',
    explain: q => q.variant === 'table' ? '工具は止まっているので、部品から見るとテーブルと逆に動きます。テーブル左＝工具右＝＋X、テーブル手前＝工具奥＝＋Y。'
      : q.variant === 'head' ? '＋Zは上（部品から離れる）、＋Yは機械の奥（作業者から離れる方向）です。'
      : '止まった部品の上を工具が動くと考えます。＋Zは上、−Zは部品へ下がる、＋Xは右、＋Yは奥。部品の近くで−Zを押す前に、HANDLEで速度を落とします。',
  },
  zeros: {
    title: '機械原点（kikai genten）とワーク原点（wāku genten）', lesson: '1.5',
    intro: 'このシミュレーターでは、機械X＝G54 X＋ワークX、機械Y＝G54 Y＋ワークY、G43 Hを使うと機械Z＝G54 Z＋ワークZ＋工具長です。G54はワーク原点の機械座標です。',
    prompt: q => q.variant === 'toMachine' ? `G54はX${fmt(q.p.gx!)} Y${fmt(q.p.gy!)}です。工具はワーク座標X${fmt(q.p.x!)} Y${fmt(q.p.y!)}にあります。機械座標はいくつですか。`
      : q.variant === 'toWork' ? `G54はX${fmt(q.p.gx!)} Y${fmt(q.p.gy!)}です。POSITIONの機械位置はX${fmt(q.p.mx!)} Y${fmt(q.p.my!)}です。ワーク座標ではどこですか。`
      : q.variant === 'zWithLength' ? `G54 Zは${fmt(q.p.gz!)}、H1は${fmt(q.p.h!)} mmです。プログラムはG43 H1 Z${fmt(q.p.z!)}。機械Zはいくつですか。`
      : `G54はX${fmt(q.p.gx!)} Y${fmt(q.p.gy!)}で、${q.p.w}×${q.p.d} mmのブロックの左手前の角です。ワーク原点をブロックの中心へ移します。新しいG54のXとYは？`,
    field: (_q, id) => ({ x: 'X', y: 'Y', z: 'Z' } as Record<string, string>)[id] ?? id,
    explain: q => q.variant === 'toMachine' ? `機械＝G54＋ワーク：X ${fmt(q.p.gx!)}＋${fmt(q.p.x!)}＝${fmt(q.p.gx! + q.p.x!)}、Y ${fmt(q.p.gy!)}＋${fmt(q.p.y!)}＝${fmt(q.p.gy! + q.p.y!)}。`
      : q.variant === 'toWork' ? `ワーク＝機械−G54：X ${fmt(q.p.mx!)}−(${fmt(q.p.gx!)})＝${fmt(q.p.mx! - q.p.gx!)}、Y ${fmt(q.p.my!)}−(${fmt(q.p.gy!)})＝${fmt(q.p.my! - q.p.gy!)}。`
      : q.variant === 'zWithLength' ? `Z ${fmt(q.p.gz!)}＋${fmt(q.p.z!)}＋${fmt(q.p.h!)}＝${fmt(q.p.gz! + q.p.z! + q.p.h!)}。主軸は刃先より工具長の分だけ上にあります。`
      : `中心はブロックの半分の位置：X ${fmt(q.p.gx!)}＋${fmt(q.p.w! / 2)}＝${fmt(q.p.gx! + q.p.w! / 2)}、Y ${fmt(q.p.gy!)}＋${fmt(q.p.d! / 2)}＝${fmt(q.p.gy! + q.p.d! / 2)}。その後のプログラムは中心からの座標で書きます。`,
  },
  offsets: {
    title: '工具長補正（kōguchō hosei）と摩耗補正（mamō hosei）', lesson: '1.6',
    intro: '制御装置は、登録された工具長を使って刃先の位置を決めます。実際の工具が違えば、すべてのZ移動がその差だけずれます。衝突の多くはプログラムではなく、このような段取りデータが原因です。',
    prompt: q => q.variant === 'longer' ? `T${q.p.tool}の実際の長さは、TOOL DATAの登録値より${fmt(q.p.d!)} mm長いです。深く削りすぎますか、浅すぎますか。何mmですか。`
      : q.variant === 'shorter' ? `T${q.p.tool}の実際の長さは、TOOL DATAの登録値より${fmt(q.p.d!)} mm短いです。深く削りすぎますか、浅すぎますか。何mmですか。`
      : q.variant === 'wrongH' ? `主軸にはT${q.p.tool}（長さ${q.p.real} mm）が付いていますが、プログラムはG43 H${q.p.other}で、H${q.p.other}は${q.p.stored} mmです。何が起きますか。何mmですか。`
      : `T${q.p.tool}で削ったポケットを測ると、${fmt(q.p.d!)} mm${q.p.deep ? '深すぎ' : '浅すぎ'}ました。直すには、登録工具長（摩耗補正）を大きくしますか、小さくしますか。何mmですか。`,
    field: (q, id) => id === 'change' ? '変える量（mm）' : q.variant === 'wear' ? id : 'ずれ（mm）',
    explain: q => q.variant === 'longer' ? `刃先は制御装置の考えより${fmt(q.p.d!)} mm低いので、${fmt(q.p.d!)} mm深く削ります。`
      : q.variant === 'shorter' ? `刃先は制御装置の考えより${fmt(q.p.d!)} mm高いので、${fmt(q.p.d!)} mm浅く削ります（空振りすることも）。`
      : q.variant === 'wrongH' ? (q.p.real! > q.p.stored! ? `実際の工具はH${q.p.other}より${fmt(q.p.real! - q.p.stored!)} mm長いので、${fmt(q.p.real! - q.p.stored!)} mm深く入り、部品に衝突します。HとTが合っているか必ず確認します。` : `実際の工具はH${q.p.other}より${fmt(q.p.stored! - q.p.real!)} mm短いので、${fmt(q.p.stored! - q.p.real!)} mm高いまま空を切ります。HとTが合っているか必ず確認します。`)
      : q.p.deep ? `深すぎるときは刃先を上げます。登録工具長を大きくすると主軸が上がるので、${fmt(q.p.d!)} mm足します。符号の決まりは制御装置で違うので、職場の手順書に従います。` : `浅すぎるときは刃先を下げます。登録工具長を小さくすると主軸が下がるので、${fmt(q.p.d!)} mm引きます。符号の決まりは制御装置で違うので、職場の手順書に従います。`,
  },
  absinc: {
    title: 'G90・G91・小数点・ミクロン', lesson: '1.7',
    intro: 'G90（絶対値指令）：すべての位置をワーク原点から測ります。G91（増分値指令）：今いる位置からの移動量です。厳密な小数点入力では、X25は0.025 mm、X25.は25 mmです。1 µm＝0.001 mm。',
    prompt: q => q.variant === 'write' ? `工具はX${fmt(q.p.x0!)} Y${fmt(q.p.y0!)}にあります。X${fmt(q.p.x1!)} Y${fmt(q.p.y1!)}への移動を、G90とG91で書きましょう。`
      : q.variant === 'where' ? `工具はX${fmt(q.p.x0!)} Y${fmt(q.p.y0!)}（絶対値）にあります。次のブロックはG91 X${fmt(q.p.dx!)}. Y${fmt(q.p.dy!)}.です。今の位置を絶対値で答えましょう。`
      : q.variant === 'decimal' ? `厳密な小数点入力がONです。X${q.p.n}${q.p.point ? '.' : ''}は何mmですか。`
      : `${fmt(q.p.value!)} mmは何µm（ミクロン）ですか。`,
    field: (_q, id) => ({ ax: 'G90 X', ay: 'G90 Y', ix: 'G91 X', iy: 'G91 Y', x: 'X', y: 'Y', mm: 'mm', um: 'µm' } as Record<string, string>)[id] ?? id,
    explain: q => q.variant === 'write' ? `G90 X${fmt(q.p.x1!)}. Y${fmt(q.p.y1!)}.／G91 X${fmt(q.p.x1! - q.p.x0!)}. Y${fmt(q.p.y1! - q.p.y0!)}.（終点−始点）。G91の移動のあとはG90に戻します。`
      : q.variant === 'where' ? `始点に移動量を足します：X ${fmt(q.p.x0!)}＋(${fmt(q.p.dx!)})＝${fmt(q.p.x0! + q.p.dx!)}、Y ${fmt(q.p.y0!)}＋(${fmt(q.p.dy!)})＝${fmt(q.p.y0! + q.p.dy!)}。`
      : q.variant === 'decimal' ? (q.p.point ? `小数点があればmm単位です：${q.p.n} mm。` : `小数点がないと0.001 mm単位で数えます：${q.p.n}×0.001＝${fmt(q.p.n! / 1000)} mm。小数点忘れは衝突や不良の典型的な原因です。`)
      : `1 mm＝1000 µmなので、${fmt(q.p.value!)} mm＝${fmt(q.p.value! * 1000)} µm。工場では0.01 mm（10 µm）以下の精度で仕事をします。`,
  },
  measure: {
    title: 'ノギス（nogisu）とマイクロメータ（maikurometa）の読み方', lesson: '1.8–1.9',
    intro: 'ノギス（0.05 mm）：本尺の目盛り＋一致したバーニヤ目盛り×0.05。マイクロメータ（0.01 mm）：スリーブのmm＋半目盛りが見えれば0.5＋シンブル×0.01。マイクロメータはラチェットを使います。',
    prompt: q => q.variant === 'caliper' ? '図の0.05 mmノギス（nogisu）を読みましょう。本尺の数字はcmです（3＝30 mm）。図が入りきらないときは横にスクロールします。'
      : q.variant === 'micrometer' ? '図の0.01 mmマイクロメータ（maikurometa）を読みましょう。線の上がスリーブのmm、線の下が0.5 mm、右がシンブル（shinburu）です。'
      : `ノギスを少し揺らしながら${['内径（穴）', '溝幅', '深さ'][q.p.what!]}を測ります。どの読みを採りますか。`,
    field: () => 'mm',
    explain: q => q.variant === 'caliper' ? `バーニヤの0は${q.p.main} mmを少し過ぎ、${q.p.line}番目の線が一致しています（0.1 mm単位のバーニヤの数字では${fmt(q.p.line! / 2)}）。${q.p.main}＋${q.p.line}×0.05＝${fmt(q.p.main! + q.p.line! * 0.05)} mm。視差を防ぐため、目盛りは正面から読みます。`
      : q.variant === 'micrometer' ? `スリーブは${q.p.sleeve} mm${q.p.half ? 'で0.5 mmの線も見えます' : 'で0.5 mmの線は見えません'}。スリーブの線に合うシンブルの目盛りは${q.p.thimble}。${q.p.sleeve}${q.p.half ? '＋0.5' : ''}＋${q.p.thimble}×0.01＝${fmt(q.p.sleeve! + q.p.half! * 0.5 + q.p.thimble! * 0.01)} mm。最初に0点を確認し、防熱カバーを持ちます。`
      : q.p.what === 0 ? '穴は最大値が本当の径です。傾くと小さく読めます。' : '溝幅や深さは最小値が本当の寸法です。傾くと大きく読めます。',
    picture: q => q.variant === 'caliper' ? `ノギス：バーニヤの0は本尺の${q.p.main} mmを少し過ぎ、バーニヤの${q.p.line}番目（20本中）の線が本尺の線と一致しています。`
      : `マイクロメータ：スリーブは${q.p.sleeve} mm、0.5 mmの線は${q.p.half ? '見えています' : '見えていません'}、シンブルは${q.p.thimble}です。`,
  },
  thermal: {
    title: '温度による伸び', lesson: '1.10',
    intro: '部品は20 °Cで測ります。伸び＝長さ×α×温度差。αはアルミで約23×10⁻⁶／°C、鋼で約11.5×10⁻⁶（概算値）です。',
    prompt: q => `${q.p.length} mmの${q.variant === 'steel' ? '鋼' : 'アルミ'}部品が20 °Cより${q.p.delta} °C高い温度です。約何mm長くなっていますか。`,
    field: () => 'mm',
    explain: q => `${q.p.length}×${q.variant === 'steel' ? '11.5' : '23'}×10⁻⁶×${q.p.delta}≈${fmt(q.p.length! * (q.variant === 'steel' ? 11.5e-6 : 23e-6) * q.p.delta!)} mm。温かい長い部品は公差外に見えることがあります。`,
  },
  speeds: {
    title: '切削条件の計算', lesson: '1.11',
    intro: 'n＝vc×1000÷(π×D)、vc＝π×D×n÷1000、テーブル送りvf＝fz×刃数×n。MazatrolのFRは1回転あたりのmmなので、F（mm/min）＝n×FR。G84のタップはF＝S×ピッチ。2%以内なら正解です。OSGのカタログの実例：Ø10の超硬3枚刃エンドミルでA5052を削るとき、vc 200 m/min・fz 0.08 mmで、約6370 min⁻¹・送り約1530 mm/minです。',
    prompt: q => q.variant === 'rpm' ? `切削速度${q.p.vc} m/min、工具径Ø${q.p.d} mm。回転数n（min⁻¹）は？`
      : q.variant === 'vc' ? `Ø${q.p.d} mmの工具が${q.p.n} min⁻¹で回っています。切削速度vc（m/min）は？`
      : q.variant === 'feed' ? `${q.p.z}枚刃のエンドミル、${q.p.n} min⁻¹、1刃当たりの送り${fmt(q.p.fz!)} mm。テーブル送りvf（mm/min）は？`
      : q.variant === 'mazatrol' ? `Mazatrolのツールシーケンスで、FR ${fmt(q.p.fr!)}（mm/rev）、${q.p.n} min⁻¹です。「Gコードで表示」に出るF（mm/min）は？`
      : `M${q.p.size}（ピッチ${fmt(q.p.pitch!)} mm）をG84、S${q.p.s}でタップ加工します。F（mm/min）は？`,
    field: q => ({ rpm: 'n（min⁻¹）', vc: 'vc（m/min）', feed: 'vf（mm/min）', mazatrol: 'F（mm/min）', tap: 'F（mm/min）' } as Record<string, string>)[q.variant]!,
    explain: q => q.variant === 'rpm' ? `${q.p.vc}×1000÷(π×${q.p.d})≈${Math.round(q.p.vc! * 1000 / (Math.PI * q.p.d!))} min⁻¹。`
      : q.variant === 'vc' ? `π×${q.p.d}×${q.p.n}÷1000≈${Math.round(Math.PI * q.p.d! * q.p.n! / 1000)} m/min。`
      : q.variant === 'feed' ? `${fmt(q.p.fz!)}×${q.p.z}×${q.p.n}＝${fmt(q.p.fz! * q.p.z! * q.p.n!)} mm/min。`
      : q.variant === 'mazatrol' ? `${q.p.n}×${fmt(q.p.fr!)}＝${fmt(q.p.n! * q.p.fr!)} mm/min。制御装置が毎回転送りを毎分送りに直します。`
      : `${q.p.s}×${fmt(q.p.pitch!)}＝${fmt(q.p.s! * q.p.pitch!)} mm/min。1回転で1ピッチ進まないと、タップが折れたりねじ山がつぶれたりします。`,
  },
  codes: {
    title: 'GコードとMコード', lesson: '1.12',
    intro: '基本のコードは、考えずに言えるまで覚えます。意味はこのシミュレーターと同じFanuc系のEIA/ISOの場合です。',
    prompt: q => q.variant === 'meaning' ? `${q.correct}は何をしますか。` : `「${codeJa[q.correct as CodeId]}」はどのコードですか。`,
    field: () => '',
    choice: (q, id) => q.variant === 'meaning' ? codeJa[id as CodeId] : id,
    explain: q => `${q.correct}：${codeJa[q.correct as CodeId]}。`,
  },
  tolerance: {
    title: '普通公差（futsū kōsa）と図面の記号', lesson: '1.13',
    intro: '公差の書いていない寸法は、図面に書かれた普通公差（JIS B 0405、ISO 2768-1と同じ値）に従います。中級（m）は6〜30 mmで±0.2、30〜120 mmで±0.3。区分は上限を含みます：30は「6を超え30以下」です。',
    prompt: q => q.variant === 'notation' ? `日本の図面の「${marks[q.p.mark!]}」の意味は？`
      : q.variant === 'range' ? `${q.p.size} mmの寸法に公差がありません。図面にはJIS B 0405-${cls(q)}とあります。許される最小と最大は？`
      : q.variant === 'plusminus' ? `JIS B 0405の${cls(q)}級：${q.p.size} mmの寸法の±公差は？`
      : `${q.p.size} mmの寸法、普通公差${cls(q)}級。測定値は${fmt(q.p.measured!)} mmです。合格ですか、不合格ですか。`,
    field: (_q, id) => ({ min: '最小（mm）', max: '最大（mm）', plus: '±（mm）' } as Record<string, string>)[id] ?? id,
    explain: q => q.variant === 'notation' ? ['φ20は直径20 mmです。', 'R5は半径5 mmです。', 'C0.5は0.5 mm×45°の面取りです。', 'M6はメートルねじ6 mm、書いていなければ並目ピッチ1.0です。', '6キリ（roku kiri）はØ6のドリル穴、貫通です。', '11ザグリ深さ6.5はØ11、深さ6.5 mmの座ぐりです。'][q.p.mark!]!
      : `${cls(q)}級の${q.p.size} mmは±${fmt(toleranceTable[cls(q)][[3, 6, 30, 120, 400, 1000, 2000, 4000].findIndex(l => q.p.size! <= l)]!)} mm` + (q.variant === 'judge' ? `なので、${fmt(q.p.measured!)}は${q.correct === 'pass' ? '範囲内：合格' : '範囲外：不合格'}です。` : 'です。') + '図面ごとに表題欄の等級を確認します。',
  },
  drawing: {
    title: '図面（zumen）全体を読む', lesson: '1.13',
    intro: '練習用に作った架空のプレートの図面です（会社の図面ではありません）。表題欄、普通公差、穴の指示、はめあい、厳しい寸法を読みます。問題ごとに新しいプレートが出ます。',
    prompt: q => ({
      material: '部品の材質は何ですか。',
      finish: '表面処理（hyōmen shori）の欄は何を指示していますか。',
      length: `長さ${q.p.L} mmには公差が書いてありません。許される最小と最大は？`,
      thickness: `厚さ${q.p.T} mmには公差が書いてありません。許される最小と最大は？`,
      pitch: '2つのφ8の穴の間の距離は、最小と最大でいくつまで許されますか。',
      fit: 'リーマ穴にφ8H7とあります。穴径の最小と最大は？',
      counterbore: '「4-6.6キリ 11ザグリ深さ6.5」を読みます。ドリル径、座ぐり（zaguri）径、座ぐり深さは？',
      count: 'このプレートの穴は、種類を問わず全部で何個ですか。',
      spacing: '座ぐり穴の中心間距離は、XとYでいくつですか。',
      projection: '表題欄の記号はどの投影法ですか。',
    } as Record<string, string>)[q.variant]!,
    field: (_q, id) => ({ min: '最小（mm）', max: '最大（mm）', drill: 'ドリル径（mm）', dia: '座ぐり径（mm）', depth: '深さ（mm）', holes: '穴の数', x: 'Xピッチ（mm）', y: 'Yピッチ（mm）' } as Record<string, string>)[id] ?? id,
    choice: (_q, id) => ({ A5052: 'A5052（アルミ）', A6061: 'A6061（アルミ）', S45C: 'S45C（炭素鋼）', SUS304: 'SUS304（ステンレス）',
      clear: '白アルマイト（shiro arumaito）。外注で処理', black: '黒アルマイト（kuro arumaito）。外注で処理', paint: '塗装', none: '何もしない（削ったまま）',
      third: '第三角法（daisan kakuhō）', first: '第一角法（daiichi kakuhō）' } as Record<string, string>)[id] ?? id,
    explain: q => ({
      material: `表題欄の材質は${plateMaterials[q.p.material!]}です。材料を手配する前に材質欄を確認し、客先が必要ならミルシート（mirushīto）も頼みます。`,
      finish: `${plateFinishes[q.p.finish!]}は外注（gaichū）で付ける酸化皮膜です。部品がわずかに太るので、H7のようなはめあいは客先と相談して決めることが多いです。`,
      length: `普通公差JIS B 0405-${clsName(q)}：${q.p.L} mmは±${fmt(tol(q, q.p.L!))}なので、${fmt(q.p.L! - tol(q, q.p.L!))}〜${fmt(q.p.L! + tol(q, q.p.L!))} mmです。`,
      thickness: `普通公差JIS B 0405-${clsName(q)}：${q.p.T} mmは「6を超え30以下」で±${fmt(tol(q, q.p.T!))}なので、${fmt(q.p.T! - tol(q, q.p.T!))}〜${fmt(q.p.T! + tol(q, q.p.T!))} mmです。`,
      pitch: `書いてある公差が普通公差より優先です。${q.p.P}±0.02は${fmt(q.p.P! - 0.02)}〜${fmt(q.p.P! + 0.02)} mm。このため2つの穴は同じ段取りでリーマ加工します。`,
      fit: '6を超え10以下の穴のH7は+0.015／0なので、8.000〜8.015 mm。下穴をあけてから8 mmのH7リーマで仕上げ、ピンゲージで確認します。',
      counterbore: '「4-」は4個。6.6キリはφ6.6のドリル穴（貫通）、11ザグリ深さ6.5はφ11・深さ6.5 mmの座ぐりで、M6の六角穴付きボルト用の標準的な穴です。',
      count: `座ぐり穴4＋リーマ穴2＋M5のタップ穴${q.p.k}＝${6 + q.p.k!}個。見積もりやプログラムの前に、指示の「n-」を全部数えます。`,
      spacing: `穴は各辺から10 mm内側です。X ${q.p.L}−20＝${q.p.L! - 20} mm、Y ${q.p.W}−20＝${q.p.W! - 20} mm。`,
      projection: 'JISの図面は第三角法（JIS B 0001）です。平面図が正面図の上に来ます。記号では、円すい台が円の方へ細くなっています。',
    } as Record<string, string>)[q.variant]!,
    picture: q => `練習プレートの図面 ${q.p.L}×${q.p.W}×${q.p.T} mm。指示：四隅に4-6.6キリ 11ザグリ深さ6.5（各辺から10 mm）、中心線上に2-φ8H7リーマ貫通（間隔${q.p.P}±0.02）、${q.p.k}-M5貫通。表題欄：材質${plateMaterials[q.p.material!]}、表面処理${plateFinishes[q.p.finish!]}、普通公差JIS B 0405-${clsName(q)}、単位mm、第三角法の記号。指示なき角部はC0.5。`,
  },
};

const choicesEn: Choices = { '+X': '+X', '-X': '−X', '+Y': '+Y', '-Y': '−Y', '+Z': '+Z', '-Z': '−Z', deep: 'Too deep (into the part)', shallow: 'Too shallow (or in the air)', larger: 'Larger', smaller: 'Smaller',
  max: 'The largest reading', min: 'The smallest reading', pass: 'Pass', fail: 'Fail', diameter: 'Diameter', radius: 'Radius', chamfer: '45° chamfer', thread: 'Thread (tapped hole)', drill: 'Drilled hole, through', counterbore: 'Counterbore with depth' };
const choicesJa: Choices = { '+X': '+X', '-X': '−X', '+Y': '+Y', '-Y': '−Y', '+Z': '+Z', '-Z': '−Z', deep: '深すぎる（部品に食い込む）', shallow: '浅すぎる（空を切る）', larger: '大きくする', smaller: '小さくする',
  max: '最大値', min: '最小値', pass: '合格', fail: '不合格', diameter: '直径', radius: '半径', chamfer: '45°の面取り', thread: 'ねじ（タップ穴）', drill: 'ドリル穴（貫通）', counterbore: '深さ指定の座ぐり' };

export const drillsEn = {
  title: 'Drills', intro: 'Short practice questions for the roadmap lessons. Answer, say whether you were sure, then check. A confident wrong answer is the one most worth fixing.',
  start: 'Start 5 questions', check: 'Check', next: 'Next question', finish: 'Finish', again: 'Try another 5', back: 'Back to drills',
  sure: 'Sure', unsure: 'Not sure', confidence: 'How sure are you?', correct: 'Correct', wrong: 'Not quite', answer: 'Answer',
  question: (n: number, total: number) => `Question ${n} of ${total}`, score: (n: number, total: number) => `${n} of ${total} correct`,
  last: (score: string, date: string) => `Last: ${score} on ${date}`, never: 'Not tried yet', confidentWrong: (n: number) => `${n} answered "sure" but wrong: review these ideas first.`,
  lessonRef: (id: string) => `Lesson ${id}`, chooseOne: 'Choose one answer', typeNumber: 'Type a number', invalid: 'Type a number like −490 or 0.025.',
  choices: choicesEn, items: en,
};
export type DrillMessages = typeof drillsEn;
export const drillsJa: DrillMessages = {
  title: 'ドリル', intro: 'ロードマップのレッスン用の短い練習問題です。答えて、自信があったかを選び、確認します。自信を持って間違えた問題こそ、直す価値が一番あります。',
  start: '5問はじめる', check: '答え合わせ', next: '次の問題', finish: '終了', again: 'もう5問', back: 'ドリル一覧に戻る',
  sure: '自信あり', unsure: '自信なし', confidence: '自信はありますか', correct: '正解', wrong: '惜しい', answer: '答え',
  question: (n: number, total: number) => `第${n}問／全${total}問`, score: (n: number, total: number) => `${total}問中${n}問正解`,
  last: (score: string, date: string) => `前回：${score}（${date}）`, never: '未挑戦', confidentWrong: (n: number) => `「自信あり」で間違えた問題が${n}問：先に復習しましょう。`,
  lessonRef: (id: string) => `レッスン${id}`, chooseOne: '答えを1つ選びます', typeNumber: '数値を入力', invalid: '−490や0.025のように数値を入力します。',
  choices: choicesJa, items: ja,
};

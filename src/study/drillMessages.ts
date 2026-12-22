import type { DrillId, Question } from './drills';

/** Numbers in questions: real minus sign, no trailing zeros. */
export const fmt = (n: number) => String(Number(n.toFixed(3))).replace('-', '−');

export interface DrillText {
  title: string; lesson: string; intro: string;
  prompt: (q: Question) => string;
  field: (q: Question, id: string) => string;
  explain: (q: Question) => string;
}
type Choices = Record<'+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z' | 'deep' | 'shallow' | 'larger' | 'smaller', string>;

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
};

const choicesEn: Choices = { '+X': '+X', '-X': '−X', '+Y': '+Y', '-Y': '−Y', '+Z': '+Z', '-Z': '−Z', deep: 'Too deep (into the part)', shallow: 'Too shallow (or in the air)', larger: 'Larger', smaller: 'Smaller' };
const choicesJa: Choices = { '+X': '+X', '-X': '−X', '+Y': '+Y', '-Y': '−Y', '+Z': '+Z', '-Z': '−Z', deep: '深すぎる（部品に食い込む）', shallow: '浅すぎる（空を切る）', larger: '大きくする', smaller: '小さくする' };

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

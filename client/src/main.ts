import {
  fetchQuestion,
  fetchTheme,
  sendAnswer,
  sendChat,
  sendPhoto,
  TooManyRequestsError,
  type ChatMessage,
  type Question,
  type Word,
} from './api'
import { readSave, type SaveItem } from './debug'
import { createDialogue, type Line } from './dialogue'
import { h } from './dom'
import { createFigure } from './figure'
import { shrinkPhoto } from './photo'
import {
  getLeft,
  getLeftPercent,
  getMinutesToReset,
  getToday,
  isRecovered,
  spend,
  type QuotaKind,
} from './quota'
import { getSky } from './sky'
import { createState, loadState, saveState, type LogMessage } from './storage'
import { pickWord } from './words'

const GREETING = '通信できてるかな？はじめまして。私はガブ！地球についての調査をしているの。'
/** 枠を使い切ったときのセリフ. AI は呼ばない */
const EMPTY_LINES: Record<QuotaKind, string> = {
  photo: '……今日の画像用の帯域、使い切ったみたい。続きは回復してから。ちゃんと歩いてえらいじゃん。',
  chat: '……あれ、声が遠い。会話用の帯域がもうないみたい。回復したらまた話そ。',
}
/** 枠が回復して最初のセリフ. AI は呼ばない */
const RECOVERED_LINE = '……あ、つながった。帯域、回復したみたい。今日も地球のこと、見せてよ。'
/** 同じく, お題の写真をまだもらっていないとき */
const RECOVERED_THEME_LINE = '……あ、つながった。帯域、回復したみたい。お題の写真、まだ待ってるんだけど。'
/** 質問に答えてもらえなかったときのセリフ. AI は呼ばない */
const SKIP_LINE = '……ふーん、内緒なんだ。べつにいいけど。'
/** 残り時間の表示を直す間隔 (ミリ秒) */
const TICK = 10_000
/** サーバーが受け付ける上限に合わせる */
const MAX_HISTORY = 20
const MAX_RECENT = 30
/** 同じ種類の質問をしばらく避ける回数 */
const MAX_RECENT_KINDS = 12
const MAX_TEXT = 500
const MAX_ANSWER = 40
/** 保存データの表示で, 最初から開いておく行数 */
const MAX_OPEN_LINES = 12

const saved = loadState()
/** 画面に出している状態. 練習モードの間だけ, 保存しない別の状態に差し替える */
let state = saved
const isPractice = () => state !== saved
let isBusy = false
/** 質問のセリフが出たか. 感想を読んでいる間は, まだ答えられないようにする */
let isAsked = false

const figure = createFigure()
const dialogue = createDialogue()
const count = h('p', { class: 'record' })
const targets = h('ul', { class: 'targets', 'aria-label': 'いまのお題' })
const photoCard = h('figure', { class: 'photo', hidden: true })
const meter = h('meter', { min: 0, max: 100, 'aria-label': '通信枠の残り' })
const percent = h('strong')
const left = h('span')
const reset = h('span')

const scene = h(
  'div',
  { class: 'scene' },
  figure.element,
  h('div', { class: 'front' }, h('div', { class: 'props' }, targets, photoCard), dialogue.element),
)
const world = h('main')
type Panel = 'log' | 'words' | 'save'
const panel = h('ol', { class: 'panel', hidden: true })
const PANEL_LABELS: Record<Panel, string> = { words: '単語帳', log: '記録', save: 'データ' }
let opened: Panel | null = null
const createPanelButton = (kind: Panel) =>
  h('button', { type: 'button', onclick: () => openPanel(opened === kind ? null : kind) })
const panelButtons = {
  words: createPanelButton('words'),
  log: createPanelButton('log'),
  save: createPanelButton('save'),
}

const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: onPickPhoto })
const themeButton = h('button', { type: 'button', class: 'primary', onclick: onAskTheme }, 'お題ちょうだい')
const photoButton = h(
  'button',
  { type: 'button', class: 'primary', onclick: () => file.click() },
  '写真を見せる',
)
const changeButton = h('button', { type: 'button', onclick: onAskTheme }, 'ほかのお題')
// 練習モードの操作
const askButton = h('button', { type: 'button', class: 'primary', onclick: onAskQuestion }, '言葉を教える')
const quitButton = h('button', { type: 'button', onclick: quitPractice }, '練習をやめる')
const skipButton = h('button', { type: 'button', class: 'wide', onclick: onSkip }, '教えない')
const input = h('input', {
  type: 'text',
  autocomplete: 'off',
  enterkeyhint: 'send',
})
const sendButton = h('button', { type: 'submit' })

function createLogItem({ role, text, photo, result, learned }: LogMessage): HTMLElement {
  return h(
    'li',
    { class: role },
    h('div', { class: 'name' }, role === 'gab' ? 'ガブ' : 'あなた'),
    photo ? h('img', { src: photo, alt: '送った写真' }) : null,
    // 写真の発言の文字は AI に渡すためのもので, 写真が残っていれば見せない
    photo ? null : h('p', {}, text),
    result
      ? h(
          'div',
          { class: 'result' },
          h('strong', {}, `${result.score}点`),
          result.matched.length > 0 ? result.matched.join('・') : 'お題とちがう',
        )
      : null,
    learned ? h('div', { class: 'result' }, `「${learned}」を覚えた`) : null,
  )
}

/** 長いものは畳んでおく */
const createSaveItem = ({ name, detail, text }: SaveItem): HTMLElement =>
  h(
    'li',
    { class: 'save' },
    h('div', { class: 'name' }, name),
    text
      ? h(
          'details',
          { open: text.split('\n').length <= MAX_OPEN_LINES },
          h('summary', {}, detail),
          h('pre', {}, text),
        )
      : h('p', {}, detail),
  )

/** 練習モードの入口 */
const createPracticeItem = (): HTMLElement =>
  h(
    'li',
    { class: 'save' },
    h('div', { class: 'name' }, '練習モード'),
    h('p', {}, '写真なしで言葉を教えて、続けて話せる。通信枠は減らず、会話も言葉も保存しない。'),
    h('button', { type: 'button', class: 'primary', onclick: startPractice }, '練習をはじめる'),
  )

const createWordItem = ({ word, note, reason }: Word): HTMLElement =>
  h(
    'li',
    { class: 'gab' },
    h('div', { class: 'name' }, word),
    h('p', {}, reason ? `${reason}、${note}のこと` : note),
  )

function createPanelItems(kind: Panel): HTMLElement[] {
  if (kind === 'log') return state.log.map(createLogItem)
  if (kind === 'save') {
    return [...(isPractice() ? [] : [createPracticeItem()]), ...readSave().map(createSaveItem)]
  }
  if (state.words.length > 0) return state.words.map(createWordItem)
  return [
    h(
      'li',
      {},
      h('div', { class: 'name' }, '調査メモ'),
      h('p', {}, 'ガブはまだ言葉を知らない。写真を見せると、ガブが質問してくる。'),
    ),
  ]
}

/** 記録, 単語帳, 保存データのどれかを開く. null でメイン画面に戻る. 上のメニューと下の操作はどれでも同じ */
function openPanel(kind: Panel | null): void {
  opened = kind
  panel.replaceChildren(...(kind ? createPanelItems(kind) : []))
  panel.hidden = !kind
  scene.hidden = Boolean(kind)
  for (const key of ['words', 'log', 'save'] as const) {
    panelButtons[key].textContent = key === kind ? 'もどる' : PANEL_LABELS[key]
  }
  // 会話と言葉は新しいものが下にある. 保存データは上から読む
  panel.scrollTop = kind === 'save' ? 0 : panel.scrollHeight
}

/** ガブに見せている写真. 採点が済むと点が付く */
function showPhoto(photo?: string, result?: LogMessage['result']): void {
  photoCard.hidden = !photo
  if (!photo) return photoCard.replaceChildren()
  if (photoCard.querySelector('img')?.getAttribute('src') !== photo) {
    photoCard.replaceChildren(h('img', { src: photo, alt: 'ガブに見せている写真' }))
  }
  photoCard.querySelector('figcaption')?.remove()
  if (result) photoCard.append(h('figcaption', {}, `${result.score}点`))
}

function save(): void {
  if (!isPractice()) saveState(state)
}

function add(...messages: LogMessage[]): void {
  state.log.push(...messages)
  save()
}

/** 通信枠を 1 回分使う. 練習では減らない */
function use(kind: QuotaKind): void {
  if (!isPractice()) state.quota = spend(state.quota, kind)
}

const toLine = ({ text }: LogMessage): Line => ({
  name: 'ガブ',
  text,
  isVoice: true,
  onStart: () => {
    figure.nod()
    if (text !== state.question) return
    isAsked = true
    update()
  },
})

const toLines = (message: LogMessage): Line[] => [
  toLine(message),
  ...(message.learned ? [{ name: '調査メモ', text: `ガブは「${message.learned}」を覚えた！` }] : []),
]

/** ガブが続けて話す. 2 つめからは, 押すと進む */
function speak(...messages: LogMessage[]): void {
  add(...messages)
  dialogue.show(...messages.flatMap(toLines))
}

/** 枠を使い切ったときに足すセリフ */
const getEmptyMessages = (kind: QuotaKind): LogMessage[] =>
  getLeft(state.quota, kind) === 0 ? [{ role: 'gab', text: EMPTY_LINES[kind] }] : []

/** 通信枠の残量と, いつ回復するか */
function updateQuota(): void {
  const value = getLeftPercent(state.quota)
  const minutes = getMinutesToReset()
  const hours = Math.floor(minutes / 60)
  meter.value = value
  percent.textContent = `残り${value}%`
  if (isPractice()) {
    percent.textContent = '練習中'
    left.textContent = '通信枠は減らない'
    reset.textContent = '会話も言葉も保存しない'
    return
  }
  left.textContent = `写真あと${getLeft(state.quota, 'photo')}枚 会話あと${getLeft(state.quota, 'chat')}回`
  reset.textContent = `0:00に回復 (あと${hours > 0 ? `${hours}時間` : ''}${minutes % 60}分)`
}

/** セリフ以外の表示を今の状態に合わせる */
function update(): void {
  const hasTheme = state.targets.length > 0
  const isAsking = state.question !== ''
  const photoLeft = getLeft(state.quota, 'photo')
  const chatLeft = getLeft(state.quota, 'chat')
  count.textContent = `調査 ${state.count}件 / ${state.total}点`
  targets.replaceChildren(...state.targets.map((target) => h('li', {}, target)))
  targets.hidden = !hasTheme
  askButton.hidden = !isPractice() || isAsking
  quitButton.hidden = !isPractice()
  askButton.disabled = quitButton.disabled = isBusy
  themeButton.hidden = isPractice() || hasTheme || isAsking
  photoButton.hidden = !hasTheme || isAsking
  changeButton.hidden = !hasTheme || isAsking
  skipButton.hidden = !isAsking
  // 写真を送れないのにお題だけもらっても困るので, お題も写真の枠に合わせる
  themeButton.disabled = photoButton.disabled = isBusy || photoLeft === 0
  // お題の出し直しは会話 1 回分
  changeButton.disabled = isBusy || photoLeft === 0 || chatLeft === 0
  // 質問に答えるのは写真の続きなので, 会話の枠がなくてもできる
  const canTalk = isAsking ? isAsked : chatLeft > 0
  const label = isAsking ? 'ガブに言葉を教える' : 'ガブに話しかける'
  skipButton.disabled = isBusy || !isAsked
  sendButton.disabled = isBusy || !canTalk
  sendButton.textContent = isAsking ? '教える' : '送る'
  input.disabled = !canTalk
  input.maxLength = isAsking ? MAX_ANSWER : MAX_TEXT
  input.ariaLabel = label
  input.placeholder = canTalk ? label : isAsking ? 'ガブが話している' : '会話の枠は 0:00 に回復'
  world.dataset.sky = getSky()
  updateQuota()
}

/** こちらの発言を出して, 返事を待つ. 失敗したら, 同じことをやり直すボタンを出す */
async function run(said: string, task: () => Promise<void>): Promise<void> {
  if (isBusy) return
  isBusy = true
  // 記録や単語帳を見ているときに話しかけたら, 返事を見せるために戻る
  openPanel(null)
  update()
  dialogue.show({ name: 'あなた', text: said, isWaiting: true })
  try {
    await task()
  } catch (error) {
    console.error(error)
    dialogue.show({
      name: '通信エラー',
      text:
        error instanceof TooManyRequestsError
          ? '通信が混み合っています。1 分ほど待ってください。'
          : 'ガブとの通信が途切れました。枠は減っていません。',
      button: { label: 'もう一度', onClick: () => void run(said, task) },
    })
  } finally {
    isBusy = false
    update()
  }
}

/** ログのうち, 会話の続きに必要な分. 必ず相手の発言で終わる */
function getHistory(): ChatMessage[] {
  return state.log.slice(-MAX_HISTORY).map(({ role, text }) => ({ role, text: text.slice(0, MAX_TEXT) }))
}

function onAskTheme(): void {
  if (isBusy) return
  const isChange = state.targets.length > 0
  const text = isChange ? 'ほかのお題にして' : 'お題ちょうだい'
  add({ role: 'user', text })
  showPhoto()
  void run(text, async () => {
    const theme = await fetchTheme(state.recent)
    state.targets = theme.targets
    state.recent = [...state.recent, ...theme.targets].slice(-MAX_RECENT)
    if (isChange) use('chat')
    speak({ role: 'gab', text: theme.line }, ...(isChange ? getEmptyMessages('chat') : []))
  })
}

async function onPickPhoto(): Promise<void> {
  const picked = file.files?.[0]
  // 同じ写真を続けて選んでも change が起きるようにする
  file.value = ''
  if (!picked || isBusy) return
  const photo = await shrinkPhoto(picked).catch(() => null)
  if (!photo) {
    openPanel(null)
    dialogue.show({ name: '通信エラー', text: 'この画像は開けませんでした。別の写真を選んでください。' })
    return
  }
  const asked = state.targets
  add({ role: 'user', text: `(「${asked.join('・')}」の写真を送った)`, photo: photo.keep })
  showPhoto(photo.keep)
  void run('この写真、どう？', async () => {
    const { line, isPhoto, matched, score, question } = await sendPhoto(
      photo.send,
      asked,
      pickWord(state.words),
      state.recentKinds,
    )
    use('photo')
    if (matched.length > 0) {
      state.targets = []
      state.count += 1
      state.total += score
    }
    const result = isPhoto ? { score, matched } : undefined
    showPhoto(photo.keep, result)
    const review: LogMessage = { role: 'gab', text: line, result }
    if (!question) return speak(review, ...getEmptyMessages('photo'))
    speak(review, takeQuestion(question))
  })
}

/** 練習モードに入って, さっそく質問してもらう */
function startPractice(): void {
  if (isBusy) return
  state = createState()
  showPhoto()
  onAskQuestion()
}

/** 練習を捨てて, 元の続きに戻る */
function quitPractice(): void {
  if (isBusy) return
  state = saved
  openPanel(null)
  resume()
  update()
}

/** 写真なしで質問してもらう. 練習モードだけで使う */
function onAskQuestion(): void {
  if (isBusy) return
  const text = '言葉を教えるよ'
  add({ role: 'user', text })
  void run(text, async () => {
    speak(takeQuestion(await fetchQuestion(state.recentKinds)))
  })
}

/** 質問を覚えておいて, 次の発言を答えとして受け取る */
function takeQuestion({ question, kind }: Question): LogMessage {
  state.question = question
  state.kind = kind
  state.recentKinds = [...state.recentKinds, kind].slice(-MAX_RECENT_KINDS)
  isAsked = false
  return { role: 'gab', text: question }
}

/** 質問に答える. 枠は減らない */
function teach(answer: string): void {
  const { kind } = state
  add({ role: 'user', text: answer })
  void run(answer, async () => {
    const { line, word, note, reason } = await sendAnswer(kind, answer)
    state.question = ''
    // 同じ言葉をまた教わったら, 新しい思い込みに置きかえる
    if (word) state.words = [...state.words.filter((known) => known.word !== word), { word, note, reason }]
    speak({ role: 'gab', text: line, learned: word || undefined }, ...getEmptyMessages('photo'))
  })
}

function onSkip(): void {
  if (isBusy) return
  openPanel(null)
  state.question = ''
  add({ role: 'user', text: '教えない' })
  speak({ role: 'gab', text: SKIP_LINE }, ...getEmptyMessages('photo'))
  update()
}

function onSubmit(event: Event): void {
  event.preventDefault()
  const text = input.value.trim()
  if (!text || isBusy || sendButton.disabled) return
  input.value = ''
  if (state.question) return teach(text)
  add({ role: 'user', text })
  showPhoto()
  // やり直すまでに会話が進んでも, この発言への返事をもらう
  const history = getHistory()
  void run(text, async () => {
    const { line } = await sendChat(history, state.targets, pickWord(state.words, text))
    use('chat')
    speak({ role: 'gab', text: line }, ...getEmptyMessages('chat'))
  })
}

/** 枠が回復していたら数え直して true を返す. 回復 1 回につき 1 度だけ true になる */
function takeRecovery(): boolean {
  if (isPractice() || !isRecovered(state.quota)) return false
  state.quota = getToday(state.quota)
  save()
  return true
}

/** 枠が回復して最初のあいさつ. 前回の写真は片付ける */
function greetRecovered(): void {
  showPhoto()
  speak({ role: 'gab', text: state.targets.length > 0 ? RECOVERED_THEME_LINE : RECOVERED_LINE })
}

/** 開いたままでも, 0:00 に枠が戻り, 時間帯で空が変わる */
function refresh(): void {
  // 返事や答えを待っているときと, やり直すボタンが出ているときは, あいさつで上書きしない
  const isIdle = !isBusy && !state.question && state.log.at(-1)?.role === 'gab'
  if (takeRecovery() && isIdle) greetRecovered()
  update()
}

/**
 * 前回の続きから始める. 枠が回復していたら, 前回のセリフの代わりにあいさつする.
 * 返事をもらえないまま閉じていたら, 最後のガブのセリフに戻る
 */
function resume(): void {
  const last = state.log.findLastIndex(({ role }) => role === 'gab')
  if (last < 0) return speak({ role: 'gab', text: GREETING })
  // 質問に答えていなければ, 答えられるように質問から始める
  if (takeRecovery() && !state.question) return greetRecovered()
  const said = state.log.slice(0, last).findLastIndex(({ role }) => role === 'user')
  const replies = state.log.slice(said + 1, last + 1)
  showPhoto(state.log[said]?.photo, replies.find(({ result }) => result)?.result)
  dialogue.show(toLine(state.log[last]))
}

document
  .querySelector('#app')!
  .append(
    h(
      'header',
      {},
      h(
        'section',
        { class: 'quota', 'aria-label': '通信枠' },
        h('span', {}, '通信枠'),
        meter,
        percent,
        h('div', { class: 'detail' }, left, reset),
      ),
      h(
        'div',
        { class: 'menu' },
        h('div', {}, h('h1', {}, 'GABCHAT'), count),
        panelButtons.words,
        panelButtons.log,
        panelButtons.save,
      ),
    ),
    world,
    h(
      'footer',
      {},
      h(
        'div',
        { class: 'actions' },
        themeButton,
        photoButton,
        changeButton,
        askButton,
        skipButton,
        quitButton,
      ),
      file,
      h('form', { onsubmit: onSubmit }, input, sendButton),
    ),
  )

world.append(
  h('div', { class: 'cloud' }),
  h('div', { class: 'cloud' }),
  h('div', { class: 'cloud' }),
  scene,
  panel,
)
openPanel(null)
update()
resume()
setInterval(refresh, TICK)
document.addEventListener('visibilitychange', refresh)

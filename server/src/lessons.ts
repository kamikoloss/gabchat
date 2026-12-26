/** ガブが聞くことと, 教わった言葉の勘違いの組み合わせ */
export interface LessonKind {
  id: string
  /** ガブのセリフ. AI に言い換えさせると, 聞く内容が変わってしまうことがある */
  question: string
  /** そう思い込んだ理由. 「〜から」で終える */
  reason: string
  /** 思い込んだ意味. 「〜のこと」の前に入る形で書く */
  note: string
}

/**
 * 勘違いを AI に任せると「坂をのぼるときに言う言葉」のように狭くなって会話で使えないので, ここで決めておく.
 * 質問の答えから「なるほど, それでまちがえたのか」とわかる筋道があり, 毎日の会話に出せる意味を選ぶ
 */
export const LESSON_KINDS: LessonKind[] = [
  // ひとこと. 使いみちのある物や, あいさつ, 呪文と取り違えさせる. 相づちのような言葉にすると, 会話に出てきても意味が伝わらない
  {
    id: 'tired',
    question: '疲れたとき、きみは何て言うの？',
    reason: '疲れたら寝るはずだから',
    note: '「おやすみ」のあいさつ',
  },
  {
    id: 'amazed',
    question: 'すごいものを見たとき、きみは何て言うの？',
    reason: 'すごいものを見て言うから',
    note: 'とても大きいようす',
  },
  {
    id: 'favor',
    question: '人にお願いするとき、きみは何て言うの？',
    reason: 'お願いするときに言うから',
    note: '願いがかなう呪文',
  },
  {
    id: 'cute',
    question: 'かわいいものを見たとき、きみは何て言うの？',
    reason: 'かわいいものを見て言うから',
    note: '小さくてふわふわの生き物',
  },
  {
    id: 'failed',
    question: '失敗したとき、きみは何て言うの？',
    reason: '失敗したときに唱えるから',
    note: '失敗をなかったことにする呪文',
  },
  {
    id: 'tasty',
    question: 'おいしいものを食べたとき、きみは何て言うの？',
    reason: '食べるときに言うから',
    note: '「いただきます」のあいさつ',
  },
  {
    id: 'cheer',
    question: '人を応援するとき、きみは何て言うの？',
    reason: '元気を出してほしいときに言うから',
    note: '元気が出る飲み物',
  },
  // こういう気持ちのときにすること
  {
    id: 'down',
    question: '落ちこんだとき、きみは何をするの？',
    reason: 'それで落ちこみが治るから',
    note: '何にでも効く薬',
  },
  {
    id: 'happy',
    question: 'うれしいことがあったとき、きみは何をするの？',
    reason: 'うれしいときにするから',
    note: 'お祝いの儀式',
  },
  {
    id: 'sleepless',
    question: '眠れないとき、きみは何をするの？',
    reason: 'それをすると眠れるから',
    note: '相手を眠らせる魔法',
  },
  {
    id: 'idle',
    question: 'ひまなとき、きみは何をするの？',
    reason: '地球人が毎日してるから',
    note: 'お金をもらえる仕事',
  },
  {
    id: 'irritated',
    question: 'いらいらしたとき、きみは何をするの？',
    reason: '怒ったときにするから',
    note: '戦いの前の準備運動',
  },
  {
    id: 'lonely',
    question: 'さみしいとき、きみは何をするの？',
    reason: 'さみしいときに頼るから',
    note: 'いちばん仲のいい友達',
  },
  {
    id: 'exhausted',
    question: 'くたくたに疲れたとき、きみは何をするの？',
    reason: 'それで元気になるから',
    note: '体力を回復する魔法',
  },
  // 人によって答えが変わるもの
  {
    id: 'strong',
    question: 'きみの知ってるいちばん強い人って、誰？',
    reason: 'いちばん強いから',
    note: '国を守る戦士',
  },
  {
    id: 'scary',
    question: 'きみがいちばんこわいものって、何？',
    reason: 'みんなこわがるから',
    note: '人をおそう怪物',
  },
  {
    id: 'reliable',
    question: 'きみがいちばん頼りにしてる人って、誰？',
    reason: 'いつも助けてくれるから',
    note: '祈ると来てくれる神様',
  },
  {
    id: 'food',
    question: 'きみがいちばん好きな食べ物って、何？',
    reason: '特別に好きなものだから',
    note: 'がんばった人だけがもらえるごほうび',
  },
  {
    id: 'want',
    question: 'きみがいまいちばんほしいものって、何？',
    reason: 'みんなほしがるから',
    note: '掘ると出てくる宝石',
  },
  {
    id: 'holiday',
    question: 'きみが休みの日についやっちゃうことって、何？',
    reason: '休みのたびにするから',
    note: '地球の大事なお祭り',
  },
  {
    id: 'place',
    question: 'きみがいつもよく行く場所って、どこ？',
    reason: 'いつも行くところだから',
    note: '帰って寝る家',
  },
  {
    id: 'play',
    question: 'きみが子どもの頃によくした遊びって、何？',
    reason: '子どもがみんなやるから',
    note: '一人前になるための訓練',
  },
]

export const findLessonKind = (id: unknown) => LESSON_KINDS.find((kind) => kind.id === id)

/** 言葉をひとつ教わる質問. 勘違いする意味は, 答えてもらうまで見せない */
export interface Question {
  question: string
  /** 種類の id. 答えと一緒に送り返してもらう */
  kind: string
}

/** 質問をくじで 1 つ選ぶ. 最近聞いたものは避ける */
export function drawQuestion(recent: string[]): Question {
  const rest = LESSON_KINDS.filter(({ id }) => !recent.includes(id))
  const kinds = rest.length > 0 ? rest : LESSON_KINDS
  const { id, question } = kinds[Math.floor(Math.random() * kinds.length)]
  return { question, kind: id }
}

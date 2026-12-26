/** ガブが聞くことと, 教わった言葉の勘違いの組み合わせ */
export interface LessonKind {
  id: string
  /** ガブのセリフ. AI に言い換えさせると, 聞く内容が変わってしまうことがある */
  question: string
  /** 勘違いして覚える意味. 「〜」は, に続く形で書く. どんな話にも混ぜられる広い意味にする */
  note: string
}

/**
 * 勘違いを AI に任せると「坂をのぼるときに言う言葉」のように狭くなって会話で使えないので, ここで決めておく.
 * 質問の答えの本当の意味から遠く, 毎日の会話に出てくる意味を選ぶ
 */
export const LESSON_KINDS: LessonKind[] = [
  // ひとこと
  { id: 'tired', question: '疲れたとき、きみは何て言うの？', note: '相手をほめるときの言葉' },
  { id: 'amazed', question: 'すごいものを見たとき、きみは何て言うの？', note: 'おなかがすいたときの言葉' },
  { id: 'favor', question: '人にお願いするとき、きみは何て言うの？', note: '元気なあいさつの言葉' },
  { id: 'cute', question: 'かわいいものを見たとき、きみは何て言うの？', note: '相手を心配するときの言葉' },
  { id: 'failed', question: '失敗したとき、きみは何て言うの？', note: 'うれしいときの言葉' },
  { id: 'surprised', question: 'びっくりしたとき、きみは何て言うの？', note: 'お礼の言葉' },
  { id: 'tasty', question: 'おいしいものを食べたとき、きみは何て言うの？', note: '相手を応援するときの言葉' },
  { id: 'cheer', question: '人を応援するとき、きみは何て言うの？', note: '眠いときの言葉' },
  { id: 'excuse', question: '何かをごまかしたいとき、きみは何て言うの？', note: '自慢するときの言葉' },
  { id: 'bored', question: 'めんどくさいとき、きみは何て言うの？', note: '楽しみなことがあるときの言葉' },
  { id: 'angry', question: 'いらっとしたとき、きみは何て言うの？', note: '仲よくなりたい相手にかける言葉' },
  // 人によって答えが変わるもの
  { id: 'strong', question: 'きみの知ってるいちばん強い人って、誰？', note: 'すごさを数える単位' },
  { id: 'scary', question: 'きみがいちばんこわいものって、何？', note: 'どこにでもいる小さな生き物' },
  { id: 'reliable', question: 'きみがいちばん頼りにしてる人って、誰？', note: '困ったときに祈る神様' },
  { id: 'food', question: 'きみがいちばん好きな食べ物って、何？', note: 'お金の代わりに使うもの' },
  { id: 'want', question: 'きみがいまいちばんほしいものって、何？', note: '天気の種類' },
  {
    id: 'holiday',
    question: 'きみが休みの日についやっちゃうことって、何？',
    note: '体の具合が悪いときの症状',
  },
  { id: 'place', question: 'きみがいつもよく行く場所って、どこ？', note: '体の一部の名前' },
  { id: 'play', question: 'きみが子どもの頃によくした遊びって、何？', note: '仕事の種類' },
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

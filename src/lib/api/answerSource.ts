export type AnswerSource = (
  url: string,
  request: RequestInit,
  isAnswerOnScreen: () => boolean,
) => Promise<Response>

interface AnswerRequest {
  send: (url: string, request: RequestInit) => Promise<Response>
  isCurrent: () => boolean
}

interface SourceChoice {
  start: () => AnswerSource | Promise<AnswerSource>
  source?: AnswerSource | Promise<AnswerSource>
}

export const SERVER_TIMEOUT_MS = 30_000
export const answerFromServer: AnswerSource = (url, request) =>
  fetch(url, { ...request, signal: AbortSignal.timeout(SERVER_TIMEOUT_MS) })

let choice: SourceChoice = {
  start: () => () => Promise.reject(new Error('No game data source was chosen')),
}
let isRequestedAnswerOnScreen = (): boolean => false

export function chooseAnswerSource(start: SourceChoice['start']): void {
  choice = { start }
}

export function startAnswerSource(): AnswerSource | Promise<AnswerSource> {
  choice.source ??= choice.start()
  return choice.source
}

export function currentAnswerRequest(): AnswerRequest {
  const selected = choice
  const isAnswerOnScreen = isRequestedAnswerOnScreen
  const source = startAnswerSource()
  return {
    isCurrent: () => selected === choice,
    send(url, request) {
      const ask = (answer: AnswerSource): Promise<Response> =>
        answer(url, request, isAnswerOnScreen)
      return source instanceof Promise ? source.then(ask) : ask(source)
    },
  }
}

export function requestAnswersFor<Answers>(
  isAnswerOnScreen: () => boolean,
  requestAnswers: () => Answers,
): Answers {
  const outerScreenCheck = isRequestedAnswerOnScreen
  isRequestedAnswerOnScreen = isAnswerOnScreen
  try {
    return requestAnswers()
  } finally {
    isRequestedAnswerOnScreen = outerScreenCheck
  }
}

export type AnswerSource = (
  url: string,
  request: RequestInit,
  isAnswerOnScreen: () => boolean,
) => Promise<Response>

type AnswerRequest = (url: string, request: RequestInit) => Promise<Response>

export const SERVER_TIMEOUT_MS = 30_000
export const answerFromServer: AnswerSource = (url, request) =>
  fetch(url, { ...request, signal: AbortSignal.timeout(SERVER_TIMEOUT_MS) })

let startChosenSource: () => AnswerSource | Promise<AnswerSource> = () => () =>
  Promise.reject(new Error('No game data source was chosen'))
let startedSource: AnswerSource | Promise<AnswerSource> | null = null
let isRequestedAnswerOnScreen = (): boolean => false

export function chooseAnswerSource(startSource: typeof startChosenSource): void {
  startChosenSource = startSource
  startedSource = null
}

export function startAnswerSource(): AnswerSource | Promise<AnswerSource> {
  startedSource ??= startChosenSource()
  return startedSource
}

export function currentAnswerRequest(): AnswerRequest | Promise<AnswerRequest> {
  const isAnswerOnScreen = isRequestedAnswerOnScreen
  const requestFrom =
    (answerSource: AnswerSource): AnswerRequest =>
    (url, request) =>
      answerSource(url, request, isAnswerOnScreen)
  const answerSource = startAnswerSource()
  return answerSource instanceof Promise
    ? answerSource.then(requestFrom)
    : requestFrom(answerSource)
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

import type { AnswerSource } from '../api/answerSource'
import type { MessageFromCopy, QuestionForCopy } from './copyMessages'
import { CopyError } from './copyProblems'

const ANSWER_LIMIT_SECONDS = 60
const REDIRECT_LIMIT = 5

interface PendingRequest {
  url: string
  request: RequestInit
  isAnswerOnScreen: () => boolean
  copyUrl: URL
  redirectCount: number
  answer: (response: Response | Promise<Response>) => void
  reject: (reason: unknown) => void
}

interface AskedQuestion {
  pendingRequest: PendingRequest
  questionNumber: number
  limitTimer: ReturnType<typeof setInterval>
}

export function answersFromCopy(
  worker: Worker,
  {
    answerWithoutCopy,
    onFailure,
  }: { answerWithoutCopy: AnswerSource; onFailure: (error: CopyError) => void },
): AnswerSource {
  let waitingRequests: PendingRequest[] = []
  let askedQuestion: AskedQuestion | null = null
  let questionCount = 0
  let hasFailed = false

  function askNext(): void {
    if (askedQuestion || waitingRequests.length === 0) return
    const firstOnScreen = waitingRequests.findIndex(({ isAnswerOnScreen }) => isAnswerOnScreen())
    const newest = waitingRequests.length - 1
    const [nextRequest] = waitingRequests.splice(firstOnScreen === -1 ? newest : firstOnScreen, 1)
    askCopy(nextRequest)
  }

  function askCopy(pendingRequest: PendingRequest): void {
    const { pathname, search } = pendingRequest.copyUrl
    const questionNumber = ++questionCount
    let elapsedSeconds = 0
    const limitTimer = setInterval(() => {
      if (++elapsedSeconds >= ANSWER_LIMIT_SECONDS)
        leaveToServer(new CopyError('answer-too-slow', pathname))
    }, 1_000)
    askedQuestion = { pendingRequest, questionNumber, limitTimer }
    worker.postMessage({
      questionNumber,
      pathAndQuery: pathname + search,
    } satisfies QuestionForCopy)
  }

  function takeAskedRequest(): PendingRequest[] {
    if (!askedQuestion) return []
    clearInterval(askedQuestion.limitTimer)
    const { pendingRequest } = askedQuestion
    askedQuestion = null
    return [pendingRequest]
  }

  function passOnAnswer({
    status,
    location,
    body,
  }: Extract<MessageFromCopy, { kind: 'answered' }>): void {
    for (const pendingRequest of takeAskedRequest()) {
      if (location === null) {
        const headers = { 'content-type': 'application/json' }
        pendingRequest.answer(new Response(body, { status, headers }))
      } else if (pendingRequest.redirectCount < REDIRECT_LIMIT) {
        askCopy({
          ...pendingRequest,
          copyUrl: new URL(location, pendingRequest.copyUrl),
          redirectCount: pendingRequest.redirectCount + 1,
        })
      } else {
        pendingRequest.reject(new TypeError(`${pendingRequest.url} redirects too often`))
      }
    }
    askNext()
  }

  function leaveToServer(error: CopyError): void {
    if (hasFailed) return
    hasFailed = true
    const unansweredRequests = [...takeAskedRequest(), ...waitingRequests]
    waitingRequests = []
    onFailure(error)
    for (const { url, request, isAnswerOnScreen, answer } of unansweredRequests) {
      answer(answerWithoutCopy(url, request, isAnswerOnScreen))
    }
  }

  worker.addEventListener('message', ({ data }: MessageEvent<MessageFromCopy>) => {
    if (hasFailed) return
    if (data.kind === 'answered') passOnAnswer(data)
    if (data.kind === 'could-not-answer') leaveToServer(new CopyError('answer-failed', data.detail))
  })
  worker.addEventListener('error', (event) => {
    event.preventDefault()
    leaveToServer(new CopyError('worker-stopped', event.message))
  })

  return (url, request, isAnswerOnScreen) => {
    if (hasFailed) return answerWithoutCopy(url, request, isAnswerOnScreen)
    return new Promise((answer, reject) => {
      const pendingRequest: PendingRequest = {
        url,
        request,
        isAnswerOnScreen,
        copyUrl: new URL(url),
        redirectCount: 0,
        answer,
        reject,
      }
      waitingRequests.push(pendingRequest)
      askNext()
    })
  }
}

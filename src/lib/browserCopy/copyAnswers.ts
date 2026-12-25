import type { AnswerSource } from '../api/answerSource'
import type { MessageFromCopy, QuestionForCopy } from './copyMessages'
import { CopyError } from './copyProblems'

const ANSWER_LIMIT_MS = 10_000
const REDIRECT_LIMIT = 5
const FIRST_FAILURE_STATUS = 500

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
  limitTimer: ReturnType<typeof setTimeout>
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
    const limitTimer = setTimeout(
      () => leaveToServer(new CopyError('answer-too-slow', pathname)),
      ANSWER_LIMIT_MS,
    )
    askedQuestion = { pendingRequest, questionNumber, limitTimer }
    worker.postMessage({
      questionNumber,
      pathAndQuery: pathname + search,
    } satisfies QuestionForCopy)
  }

  function takeAskedRequest(): PendingRequest[] {
    if (!askedQuestion) return []
    clearTimeout(askedQuestion.limitTimer)
    const { pendingRequest } = askedQuestion
    askedQuestion = null
    return [pendingRequest]
  }

  function passOnAnswer({
    status,
    location,
    body,
  }: Extract<MessageFromCopy, { kind: 'answered' }>): void {
    if (status >= FIRST_FAILURE_STATUS) {
      const failedPath = askedQuestion?.pendingRequest.copyUrl.pathname
      leaveToServer(new CopyError('answer-failed', `${status} for ${failedPath}`))
      return
    }
    for (const pendingRequest of takeAskedRequest()) {
      if (pendingRequest.request.signal?.aborted) continue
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
      if (!request.signal?.aborted) answer(answerWithoutCopy(url, request, isAnswerOnScreen))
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
    const { signal } = request
    return new Promise((answer, reject) => {
      if (signal?.aborted) {
        reject(signal.reason)
        return
      }
      const pendingRequest: PendingRequest = {
        url,
        request,
        isAnswerOnScreen,
        copyUrl: new URL(url),
        redirectCount: 0,
        answer,
        reject,
      }
      signal?.addEventListener('abort', () => {
        waitingRequests = waitingRequests.filter((waiting) => waiting !== pendingRequest)
        reject(signal.reason)
      })
      waitingRequests.push(pendingRequest)
      askNext()
    })
  }
}

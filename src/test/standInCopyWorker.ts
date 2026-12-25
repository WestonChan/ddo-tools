import type { MessageFromCopy, QuestionForCopy } from '../lib/browserCopy/copyMessages'

export class StandInCopyWorker extends EventTarget {
  readonly questions: QuestionForCopy[] = []
  isTerminated = false

  postMessage(question: QuestionForCopy): void {
    this.questions.push(question)
  }

  terminate(): void {
    this.isTerminated = true
  }

  tellPage(message: MessageFromCopy): void {
    this.dispatchEvent(new MessageEvent('message', { data: message }))
  }

  stop(message: string): void {
    this.dispatchEvent(new ErrorEvent('error', { message, cancelable: true }))
  }

  answerLastQuestion({
    status = 200,
    location = null,
    body = '{}',
  }: { status?: number; location?: string | null; body?: string } = {}): void {
    const { questionNumber } = this.questions.at(-1)!
    this.tellPage({
      kind: 'answered',
      questionNumber,
      status,
      location,
      body: new TextEncoder().encode(body),
    })
  }
}

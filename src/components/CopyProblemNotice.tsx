import { useState, type JSX, type ReactNode } from 'react'
import { COPY_MESSAGES, COPY_RULES } from '../lib/browserCopy/copyRules'
import type { CopyProblem } from '../lib/browserCopy/copyProblems'
import { githubIssueUrls } from '../lib/githubIssue'
import { StatusNotice } from './StatusNotice'

interface CopyProblemNoticeProps {
  wasReported: boolean
  problem: CopyProblem
  restart: () => void
  onRetry?: () => void
  additionalActions?: ReactNode
  isCompact?: boolean
}

export function CopyProblemNotice({
  wasReported,
  problem,
  restart,
  onRetry,
  additionalActions,
  isCompact,
}: CopyProblemNoticeProps): JSX.Element {
  const { message } = COPY_RULES[problem]
  const { heading, hint, button } = COPY_MESSAGES[message]
  const [wasInitiallyReported] = useState(wasReported)
  const hasLateConfirmation = message === 'stopped' && wasReported && !wasInitiallyReported
  const shownHint = message === 'stopped' && wasReported ? COPY_MESSAGES.stopped.reportedHint : hint
  const reportUrl =
    message === 'stopped' && !wasReported
      ? githubIssueUrls(new Error(heading), 'bug', `Game data error: ${problem}`, undefined, [
          `**Site version:** ${__APP_VERSION__}`,
        ]).newIssueUrl
      : null
  function tryAgain(): void {
    if (message === 'reload') window.location.reload()
    else {
      restart()
      onRetry?.()
    }
  }
  return (
    <StatusNotice
      heading={heading}
      hint={
        hasLateConfirmation ? (
          <span style={{ display: 'grid' }}>
            <span aria-hidden="true" style={{ gridArea: '1 / 1', visibility: 'hidden' }}>
              {hint}
            </span>
            <span style={{ gridArea: '1 / 1' }}>{shownHint}</span>
          </span>
        ) : (
          shownHint
        )
      }
      isCompact={isCompact}
      actions={
        (button || reportUrl || additionalActions) && (
          <>
            {button && (
              <button type="button" className="btn-primary-sm" onClick={tryAgain}>
                {button}
              </button>
            )}
            {(reportUrl || hasLateConfirmation) && (
              <a
                className="btn-ghost-sm"
                href={reportUrl ?? undefined}
                aria-hidden={hasLateConfirmation || undefined}
                style={hasLateConfirmation ? { visibility: 'hidden' } : undefined}
                target="_blank"
                rel="noopener noreferrer"
              >
                Report a bug
              </a>
            )}
            {additionalActions}
          </>
        )
      }
    />
  )
}

import type { JSX, ReactNode } from 'react'
import { COPY_NOTICES } from '../lib/browserCopy/copyNotices'
import type { CopyProblem } from '../lib/browserCopy/copyProblems'
import { githubIssueUrls } from '../lib/githubIssue'
import { StatusNotice } from './StatusNotice'

interface CopyProblemNoticeProps {
  problem: CopyProblem
  restart: () => void
  onRetry?: () => void
  additionalActions?: ReactNode
  isCompact?: boolean
}

export function CopyProblemNotice({
  problem,
  restart,
  onRetry,
  additionalActions,
  isCompact,
}: CopyProblemNoticeProps): JSX.Element {
  const { heading, hint, button, canReport } = COPY_NOTICES[problem]
  const reportUrl = canReport
    ? githubIssueUrls(new Error(heading), 'bug', `Game data error: ${problem}`, undefined, [
        `**Site version:** ${__APP_VERSION__}`,
      ]).newIssueUrl
    : null
  function tryAgain(): void {
    if (button?.action === 'reload') window.location.reload()
    else {
      restart()
      onRetry?.()
    }
  }
  return (
    <StatusNotice
      heading={heading}
      hint={hint}
      isCompact={isCompact}
      actions={
        (button || reportUrl || additionalActions) && (
          <>
            {button && (
              <button type="button" className="btn-primary-sm" onClick={tryAgain}>
                {button.label}
              </button>
            )}
            {reportUrl && (
              <a
                className="btn-ghost-sm"
                href={reportUrl}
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

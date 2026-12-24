import type { JSX } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { SeparatedFacts } from '../../../components'
import { REPOSITORY_URL } from '../../../lib/githubIssue'
import { SITE_PATCH_NOTES } from '../data/sitePatchNotes'
import { formattedPatchDate, latestPatchNoteDate } from '../patchNoteDates'

export function LandingFooter(): JSX.Element {
  return (
    <footer className="landing-footer num">
      <SeparatedFacts
        facts={[
          `v${__APP_VERSION__}`,
          `updated ${formattedPatchDate(latestPatchNoteDate(SITE_PATCH_NOTES))}`,
          <a
            className="landing-footer-link"
            href={REPOSITORY_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>GitHub</span>
            <ArrowUpRight size={12} />
          </a>,
        ]}
      />
    </footer>
  )
}

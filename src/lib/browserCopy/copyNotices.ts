import type { CopyProblem } from './copyProblems'

interface CopyNotice {
  heading: string
  hint: string
  button: { action: 'restart' | 'reload'; label: string } | null
  canReport: boolean
}

const retry = { action: 'restart', label: 'Retry' } as const
const reload = { action: 'reload', label: 'Reload' } as const
const download = {
  heading: 'The game data could not be downloaded.',
  hint: 'Check your connection.',
  button: retry,
  canReport: false,
}
const mismatch = {
  heading: 'This page and the published game data do not match.',
  hint: 'One of them was updated. Reload the page. If that does not help, try again in a few minutes.',
  button: reload,
  canReport: false,
}
const stopped = {
  heading: 'The game data stopped working.',
  hint: '',
  button: retry,
  canReport: true,
}

export const COPY_NOTICES: Record<CopyProblem, CopyNotice> = {
  'unsupported-browser': {
    heading: 'This browser cannot open the game data.',
    hint: 'Update it, or use a current Chrome, Edge, Firefox or Safari.',
    button: null,
    canReport: false,
  },
  'storage-refused': {
    heading: 'This browser does not let the site keep its game data.',
    hint: 'Leave private browsing or allow storage for this site.',
    button: retry,
    canReport: false,
  },
  'no-room': {
    heading: 'There is too little free space for the game data.',
    hint: 'Free some space.',
    button: retry,
    canReport: false,
  },
  'copy-unreachable': download,
  'download-stopped': download,
  'download-damaged': download,
  'file-missing': download,
  'code-not-loaded': {
    ...download,
    hint: 'Check your connection. The site may have been updated.',
    button: reload,
  },
  'page-was-closed': {
    heading:
      'The browser closed this page while the game data was open, perhaps for lack of memory.',
    hint: 'Close other tabs or apps first.',
    button: { action: 'restart', label: 'Open the game data again' },
    canReport: false,
  },
  'other-answer-shapes': mismatch,
  'unknown-format': mismatch,
  'malformed-description': stopped,
  'would-not-open': stopped,
  'opening-too-slow': stopped,
  'worker-stopped': stopped,
  'answer-failed': stopped,
  'answer-too-slow': stopped,
}

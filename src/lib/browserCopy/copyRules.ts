import type { CopyProblem } from './copyProblems'

interface CopyRule {
  secondTry: 'connection' | 'reload-files' | 'worker' | 'closed-page' | 'none' | 'memory'
  message: 'download' | 'stopped' | 'keeps-closing' | 'reload' | 'too-old'
  isSent: boolean | 'online'
}

const connection = { secondTry: 'connection', message: 'download', isSent: 'online' } as const
const download = { secondTry: 'reload-files', message: 'download', isSent: true } as const
const worker = { secondTry: 'worker', message: 'stopped', isSent: true } as const
const reload = { secondTry: 'none', message: 'reload', isSent: true } as const

export const COPY_RULES: Record<CopyProblem, CopyRule> = {
  'copy-unreachable': connection,
  'download-stopped': connection,
  'download-damaged': download,
  'file-missing': download,
  'malformed-description': { ...download, message: 'stopped' },
  'would-not-open': worker,
  'opening-too-slow': worker,
  'worker-stopped': worker,
  'answer-failed': worker,
  'answer-too-slow': worker,
  'page-was-closed': { secondTry: 'closed-page', message: 'keeps-closing', isSent: true },
  'other-answer-shapes': reload,
  'unknown-format': reload,
  'code-not-loaded': { ...reload, isSent: 'online' },
  'unsupported-browser': { secondTry: 'none', message: 'too-old', isSent: false },
  'storage-refused': { secondTry: 'memory', message: 'stopped', isSent: false },
  'storage-failed': { secondTry: 'memory', message: 'stopped', isSent: true },
  'no-room': { secondTry: 'memory', message: 'stopped', isSent: true },
}

interface CopyMessage {
  heading: string
  hint: string
  reportedHint?: string
  button: 'Retry' | 'Reload' | 'Try again' | null
}

export const COPY_MESSAGES = {
  download: {
    heading: 'The game data could not be downloaded.',
    hint: 'Check your connection, then retry.',
    button: 'Retry',
  },
  stopped: {
    heading: 'The game data stopped working.',
    hint: 'If the problem continues, please report a bug.',
    reportedHint: 'An error report was sent automatically.',
    button: 'Retry',
  },
  'keeps-closing': {
    heading: 'This page keeps closing while loading the game data.',
    hint: 'Your device may be short of memory. Close other tabs or apps, then try again.',
    button: 'Try again',
  },
  reload: {
    heading: 'The site has been updated.',
    hint: 'Reload the page to get the game data. If reloading does not help, try again in a few minutes.',
    button: 'Reload',
  },
  'too-old': {
    heading: 'This browser cannot open the game data.',
    hint: 'Update the browser, or use a current Chrome, Edge, Firefox or Safari.',
    button: null,
  },
} satisfies Record<CopyRule['message'], CopyMessage>

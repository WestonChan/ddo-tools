import type { Socket } from '../../queries/sockets'

const WORDS_KEPT_LOWERCASE = new Set(['of'])

function titleCasedLabel(label: string): string {
  return label
    .split(' ')
    .map((word, i) =>
      i > 0 && WORDS_KEPT_LOWERCASE.has(word)
        ? word
        : word.replace(/[a-z]/, (letter) => letter.toUpperCase()),
    )
    .join(' ')
}

export function slotName({
  kind,
  label,
  name,
}: Pick<Socket, 'kind' | 'label'> & { name?: string | null }): string {
  if (name) return name
  const casedLabel = titleCasedLabel(label)
  return kind === 'augment_socket' ? `${casedLabel} Augment Slot` : casedLabel
}

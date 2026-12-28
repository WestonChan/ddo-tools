export function parsedBrowserArguments(args) {
  const playwrightArguments = []
  let shard
  let hasTestList = false
  for (let index = 0; index < args.length; index++) {
    const argument = args[index]
    if (argument === '--') {
      playwrightArguments.push(...args.slice(index))
      break
    }
    if (argument === '--test-list' || argument.startsWith('--test-list=')) hasTestList = true
    if (argument !== '--shard' && !argument.startsWith('--shard=')) {
      playwrightArguments.push(argument)
      continue
    }
    if (shard) throw new Error('Specify --shard only once')
    const fraction = argument === '--shard' ? args[++index] : argument.slice('--shard='.length)
    const match = /^(\d+)\/(\d+)$/.exec(fraction)
    const number = Number(match?.[1])
    const count = Number(match?.[2])
    if (!match || !Number.isSafeInteger(count) || number < 1 || number > count)
      throw new Error('Expected --shard=N/M with whole numbers 1 <= N <= M')
    shard = { number, count }
  }
  if (shard && hasTestList) throw new Error('Cannot combine --shard with --test-list')
  return { playwrightArguments, shard }
}

function fileCards(file) {
  const cards = []
  function visit(suite, titles, cardsByProject) {
    for (const spec of suite.specs) {
      for (const { projectName, projectId = projectName } of spec.tests) {
        let card = cardsByProject?.get(projectId)
        if (!card) {
          card = []
          cards.push(card)
          cardsByProject?.set(projectId, card)
        }
        card.push([`[${projectName}]`, spec.file, ...titles, spec.title].join(' › '))
      }
    }
    for (const child of suite.suites ?? []) {
      visit(child, child.title ? [...titles, child.title] : titles, cardsByProject ?? new Map())
    }
  }
  visit(file, [])
  return cards
}

export function shardTestList(suites, { number, count }) {
  const lines = suites
    .flatMap(fileCards)
    .filter((_, index) => index % count === number - 1)
    .flat()
  if (!lines.length) throw new Error(`Shard ${number}/${count} has no tests`)
  return lines
}

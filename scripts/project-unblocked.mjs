import { spawnSync } from 'node:child_process'

export const DECISION_LABEL = 'needs-decision'
const OWNER = 'WestonChan'
const PROJECT_NUMBER = 2
const BACKLOG = 'Backlog'
const COMPLETE_CONNECTIONS = ['blockedBy', 'labels', 'subIssues']

const LISTING_QUERY = `
query($owner: String!, $number: Int!, $endCursor: String) {
  user(login: $owner) {
    projectV2(number: $number) {
      field(name: "Status") { ... on ProjectV2SingleSelectField { options { name } } }
      items(first: 100, after: $endCursor) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } }
          content {
            __typename
            ... on DraftIssue { title }
            ... on PullRequest { title }
            ... on Issue {
              number
              title
              repository { name }
              labels(first: 50) { totalCount nodes { name } }
              blockedBy(first: 50) { totalCount nodes { number state repository { name } } }
              subIssues(first: 100) { totalCount nodes { number state repository { name } } }
              parent { number repository { name } }
            }
          }
        }
      }
    }
  }
}`

const issueReference = (issue) => `${issue.repository.name}#${issue.number}`
const isOpen = (issue) => issue.state === 'OPEN'
const joinedReferences = (issues) => issues.map(issueReference).join(', ')

function listingProblems(project, projectItems) {
  const problems = []
  const statusNames = project.field.options.map((option) => option.name)
  if (!statusNames.includes(BACKLOG))
    problems.push(`The project has no Status named '${BACKLOG}'; it has: ${statusNames.join(', ')}`)
  const { totalCount } = project.items
  if (projectItems.length !== totalCount)
    problems.push(`${projectItems.length} of ${totalCount} project items were read`)
  const isIssue = (item) => item.content?.__typename === 'Issue'
  for (const { content } of projectItems.filter((item) => !isIssue(item)))
    problems.push(`Not an issue: ${content?.__typename ?? 'hidden item'} "${content?.title ?? ''}"`)
  for (const { content, fieldValueByName } of projectItems.filter(isIssue)) {
    const reference = issueReference(content)
    if (!fieldValueByName) problems.push(`${reference} has no status`)
    for (const name of COMPLETE_CONNECTIONS) {
      const { nodes, totalCount: expectedCount } = content[name]
      if (nodes.length !== expectedCount)
        problems.push(`${reference}: ${nodes.length} of ${expectedCount} ${name} were read`)
    }
  }
  return problems
}

export function unblockedBacklog(listingJson) {
  const projectPages = JSON.parse(listingJson).map((page) => page.data.user.projectV2)
  const projectItems = projectPages.flatMap((page) => page.items.nodes)
  const problems = listingProblems(projectPages[0], projectItems)
  if (problems.length) throw new Error(problems.join('\n'))

  const issues = projectItems.map((item) => ({
    ...item.content,
    reference: issueReference(item.content),
    status: item.fieldValueByName.name,
  }))
  const issuesByReference = new Map(issues.map((issue) => [issue.reference, issue]))

  const isHeld = (issue) =>
    issue.blockedBy.nodes.some(isOpen) ||
    issue.labels.nodes.some((label) => label.name === DECISION_LABEL) ||
    isHeldByEpic(issue)
  const isHeldByEpic = ({ parent }) => {
    const epic = parent && issuesByReference.get(issueReference(parent))
    return Boolean(epic) && isHeld(epic)
  }

  const reasonToMove = (issue) => {
    if (issue.subIssues.nodes.length) {
      const openChunks = issue.subIssues.nodes.filter(isOpen)
      if (!openChunks.length) return 'no chunk is open'
      const chunkStatus = (chunk) => issuesByReference.get(issueReference(chunk))?.status
      const missingChunks = openChunks.filter((chunk) => !chunkStatus(chunk))
      if (missingChunks.length)
        return `chunks not on the project: ${joinedReferences(missingChunks)}`
      const movedChunks = openChunks.filter((chunk) => chunkStatus(chunk) !== BACKLOG)
      return movedChunks.length ? `chunks not in Backlog: ${joinedReferences(movedChunks)}` : null
    }
    return issue.blockedBy.nodes.length
      ? `every blocker is closed: ${joinedReferences(issue.blockedBy.nodes)}`
      : 'no blocked-by link'
  }

  return issues
    .filter((issue) => issue.status === BACKLOG && !isHeld(issue))
    .map((issue) => ({
      reference: issue.reference,
      title: issue.title,
      reason: reasonToMove(issue),
    }))
    .filter((issue) => issue.reason)
}

function projectListingJson() {
  const listing = spawnSync(
    'gh',
    [
      ...['api', 'graphql', '--paginate', '--slurp'],
      ...['-f', `query=${LISTING_QUERY}`],
      ...['-f', `owner=${OWNER}`, '-F', `number=${PROJECT_NUMBER}`],
    ],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
  )
  if (listing.error) throw listing.error
  if (listing.status !== 0) throw new Error(listing.stderr || listing.stdout)
  return listing.stdout
}

if (import.meta.main) {
  try {
    if (process.argv.length > 2) {
      console.error('usage: node scripts/project-unblocked.mjs')
      process.exit(2)
    }
    const unblocked = unblockedBacklog(projectListingJson())
    for (const { reference, title, reason } of unblocked)
      console.log(`${reference}  ${title}  (${reason})`)
    console.log(
      `${unblocked.length} in Backlog with nothing holding them. A hold is an open blocked-by link or the label "${DECISION_LABEL}", on the item or its epic.`,
    )
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

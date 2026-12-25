import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DECISION_LABEL, unblockedBacklog } from './project-unblocked.mjs'

const capturedListing = readFileSync(
  new URL('./fixtures/project-listing.json', import.meta.url),
  'utf8',
)

const connection = (nodes) => ({ totalCount: nodes.length, nodes })
const reference = (number, state = 'OPEN', name = 'ddo-tools') => ({
  number,
  state,
  repository: { name },
})
const projectItem = (
  number,
  { status = 'Backlog', labels = [], blockedBy = [], subIssues = [], parent = null } = {},
) => ({
  fieldValueByName: status && { name: status },
  content: {
    __typename: 'Issue',
    number,
    title: `issue ${number}`,
    repository: { name: 'ddo-tools' },
    labels: connection(labels.map((name) => ({ name }))),
    blockedBy: connection(blockedBy),
    subIssues: connection(subIssues),
    parent,
  },
})
const listingPage = (totalCount, nodes, statusNames = ['Backlog', 'Ready', 'Done']) => ({
  data: {
    user: {
      projectV2: {
        field: { options: statusNames.map((name) => ({ name })) },
        items: { totalCount, nodes },
      },
    },
  },
})
const listingJson = (...items) => JSON.stringify([listingPage(items.length, items)])
const listedReferences = (json) => unblockedBacklog(json).map((item) => item.reference)

test('lists the captured items whose blockers have closed or were never linked', () => {
  const listed = new Map(unblockedBacklog(capturedListing).map((item) => [item.reference, item]))
  assert.match(listed.get('ddo-data#134').reason, /^every blocker is closed: ddo-/)
  assert.equal(listed.get('ddo-data#139').reason, 'no blocked-by link')
})

test('leaves out captured chunks of a blocked epic and items that are not in Backlog', () => {
  const listed = listedReferences(capturedListing)
  assert.ok(!listed.includes('ddo-tools#73'))
  assert.ok(!listed.includes('ddo-tools#72'))
  assert.ok(!listed.includes('ddo-data#13'))
})

test('reads every page and keeps board order', () => {
  const json = JSON.stringify([
    listingPage(3, [projectItem(9), projectItem(2, { status: 'Ready' })]),
    listingPage(3, [projectItem(4)]),
  ])
  assert.deepEqual(listedReferences(json), ['ddo-tools#9', 'ddo-tools#4'])
})

test('one open blocker holds an item however many have closed', () => {
  const blockedBy = [reference(1, 'CLOSED'), reference(1, 'OPEN', 'ddo-data')]
  assert.deepEqual(listedReferences(listingJson(projectItem(5, { blockedBy }))), [])
})

test('the decision label holds an item, and any other label does not', () => {
  const json = listingJson(
    projectItem(5, { labels: [DECISION_LABEL] }),
    projectItem(6, { labels: ['bug'] }),
  )
  assert.deepEqual(listedReferences(json), ['ddo-tools#6'])
})

test('an epic held by a link or the label holds its chunks', () => {
  const json = listingJson(
    projectItem(1, { blockedBy: [reference(9)], subIssues: [reference(2)] }),
    projectItem(2, { parent: reference(1) }),
    projectItem(3, { labels: [DECISION_LABEL], subIssues: [reference(4)] }),
    projectItem(4, { parent: reference(3) }),
  )
  assert.deepEqual(listedReferences(json), [])
})

test('an epic whose open chunks are all in Backlog is right to be there', () => {
  const json = listingJson(
    projectItem(1, { subIssues: [reference(2), reference(3, 'CLOSED')] }),
    projectItem(2, { parent: reference(1), labels: [DECISION_LABEL] }),
    projectItem(3, { status: 'Done', parent: reference(1) }),
  )
  assert.deepEqual(listedReferences(json), [])
})

test('an epic is listed once a chunk has moved on or none is left open', () => {
  const json = listingJson(
    projectItem(1, { subIssues: [reference(2)] }),
    projectItem(2, { status: 'Ready', parent: reference(1) }),
    projectItem(3, { subIssues: [reference(4, 'CLOSED')] }),
  )
  assert.deepEqual(
    unblockedBacklog(json).map((item) => [item.reference, item.reason]),
    [
      ['ddo-tools#1', 'chunks not in Backlog: ddo-tools#2'],
      ['ddo-tools#3', 'no chunk is open'],
    ],
  )
})

test('refuses a listing that is cut short, naming every place at once', () => {
  const item = projectItem(5)
  item.content.blockedBy.totalCount = 51
  item.content.labels.totalCount = 51
  const json = JSON.stringify([listingPage(2, [item])])
  assert.throws(
    () => unblockedBacklog(json),
    (error) =>
      [
        '1 of 2 project items',
        'ddo-tools#5: 0 of 51 blockedBy',
        'ddo-tools#5: 0 of 51 labels',
      ].every((text) => error.message.includes(text)),
  )
})

test('names a chunk that is missing from the project instead of calling it moved', () => {
  const json = listingJson(projectItem(1, { subIssues: [reference(2)] }))
  assert.equal(unblockedBacklog(json)[0].reason, 'chunks not on the project: ddo-tools#2')
})

test('refuses an item that is not an issue or has no status, naming each', () => {
  const draft = {
    fieldValueByName: { name: 'Backlog' },
    content: { __typename: 'DraftIssue', title: 'a loose thought' },
  }
  const json = listingJson(draft, projectItem(5, { status: null }))
  assert.throws(
    () => unblockedBacklog(json),
    (error) =>
      error.message.includes('Not an issue: DraftIssue "a loose thought"') &&
      error.message.includes('ddo-tools#5 has no status'),
  )
})

test('refuses a project whose Backlog status is gone', () => {
  const json = JSON.stringify([listingPage(1, [projectItem(5)], ['Later', 'Ready'])])
  assert.throws(() => unblockedBacklog(json), /no Status named 'Backlog'; it has: Later, Ready/)
})

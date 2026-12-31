import type { ApiSocket } from '../../../lib/api'
import { expect, it } from 'vitest'
import openapi from '../../../lib/api/openapi/v1.json'
import { legacyApiAnswer } from '../../../test/legacyApiAnswer'
import { apiFixture } from '../../../test/apiFixture'
import purpleAugmentsResponse from './fixtures/augments-page-purple-socket.json'
import { SOCKET_RESPONSE_FIELDS, SOCKET_UNSHOWN_KEYS, toSocket } from './sockets'

it('accounts for every served socket field', () => {
  expect([...Object.keys(SOCKET_RESPONSE_FIELDS), ...SOCKET_UNSHOWN_KEYS].sort()).toEqual(
    Object.keys(openapi.components.schemas.SocketResponse.properties).sort(),
  )
})

const capturedSocket = apiFixture(purpleAugmentsResponse.augments[0].grants_sockets[0])
const legacySocket = legacyApiAnswer(capturedSocket, 'grants_sockets') as ApiSocket

it.each([
  ...Object.keys(SOCKET_RESPONSE_FIELDS).map(
    (field) => ['current', field, capturedSocket] as const,
  ),
  ...['slot_type_slug', 'label', 'kind', 'crafting_system'].map(
    (field) => ['legacy', field, legacySocket] as const,
  ),
])('rejects a %s granted socket without %s', (_, field, capture) => {
  const socket = structuredClone(capture)
  Reflect.deleteProperty(socket, field)
  expect(() => toSocket(socket as ApiSocket, '/v1/augments', 'grants_sockets[0].')).toThrow(
    `grants_sockets[0].${field}`,
  )
})

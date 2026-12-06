import type { ApiSocket } from '../../../lib/api'
import { expect, it } from 'vitest'
import openapi from '../../../lib/api/openapi/v1.json'
import { apiFixture } from '../../../test/apiFixture'
import purpleAugmentsResponse from './fixtures/augments-page-purple-socket.json'
import { SOCKET_RESPONSE_FIELDS, SOCKET_UNSHOWN_KEYS, toSocket } from './sockets'

it('accounts for every served socket field', () => {
  expect([...Object.keys(SOCKET_RESPONSE_FIELDS), ...SOCKET_UNSHOWN_KEYS].sort()).toEqual(
    Object.keys(openapi.components.schemas.SocketResponse.properties).sort(),
  )
})

it.each(Object.keys(SOCKET_RESPONSE_FIELDS))('rejects a granted socket without %s', (field) => {
  const socket = apiFixture(structuredClone(purpleAugmentsResponse.augments[0].grants_sockets[0]))
  Reflect.deleteProperty(socket, field)
  expect(() => toSocket(socket as ApiSocket, '/v1/augments', 'grants_sockets[0].')).toThrow(
    `grants_sockets[0].${field}`,
  )
})

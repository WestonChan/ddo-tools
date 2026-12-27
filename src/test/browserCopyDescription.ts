import openapi from '../lib/api/openapi/v1.json'
import published from '../lib/browserCopy/fixtures/beforeItemSearch.json'
import { answerShapes } from './answerShapes'

export const browserCopyDescription = { ...published, answer_shapes: answerShapes(openapi) }

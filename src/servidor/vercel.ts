import type { IncomingMessage, ServerResponse } from 'node:http'
import { responder } from './no.ts'

declare const __MOLDE__: string

export default (req: IncomingMessage, res: ServerResponse) => responder(req, res, __MOLDE__)

// RNCWEB

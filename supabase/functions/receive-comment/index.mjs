import { ingressEnvironment } from '../_shared/public-ingress.mjs'
import { receiveComment } from './handler.mjs'

Deno.serve(receiveComment(ingressEnvironment(Deno.env)))

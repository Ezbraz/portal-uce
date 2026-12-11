import { ingressEnvironment } from '../_shared/public-ingress.mjs'
import { receiveProposal } from './handler.mjs'

Deno.serve(receiveProposal(ingressEnvironment(Deno.env)))

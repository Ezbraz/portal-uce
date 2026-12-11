import { uploadProjectMaterial } from './handler.mjs'
import { materialServer } from './server.mjs'

Deno.serve(uploadProjectMaterial(materialServer(Deno.env)))

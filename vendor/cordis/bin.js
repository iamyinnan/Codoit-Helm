#!/usr/bin/env node

import { Context } from '@codoit/cordis'
import { pathToFileURL } from 'node:url'
import Loader from '@codoit/cordis-plugin-loader'

const ctx = new Context()
ctx.baseUrl = pathToFileURL(process.cwd()).href + '/'

await ctx.plugin(Loader)
await ctx.loader.create({
  name: '@codoit/cordis-plugin-include',
  config: {
    path: './cordis.yml',
  },
})

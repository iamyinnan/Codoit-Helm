import { describe, expect, it } from 'vitest'
import { Context } from '@codoit/cordis'
import * as SlotsInvariant from '@codoit/cdh-client-ui-slots/invariant'
import InvariantRegistry from '@codoit/cdh-invariants'

describe('invariant companion', () => {
  it('registers under the package name with an empty installer', async () => {
    const ctx = new Context()
    await ctx.plugin(InvariantRegistry, { enabled: true })
    await expect(ctx.plugin(SlotsInvariant).await()).resolves.toBeDefined()
  })
})

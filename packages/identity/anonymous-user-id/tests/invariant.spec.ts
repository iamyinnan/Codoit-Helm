import { describe, expect, it } from 'vitest'
import { Context } from '@codoit/cordis'
import InvariantRegistry from '@codoit/cdh-invariants'
import * as UserIdInvariant from '@codoit/cdh-anonymous-user-id/invariant'

describe('invariant companion', () => {
  it('registers the package ownership with an empty installer', async () => {
    const ctx = new Context()
    await ctx.plugin(InvariantRegistry, { enabled: true })
    await expect(ctx.plugin(UserIdInvariant).await()).resolves.toBeDefined()
  })
})

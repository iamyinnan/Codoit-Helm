import { describe, expect, it } from 'vitest'
import { Context } from '@codoit/cordis'
import * as WorkspaceInvariant from '@codoit/cdh-client-ui-workspace/invariant'
import InvariantRegistry from '@codoit/cdh-invariants'

describe('invariant companion', () => {
  it('registers under the package name with an empty installer', async () => {
    const ctx = new Context()
    await ctx.plugin(InvariantRegistry, { enabled: true })
    await expect(ctx.plugin(WorkspaceInvariant).await()).resolves.toBeDefined()
  })

  it('node-half apply is a no-op host placeholder', async () => {
    const { apply } = await import('@codoit/cdh-client-ui-workspace')
    apply()
    expect(true).toBe(true) // reaching here without throw is the contract
  })
})

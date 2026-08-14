/**
 * Package-owned invariant companion for `@codoit/cdh-agent-loop-testkit`.
 * @module @codoit/cdh-agent-loop-testkit/invariant
 */

/* jscpd:ignore-start */
import type { Context } from '@codoit/cordis'
import type { InvariantInstaller } from '@codoit/cdh-invariants'

const PACKAGE_NAME = '@codoit/cdh-agent-loop-testkit'

/** Cordis companion plugin name. */
export const name = 'agent-loop-testkit-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/**
 * No runtime invariant: this test-support package owns no production event stream or mutable data;
 * consuming test suites exercise its behavior.
 */
const install: InvariantInstaller = () => {}

/**
 * Register this package's invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
/* jscpd:ignore-end */

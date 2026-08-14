/** Package-owned invariant companion. @module @codoit/cdh-message-feedback/invariant */

/* jscpd:ignore-start */
import type { Context } from '@codoit/cordis'
import type { InvariantInstaller } from '@codoit/cdh-invariants'

const PACKAGE_NAME = '@codoit/cdh-message-feedback'

/** Cordis companion plugin name. */
export const name = 'message-feedback-invariant'
/** Services required before the companion can reserve and check package ownership. */
export const inject = ['invariants']

/**
 * No runtime invariant: the private typed writer owns current row mutations,
 * the domain schema validates rows on reopen, and no second authority exists.
 */
const install: InvariantInstaller = Object.assign(() => {}, { inject: ['messageFeedback'] })

/**
 * Register this package's invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
/* jscpd:ignore-end */

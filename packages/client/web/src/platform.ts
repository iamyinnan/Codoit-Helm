/**
 * Shared browser platform modules. Seeding, bundling externals, and Vite
 * aliases consume this list so their module identities cannot drift.
 * @module @codoit/cdh-client-web/src/platform
 */

/** The module specifiers the shell shares into the frozen module table. */
export const PLATFORM_MODULES = [
  'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@codoit/cordis',
  '@codoit/cdh-client-ui-slots',
  '@codoit/cdh-client-web-react',
  '@codoit/cdh-client-ui-primitives',
  '@codoit/cdh-client-ui-attachment',
  '@codoit/cdh-client-schema-form',
] as const

/** One platform module specifier (a seed-table key). */
export type PlatformModule = (typeof PLATFORM_MODULES)[number]

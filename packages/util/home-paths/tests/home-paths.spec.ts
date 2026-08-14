import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_CDH_HOME_DISPLAY,
  CDH_HOME_DIR_NAME,
  canonicalizeWatchPath,
  defaultCodoitHome,
  codoitHomeDisplay,
  codoitHomePath,
  expandHomePath,
  resolveCodoitHome,
} from '@codoit/cdh-home-paths'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('codoit path helpers', () => {
  it('owns the shared default Codoit-Helm home directory name', () => {
    expect(CDH_HOME_DIR_NAME).toBe('.codoit')
    expect(DEFAULT_CDH_HOME_DISPLAY).toBe('~/.codoit')
    expect(defaultCodoitHome()).toBe(join(homedir(), '.codoit'))
  })

  it('expands tilde paths without changing non-tilde paths', () => {
    expect(expandHomePath('~')).toBe(homedir())
    expect(expandHomePath('~/.codoit')).toBe(join(homedir(), '.codoit'))
    expect(expandHomePath('~\\.codoit')).toBe(join(homedir(), '.codoit'))
    expect(expandHomePath('/tmp/.codoit')).toBe('/tmp/.codoit')
    expect(expandHomePath('~other/.codoit')).toBe('~other/.codoit')
  })

  it('resolves explicit path before CDH_HOME and the default', () => {
    const envHome = join(homedir(), 'env-codoit')

    expect(resolveCodoitHome('/tmp/explicit-codoit', { CDH_HOME: '~/env-codoit' })).toBe(resolve('/tmp/explicit-codoit'))
    expect(resolveCodoitHome(undefined, { CDH_HOME: '~/env-codoit' })).toBe(envHome)
    expect(resolveCodoitHome(undefined, {})).toBe(defaultCodoitHome())
  })

  it('treats an empty or whitespace-only CDH_HOME as unset', () => {
    expect(resolveCodoitHome(undefined, { CDH_HOME: '' })).toBe(defaultCodoitHome())
    expect(resolveCodoitHome(undefined, { CDH_HOME: '   ' })).toBe(defaultCodoitHome())
  })

  it('joins child segments onto the resolved CDH_HOME', () => {
    vi.stubEnv('CDH_HOME', '~/env-codoit')
    expect(codoitHomePath()).toBe(join(homedir(), 'env-codoit'))
    expect(codoitHomePath('storages', 'cache')).toBe(join(homedir(), 'env-codoit', 'storages', 'cache'))
  })

  it('labels a resolved home by whether it is the default root', () => {
    expect(codoitHomeDisplay(resolve(defaultCodoitHome()))).toBe('~/.codoit')
    expect(codoitHomeDisplay('/some/other/root')).toBe('$CDH_HOME')
  })

  it('canonicalizes a watcher ancestor while preserving a missing suffix', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cdh-watch-path-'))
    const target = join(root, 'target')
    const alias = join(root, 'alias')
    try {
      await mkdir(target)
      await symlink(target, alias, process.platform === 'win32' ? 'junction' : 'dir')
      await expect(canonicalizeWatchPath(join(alias, 'later', 'config.yml'))).resolves.toBe(
        join(await realpath(target), 'later', 'config.yml'),
      )
      const file = join(root, 'file')
      await writeFile(file, 'not a directory')
      await expect(canonicalizeWatchPath(join(file, 'child'))).rejects.toMatchObject({ code: 'ENOTDIR' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

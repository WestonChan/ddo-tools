import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

interface PackageManifest {
  version?: string
}

interface PackageLock {
  version?: string
  packages?: Record<string, { version?: string }>
}

interface PackageVersionDeclarations {
  manifestVersion: string | undefined
  lockVersion: string | undefined
  lockRootPackageVersion: string | undefined
}

function packageVersionDisagreements({
  manifestVersion,
  lockVersion,
  lockRootPackageVersion,
}: PackageVersionDeclarations): string[] {
  const hasOneVersionEverywhere =
    manifestVersion !== undefined &&
    lockVersion === manifestVersion &&
    lockRootPackageVersion === manifestVersion
  if (hasOneVersionEverywhere) return []
  return [
    [
      'the three package versions must be the same:',
      `package.json version is ${quotedVersion(manifestVersion)},`,
      `package-lock.json version is ${quotedVersion(lockVersion)},`,
      `package-lock.json packages[""].version is ${quotedVersion(lockRootPackageVersion)}`,
    ].join(' '),
  ]
}

function quotedVersion(version: string | undefined): string {
  return version === undefined ? 'missing' : `"${version}"`
}

const agreeingDeclarations: PackageVersionDeclarations = {
  manifestVersion: '0.0.149',
  lockVersion: '0.0.149',
  lockRootPackageVersion: '0.0.149',
}

it.each([
  ['a package.json bumped without its lock file', { manifestVersion: '0.0.150' }],
  ['a lock file whose top-level version stayed behind', { lockVersion: '0.0.148' }],
  ['a lock file whose root package version stayed behind', { lockRootPackageVersion: '0.0.148' }],
  ['a lock file with no top-level version', { lockVersion: undefined }],
  ['a lock file with no root package version', { lockRootPackageVersion: undefined }],
  [
    'no version in any of the three',
    { manifestVersion: undefined, lockVersion: undefined, lockRootPackageVersion: undefined },
  ],
])('rejects %s', (_, changedDeclaration) => {
  expect(
    packageVersionDisagreements({ ...agreeingDeclarations, ...changedDeclaration }),
  ).not.toEqual([])
})

it('names all three values when they disagree', () => {
  expect(
    packageVersionDisagreements({
      manifestVersion: '0.0.150',
      lockVersion: '0.0.149',
      lockRootPackageVersion: undefined,
    }),
  ).toEqual([
    'the three package versions must be the same: package.json version is "0.0.150", package-lock.json version is "0.0.149", package-lock.json packages[""].version is missing',
  ])
})

it('accepts one version declared in all three places', () => {
  expect(packageVersionDisagreements(agreeingDeclarations)).toEqual([])
})

it('declares one version in package.json and both places in package-lock.json', () => {
  const packageManifest: PackageManifest = JSON.parse(readFileSync('package.json', 'utf8'))
  const packageLock: PackageLock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
  expect(
    packageVersionDisagreements({
      manifestVersion: packageManifest.version,
      lockVersion: packageLock.version,
      lockRootPackageVersion: packageLock.packages?.['']?.version,
    }),
  ).toEqual([])
})

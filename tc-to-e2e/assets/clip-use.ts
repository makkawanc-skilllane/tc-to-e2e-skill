/**
 * `test.use` options for specs whose clips go into the evidence report: 1920x1080 page and
 * video, recorded per `E2E_VIDEO` (`all` / `failures`; unset = no video, and StepEvidence
 * records nothing). Set the time zone and locale your users see so dates on screen match.
 *
 *   test.use(clipUse({ timezoneId: 'Asia/Bangkok', locale: 'th-TH' }))
 *
 * Slow step for clips a customer watches: `E2E_SLOW_MO=500` pauses between Playwright
 * actions. Only on a recorded run; a plain run never slows down.
 */
const CLIP = { width: 1920, height: 1080 }

const videoMode =
  process.env.E2E_VIDEO === 'all'
    ? ('on' as const)
    : process.env.E2E_VIDEO === 'failures'
      ? ('retain-on-failure' as const)
      : ('off' as const)

export const SLOW_MO = process.env.E2E_VIDEO
  ? Number(process.env.E2E_SLOW_MO ?? 0)
  : 0

/** Multiply a test's own `test.setTimeout` by this; `test.slow()` covers the default one. */
export const SLOW_FACTOR = SLOW_MO > 0 ? 3 : 1

/**
 * `launchOptions` in `test.use` replaces the config's as a whole — pass the config's own
 * Chromium args here so slowMo does not drop them.
 */
export const clipUse = (
  place: { timezoneId: string; locale: string },
  launchArgs: string[] = [],
) => ({
  viewport: CLIP,
  video: { mode: videoMode, size: CLIP },
  ...place,
  ...(SLOW_MO > 0
    ? { launchOptions: { args: launchArgs, slowMo: SLOW_MO } }
    : {}),
})

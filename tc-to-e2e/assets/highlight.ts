import type { Locator } from '@playwright/test'

/**
 * Orange box for evidence clips: draw it on the element BEFORE every action (click, hover,
 * picking an option) and on what each Expected checks, so a viewer sees what was done and
 * what was verified. Only active when `E2E_VIDEO` is set; on a plain run every call is a
 * no-op.
 *
 *   await click(page.getByRole('button', { name: 'บันทึก' }))   // box, then click
 *   await focusOn(heading, firstRow)                             // boxes, then evidence.record
 *
 * - `outline`, not `border`: an outline never moves anything, so the box cannot change the
 *   layout under test, and no element is injected that a locator could pick up.
 * - Scrolls the element to the MIDDLE of the viewport first: Playwright's "visible" does not
 *   mean "on screen", so a passing check on a row below the fold would otherwise be boxed
 *   where no frame of the clip looks.
 * - Failures are swallowed: this is decoration, not a check. A passing
 *   `.not.toBeVisible()` leaves nothing to box and must not turn a test red.
 */

const OUTLINE = '3px solid #ff7a00'
const SHADOW = '0 0 0 6px rgba(255, 122, 0, 0.28)'
const MARKER = 'data-e2e-highlight'
/** `evaluate` auto-waits; bound it so a locator that never resolves costs a second, not the test. */
const ACTION_TIMEOUT_MS = 1000

const isVideoRun = Boolean(process.env.E2E_VIDEO)

/**
 * How long the box stays on screen. The next click or navigation wipes the inline style,
 * so without a dwell the box never lands in a frame. `E2E_HIGHLIGHT_MS=1500` for clips
 * that go to a customer: the step caption trails the picture by about a second.
 */
const DWELL_MS = Number(process.env.E2E_HIGHLIGHT_MS ?? 600)

/**
 * Boxes `locator` and clears the previous box — or, with `keep`, adds to the boxes already
 * drawn. `inset` draws inside the element, for one that fills a parent with `overflow: hidden`.
 */
export async function highlightForVideo(
  locator: Locator,
  { keep = false, inset = false }: { keep?: boolean; inset?: boolean } = {},
): Promise<void> {
  if (!isVideoRun) return
  try {
    if ((await locator.count()) === 0) return
    const target = locator.first()
    try {
      await target.evaluate(
        (element) => {
          if (element instanceof HTMLElement)
            element.scrollIntoView({ block: 'center', inline: 'nearest' })
        },
        undefined,
        { timeout: ACTION_TIMEOUT_MS },
      )
    } catch {
      // Not scrollable (fixed header, detached node) — still draw the box.
    }
    await target.evaluate(
      (element, { outline, shadow, marker, keep, inset }) => {
        if (!keep) {
          document.querySelectorAll(`[${marker}]`).forEach((previous) => {
            if (!(previous instanceof HTMLElement)) return
            previous.style.outline = ''
            previous.style.boxShadow = ''
            previous.removeAttribute(marker)
          })
        }
        if (!(element instanceof HTMLElement)) return
        element.setAttribute(marker, '')
        element.style.outline = outline
        element.style.outlineOffset = inset ? '-3px' : '2px'
        element.style.boxShadow = inset ? `inset ${shadow}` : shadow
      },
      { outline: OUTLINE, shadow: SHADOW, marker: MARKER, keep, inset },
      { timeout: ACTION_TIMEOUT_MS },
    )
    if (DWELL_MS > 0) await locator.page().waitForTimeout(DWELL_MS)
  } catch {
    // Decoration only — see the header.
  }
}

/** Boxes every target together (first clears, the rest keep) — call before `evidence.record`. */
export async function focusOn(...targets: Locator[]): Promise<void> {
  for (const [index, target] of targets.entries())
    await highlightForVideo(target, { keep: index > 0 })
}

/** Box, then click. Use in specs and in POM methods instead of `locator.click()`. */
export async function click(target: Locator): Promise<void> {
  await highlightForVideo(target)
  await target.click()
}

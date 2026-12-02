import fs from 'node:fs'
import type { Page, TestInfo } from '@playwright/test'

/** One observed fact behind an Expected Result: what was checked and what the screen showed. */
export type EvidenceCheck = { label: string; ok: boolean; got: string }

/** The run list's own text for the case, copied from the sheet, shown beside the result. */
export type EvidenceCase = {
  /** Precondition, as in the sheet. */
  pre: string
  /** Test Data, as in the sheet. */
  data: string
  /** Where the Step / Expected text was copied from, e.g. the sheet and tab. */
  source: string
  /** The Test Data this run actually used, when the sheet leaves it open. */
  testData?: string
  /** Anything a reader needs to weigh the result, e.g. that the data was mocked. */
  notes?: string
  /** How many Test Steps the sheet lists, when the case records only some of them. */
  total?: number
}

export type EvidenceStepInput = {
  /** Test Step text, as in the sheet (without its number). */
  step: string
  /** Expected Result text, as in the sheet (without its number). */
  expected: string
  checks: EvidenceCheck[]
}

type EvidenceStep = EvidenceStepInput & {
  n: number
  /** Seconds into the clip; the video starts with the page, just before the test body. */
  at: number
  status: 'pass' | 'fail'
  shot: string
  /** Path and query of the page when the Expected Result was checked. */
  url: string
}

export const EVIDENCE_FILE = 'evidence.json'

const startedAt = new WeakMap<TestInfo, number>()

const FINAL_FRAME_HOLD_MS = 1500
const OPEN_LIST_DWELL_MS = 800

/**
 * Call between opening a list and closing it again in a helper that only reads the list.
 * The options are in the DOM, so the read succeeds, while the menu is still fading in —
 * closing it right away means the open list never reaches the clip. Recorded runs only.
 */
export async function dwellOnOpenList(page: Page): Promise<void> {
  if (!process.env.E2E_VIDEO) return
  await page.waitForTimeout(OPEN_LIST_DWELL_MS)
}

/**
 * Call from `afterEach` in every spec that uses `StepEvidence`:
 *
 *   test.afterEach(({ page }, testInfo) => holdFinalFrame(page, testInfo))
 *
 * Playwright's video trails the screen by up to a second and stops when the context
 * closes, so without this hold a last step that opens a list or changes page ends the
 * clip before its result is on screen — the panel says "ผ่าน" over a frame that does not
 * show it. No DOM condition marks the video catching up, so this is a fixed wait, and it
 * only runs on a recorded run.
 */
export async function holdFinalFrame(
  page: Page,
  info: TestInfo,
): Promise<void> {
  if (!process.env.E2E_VIDEO || info.status === 'skipped') return
  await page.waitForTimeout(FINAL_FRAME_HOLD_MS)
}

/**
 * Collects a case's evidence for the 1:1 result page and the panel burned into its clip
 * (tc-to-e2e `scripts/evidence-report.mjs`): per Test Step, the sheet's Step and Expected text, the
 * checks with what the screen showed, a screenshot, the URL and the clip time. Written as
 * `evidence.json` + `step-N.png` beside the test's other output.
 *
 * Only active when the run records video (`E2E_VIDEO`, see clip-use.ts) — the page is built around the clip.
 * Record BEFORE asserting, so a failing step still carries what the screen showed:
 *
 *   const at = evidence.now()                // when the Test Step starts
 *   ...read the screen...
 *   await evidence.record(1, at, { step, expected, checks })
 *   await expect(...)
 */
export class StepEvidence {
  private readonly enabled = Boolean(process.env.E2E_VIDEO)

  constructor(
    private readonly page: Page,
    private readonly info: TestInfo,
    private readonly testCase: EvidenceCase,
  ) {
    if (!startedAt.has(info)) startedAt.set(info, Date.now())
  }

  /**
   * Adds to the run's Test Data and notes — for a case whose data is read part by part,
   * e.g. a row that runs the steps of several earlier rows.
   */
  extend({ testData, notes }: { testData?: string; notes?: string }): void {
    const join = (before: string | undefined, line: string | undefined) =>
      [before, line].filter(Boolean).join('\n') || undefined
    this.testCase.testData = join(this.testCase.testData, testData)
    if (notes && !this.testCase.notes?.includes(notes))
      this.testCase.notes = join(this.testCase.notes, notes)
  }

  /** Seconds since the test started — call when a Test Step begins. */
  now(): number {
    return (Date.now() - (startedAt.get(this.info) ?? Date.now())) / 1000
  }

  async record(n: number, at: number, input: EvidenceStepInput): Promise<void> {
    if (!this.enabled) return
    const shot = `step-${n}.png`
    await this.page.screenshot({ path: this.info.outputPath(shot) })
    const { pathname, search } = new URL(this.page.url())

    const file = this.info.outputPath(EVIDENCE_FILE)
    const steps: EvidenceStep[] = fs.existsSync(file)
      ? JSON.parse(fs.readFileSync(file, 'utf8')).steps
      : []
    steps.push({
      ...input,
      n,
      at,
      status: input.checks.every((check) => check.ok) ? 'pass' : 'fail',
      shot,
      url: `${pathname}${search}`,
    })

    // The test title leads with its TC id: "TC-HOME-003 แสดงเมนูหลักครบ".
    const [, id = this.info.title, title = this.info.title] =
      /^(\S+)\s+(.*)$/.exec(this.info.title) ?? []
    fs.writeFileSync(
      file,
      JSON.stringify(
        {
          id,
          title,
          ...this.testCase,
          runAt: new Date(Date.now() - this.now() * 1000).toISOString(),
          steps,
        },
        null,
        2,
      ),
    )
  }
}

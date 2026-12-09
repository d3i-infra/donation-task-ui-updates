import { ReactElement, Ref, useEffect, useMemo, useRef, useState } from 'react'
import { TableContainer } from '../table_container'
import { ConsentLayoutProps } from './types'
import { SinglePageLayout } from './single_page'
import { PagedReview } from './paged_review'
import { formatCount } from './shared_texts'
import { pagedTexts, PagedTexts } from './paged_texts'

/**
 * Page by page: one table per step in config order, then a review step with
 * the donate buttons. Next is the only way forward, so no table can be
 * skipped and the review is only reached after the last table. Undo stays on
 * each table's own page; to change a table the participant goes back to it
 * (Previous, or "Go to table" on the review). A single table needs no steps,
 * so it shows as single_page.
 */
export const PagedLayout = (props: ConsentLayoutProps): ReactElement => {
  const { tables, updateTable, locale, donateButtons } = props
  const texts = useMemo(() => pagedTexts(locale), [locale])
  const [step, setStep] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const navigated = useRef(false)

  // After a step change, move focus to the new step's heading so keyboard and
  // screen-reader users start at its top. Not on first render.
  useEffect(() => {
    if (navigated.current) headingRef.current?.focus()
  }, [step])

  if (tables.length <= 1) return <SinglePageLayout {...props} />

  const reviewStep = tables.length

  function goTo (target: number): void {
    navigated.current = true
    setStep(target)
  }

  const navigation = (
    <StepNavigation step={step} reviewStep={reviewStep} onGoTo={goTo} texts={texts} />
  )

  return (
    <div className='flex flex-col gap-8 w-full'>
      <div className='flex flex-col gap-4'>
        <StepHeader
          ref={headingRef}
          step={step}
          stepCount={reviewStep + 1}
          title={step === reviewStep ? texts.review : tables[step].title}
          texts={texts}
          locale={locale}
        />
        {navigation}
      </div>
      {step < reviewStep
        ? (
          // Keyed on the table, so the previous table and its figures are
          // unmounted when the step changes. Its title is a level below the
          // step heading, which already names it.
          <TableContainer key={tables[step].id} id={tables[step].id} table={tables[step]} updateTable={updateTable} locale={locale} headingLevel={3} />
          )
        : <PagedReview tables={tables} onGoTo={goTo} texts={texts} locale={locale} />}
      {/* The same buttons below, so going on after a long table needs no scrolling back up. */}
      {navigation}
      {step === reviewStep && donateButtons}
    </div>
  )
}

interface StepHeaderProps {
  ref: Ref<HTMLHeadingElement>
  step: number
  stepCount: number
  title: string
  texts: PagedTexts
  locale: string
}

/**
 * Where the participant is: "Step 2 of 5" with the table's title, and a bar
 * that fills as they move through the steps. The bar works for any number of
 * tables and repeats what the text says, so it is hidden from screen readers.
 */
function StepHeader ({ ref, step, stepCount, title, texts, locale }: StepHeaderProps): ReactElement {
  const position = texts.step
    .replace('{i}', formatCount(step + 1, locale))
    .replace('{n}', formatCount(stepCount, locale))
  const progress = ((step + 1) / stepCount) * 100
  return (
    <div className='flex flex-col gap-3'>
      <h2 ref={ref} tabIndex={-1} className='flex flex-col gap-1'>
        <span className='text-title5 font-title5 max-sm:text-title6 max-sm:font-title6 text-grey1'>
          {position}<span className='sr-only'>:</span>
        </span>
        <span className='text-bodylarge font-body text-grey1'>{title}</span>
      </h2>
      <div className='h-2 w-full rounded-full bg-primarylight overflow-hidden' aria-hidden='true'>
        <div
          className='h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300'
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  )
}

/** Previous and next; shown above and below the step. */
function StepNavigation ({ step, reviewStep, onGoTo, texts }: {
  step: number
  reviewStep: number
  onGoTo: (step: number) => void
  texts: PagedTexts
}): ReactElement {
  const nextLabel = step === reviewStep - 1 ? texts.review : texts.nextTable
  return (
    <div className='flex justify-between gap-3'>
      {/* Invisible rather than absent on the first step, so Next keeps its place.
          Icon-only below 640 px, so both buttons fit on one line. */}
      <button
        type='button'
        onClick={() => onGoTo(step - 1)}
        className={`flex items-center gap-2 px-4 max-sm:px-3 py-3 rounded-lg border-2 border-grey3 text-grey1 font-button text-button cursor-pointer hover:border-primary ${step === 0 ? 'invisible' : ''}`}
      >
        {chevronLeftIcon}
        <span className='max-sm:sr-only'>{texts.previousTable}</span>
      </button>
      {step < reviewStep && (
        <button
          type='button'
          onClick={() => onGoTo(step + 1)}
          className='flex items-center gap-2 px-4 py-3 rounded-lg bg-primary text-white font-button text-button cursor-pointer'
        >
          {nextLabel}
          {chevronRightIcon}
        </button>
      )}
    </div>
  )
}

const chevronLeftIcon = (
  <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='m15 6-6 6 6 6' />
  </svg>
)

const chevronRightIcon = (
  <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='m9 6 6 6-6 6' />
  </svg>
)

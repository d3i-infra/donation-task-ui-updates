import { ReactElement, KeyboardEvent } from 'react'
import { PropsUISearchBar } from './types'

export const SearchBar = ({ search, onSearch, placeholder, inputId }: PropsUISearchBar): ReactElement => {
  function handleKeyPress (event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault()
    }
  }

  // Prominent on purpose: searching is the main way to find something in a
  // long table. The magnifying glass marks it as search before anything is typed.
  return (
    <form role='search' onSubmit={(event) => event.preventDefault()}>
      <div className='relative flex flex-row'>
        <svg
          className='absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-primary pointer-events-none'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          aria-hidden='true'
        >
          <path strokeLinecap='round' strokeLinejoin='round' d='m21 21-5.2-5.2M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z' />
        </svg>
        <input
          id={inputId}
          className={`text-grey1 font-body bg-white pl-10 pr-3 w-full border-2 border-solid border-primary shadow-sm
          rounded-lg h-44px`}
          placeholder={placeholder ?? ''}
          aria-label={placeholder ?? undefined}
          // name="query"  // autcomplete popup is annoying
          type='search'
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          onKeyDown={handleKeyPress}
        />
      </div>
    </form>
  )
}

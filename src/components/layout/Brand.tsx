import type { ReactNode } from 'react'

export function Brand({ label = 'RicPanel' }: { label?: ReactNode }) {
  return (
    <span className="brand">
      <svg aria-hidden="true" viewBox="0 0 40 28" fill="currentColor">
        <path d="M0 27 11 1h7L7 27zm11 0L22 1h7L18 27zm11 0L33 1h7L29 27z"/>
      </svg>
      {label}
    </span>
  )
}

// Original narrow serif lettering. Keep the mark independent of platform fonts.
export function Wordmark() {
  return (
    <svg className="wordmark" role="img" aria-label="RicPanel" viewBox="0 0 348 86" fill="currentColor">
      <path fillRule="evenodd" d="M1 5h30C51 5 58 13 58 24c0 12-9 18-22 20 17 2 18 15 21 26 2 7 5 9 9 9v2C52 84 47 80 44 70c-4-15-3-25-17-25h-4v26q0 8 10 8v2H1v-2q10 0 10-8V15Q11 7 1 7ZM23 8v34h6q16 0 16-18Q45 8 29 8Z"/>
      <path d="M68 81v-2q7 0 7-7V40q0-7-8-7v-2l19-5v46q0 7 7 7v2Z"/>
      <circle cx="80" cy="11" r="7" fill="var(--signal)"/>
      <path d="M133 66q-6 17-20 17c-13 0-21-11-21-27 0-17 10-30 24-30 10 0 17 7 17 13q0 7-6 7t-6-7q1-10-6-10c-8 0-12 10-12 23 0 15 6 23 15 23 6 0 10-4 13-10Z"/>
      <path fillRule="evenodd" d="M134 5h28q30 0 30 22c0 15-12 23-29 23h-7v21q0 8 12 8v2h-34v-2q10 0 10-8V15q0-8-10-8ZM156 8v39h5q18 0 18-20T161 8Z"/>
      <path transform="translate(5)" fillRule="evenodd" d="M214 75q-8 8-16 8-12 0-12-13c0-12 10-16 28-22v-9q0-10-8-10-9 0-8 10 0 6-6 6-5 0-5-5c0-7 9-14 21-14q17 0 17 16v29q0 10 6 3l1 2c-5 8-16 9-18-1Zm0-24c-13 5-17 9-17 17q0 9 7 9 5 0 10-6Z"/>
      <path transform="translate(6)" d="M230 81v-2q6 0 6-7V40q0-7-7-7v-2l18-5v9q8-9 17-9 13 0 13 17v29q0 7 6 7v2h-24v-2q7 0 7-7V45q0-13-8-13-5 0-11 7v33q0 7 7 7v2Z"/>
      <path fillRule="evenodd" transform="translate(6)" d="M321 66q-5 17-20 17c-14 0-22-12-22-28 0-17 9-29 23-29 12 0 19 9 19 24h-31c0 16 6 25 16 25q8 0 13-10Zm-31-19h20q0-18-9-18t-11 18Z"/>
      <path transform="translate(6)" d="M317 81v-2q7 0 7-7V15q0-7-7-7V6l18-5v71q0 7 7 7v2Z"/>
    </svg>
  )
}

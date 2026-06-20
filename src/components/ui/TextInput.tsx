import { type InputHTMLAttributes } from 'react'

/** Text/number/url input with shared focus + border styling. */
export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded border border-gray-300 px-2 py-1 text-sm focus:border-indigo-500 focus:outline-none ${className}`}
    />
  )
}

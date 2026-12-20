// Every AI draft is shown on a yellow tear-off slip, so it never looks like
// something that has already been sent or saved.

export function PencilIcon({ className = "h-3.5 w-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
    </svg>
  );
}

export default function Slip({ children, className = "", as: Tag = "div" }) {
  return <Tag className={`slip block ${className}`}>{children}</Tag>;
}

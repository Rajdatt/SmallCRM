// Shared frame for the signed-out pages: the closed account book on the
// left, the form on ledger paper on the right.
export default function AuthFrame({ children }) {
  return (
    <main className="min-h-screen bg-canvas lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="cover relative px-6 py-7 sm:px-10 lg:flex lg:min-h-screen lg:flex-col lg:justify-between lg:px-14 lg:py-12">
        {/* Stitched border, a thumb's width in from the edge of the cloth. */}
        <span aria-hidden="true" className="stitch-y absolute inset-y-3 left-3 opacity-90" />
        <span aria-hidden="true" className="stitch-y absolute inset-y-3 right-3 hidden opacity-90 lg:block" />
        <span aria-hidden="true" className="stitch-x absolute inset-x-3 top-3 hidden opacity-90 lg:block" />
        <span aria-hidden="true" className="stitch-x absolute inset-x-3 bottom-3 hidden opacity-90 lg:block" />

        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="" className="h-10 w-10" />
          <span className="font-display text-2xl font-bold text-white">SmallCRM</span>
        </div>

        <div className="mt-5 lg:mt-0">
          <p className="font-display text-[2rem] font-bold leading-[1.05] text-white sm:text-5xl lg:text-[4.25rem]">
            Customers, deals and dues in one book.
          </p>
          <p className="mt-4 hidden max-w-md text-base text-white/80 sm:block lg:text-lg">
            The simple CRM for teams of 3 to 25. Contacts, deals, follow-ups,
            invoices and customer feedback.
          </p>
        </div>

        <p className="hidden text-sm font-medium text-stitch lg:block">
          3 se 25 logo ki team ke liye simple CRM.
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">{children}</div>
      </section>
    </main>
  );
}

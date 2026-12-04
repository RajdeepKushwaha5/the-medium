/**
 * The screen shown while face tracking starts (R6.7, design.md section 5.9): the model and its
 * WebAssembly files come from this site, so the caption says nothing is fetched from elsewhere.
 * The ring turns with the `spin-ring` class. Under reduced motion that class does nothing, and the
 * ring stays on screen as a still, two coloured ring.
 */
export function LoadingScreen({ message }: { message: string }): React.JSX.Element {
  return (
    <main className="wood onboard text-parchment" data-screen="loading">
      <div aria-hidden data-load-ring className="load-ring spin-ring" />
      <p role="status" className="engraved t-display-md">
        {message}
      </p>
      <p className="t-caption text-parchment-muted">Everything loads from this site. Nothing is downloaded from elsewhere.</p>
    </main>
  )
}

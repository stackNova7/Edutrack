/** The first thing the Tab key reaches on a page. It jumps past the navigation to `#main`. */
export const SkipLink = () => (
  <a
    href="#main"
    className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-foreground px-4 py-3 font-semibold text-background focus:translate-y-0"
  >
    Skip to content
  </a>
)

/** A move, with the ingredients it was built from picked out of the sentence. */
export function Said({ children }: { children: string }) {
  return (
    <>
      {children.split(/\u2039([^\u203a]*)\u203a/).map((part, i) =>
        i % 2 ? <em key={i}>{part}</em> : part,
      )}
    </>
  )
}

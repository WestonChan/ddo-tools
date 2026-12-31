import { SearchText } from '../SearchText'
import {
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type JSX,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { FoldArrow } from '../FoldArrow'
import './Fold.css'

type FoldContent =
  | { first: ReactNode; rest: ReactNode; children?: never }
  | {
      children: (fold: { isExpanded: boolean; control: ReactNode }) => ReactNode
      first?: never
      rest?: never
    }

type FoldProps = {
  element?: 'div' | 'section' | 'li'
  className?: string
  closedLabel: string | null
  besideControl?: ReactNode
  expansion?: readonly [boolean, Dispatch<SetStateAction<boolean>>]
} & Record<`data-${string}`, unknown> &
  FoldContent

export function Fold({
  element: FoldedElement = 'div',
  className = '',
  closedLabel,
  besideControl,
  expansion,
  first,
  rest,
  children,
  ...dataAttributes
}: FoldProps): JSX.Element {
  const ownExpansion = useState(false)
  const [isExpanded, setIsExpanded] = expansion ?? ownExpansion
  const controlRef = useRef<HTMLButtonElement>(null)
  const topBeforeClosingRef = useRef<number | null>(null)
  const isFoldable = closedLabel !== null
  const isRestShown = !isFoldable || isExpanded
  const doesLineStay = isExpanded && (children !== undefined || Boolean(rest))

  useLayoutEffect(() => {
    if (isFoldable && !controlRef.current) throw new Error('A fold must draw its control')
  })

  useLayoutEffect(() => {
    const line = controlRef.current
    const topBeforeClosing = topBeforeClosingRef.current
    topBeforeClosingRef.current = null
    if (line && topBeforeClosing !== null && line.getBoundingClientRect().top < topBeforeClosing)
      line.scrollIntoView({ block: 'nearest' })
  }, [isExpanded])

  function toggle(line: HTMLElement): void {
    if (isExpanded) topBeforeClosingRef.current = line.getBoundingClientRect().top
    setIsExpanded(!isExpanded)
  }

  const control = isFoldable && (
    <div className={`fold__line${doesLineStay ? ' fold__line--stays' : ''}`}>
      <div className="fold__track">
        <button
          ref={controlRef}
          data-card-piece="fold-action"
          type="button"
          className="fold__control focus-ring-row focus-ring-proxy"
          aria-expanded={isExpanded}
          onClick={(event) => toggle(event.currentTarget)}
        >
          {besideControl !== undefined && (
            <>
              <span data-card-piece="control-count" className="fold__beside-action">
                <SearchText text={besideControl} />
              </span>{' '}
            </>
          )}
          <span className="fold__action">
            <SearchText text={isExpanded ? 'Show less' : closedLabel} />
            <FoldArrow isExpanded={isExpanded} />
          </span>
        </button>
      </div>
    </div>
  )

  return (
    <FoldedElement {...dataAttributes} className={`fold ${className}`.trim()}>
      {children ? (
        children({ isExpanded: isRestShown, control })
      ) : (
        <>
          {first}
          {control}
          {isRestShown && (control ? <div className="fold__rest">{rest}</div> : rest)}
        </>
      )}
    </FoldedElement>
  )
}

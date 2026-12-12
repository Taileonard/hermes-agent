import { claimActiveComposer, type ComposerFocusRequest, onComposerFocusRequest } from '@hermes/plugin-sdk'
import { type RefObject, useEffect, useRef } from 'react'

/**
 * A group room holds the app's active-composer key while the user works in it: a click or focus
 * inside the room claims it, one anywhere else hands it back. Without the claim the normal chat the
 * user last typed in kept it, so Escape after clicking the room's transcript stopped that chat in a
 * split, not the room (follow-up to #168618). Focus requests routed to the room (type-to-focus, the
 * focus-composer key) land in its composer, the typed character included.
 */
export function useRoomComposerClaim(
  surface: RefObject<HTMLElement | null>,
  { onFocusRequest, target }: { onFocusRequest: (typeChar?: string) => void; target: string }
) {
  const focusRoom = useRef(onFocusRequest)
  focusRoom.current = onFocusRequest

  useEffect(() => {
    let release: (() => void) | null = null

    const follow = (event: Event) => {
      const room = surface.current
      const inRoom = Boolean(room && event.target instanceof Node && room.contains(event.target))

      if (inRoom && room) {
        // Re-claimed on every touch: a chat may have taken the key back in between.
        release = claimActiveComposer(target, room)
      } else if (release) {
        release()
        release = null
      }
    }

    const onFocusRequest = (detail: ComposerFocusRequest) => {
      if (detail.target !== target) {
        return
      }

      detail.claimed = true
      focusRoom.current(detail.typeChar)
    }

    const unsubscribe = onComposerFocusRequest(onFocusRequest)
    window.addEventListener('pointerdown', follow, true)
    window.addEventListener('focusin', follow, true)

    return () => {
      unsubscribe()
      window.removeEventListener('pointerdown', follow, true)
      window.removeEventListener('focusin', follow, true)
      release?.()
    }
  }, [surface, target])
}

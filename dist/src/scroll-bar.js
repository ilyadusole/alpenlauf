// A scroll bar to see and to drag, for phones, which show none. It stands in `track` and scrolls `box`.
export function scrollBar(box, track) {
  const thumb = document.createElement('i')
  track.replaceChildren(thumb)
  let from = null, long = 0, room = 0
  const update = () => {
    const { scrollHeight: all, clientHeight: seen, scrollTop } = box
    track.hidden = all < seen + 4
    if (track.hidden) return
    track.style.top = box.offsetTop + 'px'
    long = Math.max(44, (track.clientHeight * seen) / all)
    room = track.clientHeight - long
    thumb.style.height = long + 'px'
    thumb.style.transform = `translateY(${(room * scrollTop) / (all - seen)}px)`
  }
  // On big screens everything is drawn larger than it is laid out.
  const scale = () => track.getBoundingClientRect().height / track.clientHeight || 1
  track.onpointerdown = (e) => {
    const { top } = thumb.getBoundingClientRect(), y = (e.clientY - top) / scale()
    from = y > -8 && y < long + 8 ? y : long / 2 // beside the thumb it comes to the finger
    track.setPointerCapture(e.pointerId)
    track.onpointermove(e)
    e.preventDefault()
  }
  track.onpointermove = (e) => {
    if (from === null || !room) return
    box.scrollTop = (((e.clientY - track.getBoundingClientRect().top) / scale() - from) / room) * (box.scrollHeight - box.clientHeight)
  }
  track.onpointerup = track.onpointercancel = () => (from = null)
  box.addEventListener('scroll', update, { passive: true })
  const size = new ResizeObserver(update)
  size.observe(box)
  return { update, end: () => (size.disconnect(), box.removeEventListener('scroll', update)) }
}

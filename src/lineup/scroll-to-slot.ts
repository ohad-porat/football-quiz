/** How far a slot reaches from its anchor: the shirt above, shirt and two name lines below. */
const SLOT_ABOVE = 12;
const SLOT_BELOW = 36;

export type SlotView = {
  /** Slot position down the pitch, 0 to 1. */
  slotY: number;
  /** Top of the pitch within the scroll content. */
  pitchTop: number;
  pitchHeight: number;
  scrollY: number;
  /** Visible height above the guess bar. */
  viewHeight: number;
  contentHeight: number;
};

/** Where to scroll so the slot is visible, or null when it already is. */
export function scrollTargetFor(view: SlotView): number | null {
  const { slotY, pitchTop, pitchHeight, scrollY, viewHeight, contentHeight } = view;
  if (viewHeight <= 0 || pitchHeight <= 0) {
    return null;
  }

  const anchor = pitchTop + slotY * pitchHeight;
  if (anchor - SLOT_ABOVE >= scrollY && anchor + SLOT_BELOW <= scrollY + viewHeight) {
    return null;
  }

  const end = Math.max(0, contentHeight - viewHeight);
  return Math.min(end, Math.max(0, anchor - viewHeight / 2));
}

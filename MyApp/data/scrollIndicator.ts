export function scrollIndicator(viewport: number, content: number, offset: number) {
  const height = Math.max(0, viewport);
  const overflow = Math.max(0, content - height);
  const scrollable = height > 0 && overflow > 1;
  const trackHeight = Math.max(0, height - 4);
  const thumbHeight = scrollable ? Math.min(trackHeight, Math.max(28, trackHeight * height / content)) : trackHeight;
  const progress = scrollable ? Math.max(0, Math.min(1, offset / overflow)) : 0;
  return { scrollable, thumbHeight, thumbTop: progress * (trackHeight - thumbHeight), atEnd: scrollable && offset >= overflow - 2 };
}

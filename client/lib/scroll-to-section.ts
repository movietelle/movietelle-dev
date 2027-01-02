export function scrollToSection<T extends string>(
  refs: { current: Record<T, HTMLElement | null> },
  setActiveSection: (id: T) => void,
  sectionId: T,
): void {
  setActiveSection(sectionId);
  refs.current[sectionId]?.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

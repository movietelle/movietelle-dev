import { SECTION_IDS, type SectionId } from "./section-ids";

export function observeSectionSpy(
  container: HTMLElement,
  refs: { current: Record<SectionId, HTMLElement | null> },
  setActiveSection: (id: SectionId) => void,
): () => void {
  const updateActiveSection = () => {
    if (container.scrollTop <= 8) {
      setActiveSection("identity");
      return;
    }
    if (
      container.scrollTop + container.clientHeight >=
      container.scrollHeight - 8
    ) {
      setActiveSection("housekeeping");
      return;
    }
    const containerTop = container.getBoundingClientRect().top;
    let current: SectionId = "identity";
    for (const id of SECTION_IDS) {
      const node = refs.current[id];
      if (!node) {
        continue;
      }
      if (node.getBoundingClientRect().top - containerTop <= 72) {
        current = id;
      }
    }
    setActiveSection(current);
  };

  container.addEventListener("scroll", updateActiveSection, { passive: true });
  return () => container.removeEventListener("scroll", updateActiveSection);
}

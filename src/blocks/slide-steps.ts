import type { Element } from 'hast';
import { SKIP, visit } from 'unist-util-visit';

/** Other blocks use dataStep as an increment, independent of any presentation. */
export function slideStepOf(node: Element): string | undefined {
  return node.properties.dataSemantic === 'appear' && typeof node.properties.dataStep === 'string'
    ? node.properties.dataStep
    : undefined;
}

/**
 * Numbers one slide and its steps: the slide's place in its deck (`data-slide`, from 0), each `appear`
 * block inside it in document order (`data-step`, from 1) and their count (`data-slide-steps`). The
 * presentation page and a deck inside a document share it, so their runtime reads one markup. A deck
 * inside the slide keeps its steps to itself.
 */
export function numberSlide(slide: Element, index: number): void {
  slide.properties.dataSlide = String(index);
  arrangeIllustration(slide);
  let step = 0;
  visit(slide, 'element', (node: Element) => {
    // A deck inside the slide numbers its own steps; its appear blocks are not this slide's.
    if (node !== slide && node.properties.dataSemantic === 'deck') return SKIP;
    if (node.properties.dataSemantic !== 'appear') return undefined;
    if (node.properties.dataReduced === 'step') slide.properties.dataManualSteps = '';
    step += 1;
    node.properties.dataStep = String(step);
    return undefined;
  });
  slide.properties.dataSlideSteps = String(step);
}

/** Let one unambiguous illustration lead a short slide. Complex layouts keep their own grid. */
function arrangeIllustration(slide: Element): void {
  const deck = slide.properties.dataSemantic === 'slide';
  const composition = slide.properties.dataComposition;
  if (
    deck
      ? composition === 'flow'
      : composition || (slide.properties.dataScene && slide.properties.dataScene !== 'none')
  )
    return;
  const parts = slide.children.filter((child): child is Element => child.type === 'element');
  if (
    parts.some(
      (part) =>
        !['h1', 'h2', 'h3', 'p', 'ul', 'ol', 'blockquote'].includes(part.tagName) &&
        !['appear', 'notes'].includes(String(part.properties.dataSemantic)),
    )
  )
    return;
  const pictures = parts.filter(
    (part) =>
      part.tagName === 'p' &&
      part.children.length === 1 &&
      part.children[0]?.type === 'element' &&
      part.children[0].tagName === 'img',
  );
  const picture = pictures[0];
  const copy = parts.filter((part) => part !== picture && part.properties.dataSemantic !== 'notes');
  if (!picture || pictures.length !== 1 || !copy.length) return;
  picture.properties.dataSlideArt = '';
  slide.properties.dataIllustrated =
    composition === 'start' || composition === 'end'
      ? composition
      : parts[0] === picture
        ? 'start'
        : 'end';
  const style = slide.properties.style ? String(slide.properties.style) + ';' : '';
  slide.properties.style = style + '--slide-copy-rows:' + copy.length;
}

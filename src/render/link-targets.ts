import type { Element, Root } from 'hast';
import type { Plugin } from 'unified';
import { visit } from 'unist-util-visit';

import type { SourceMapSegment } from '../contracts.js';
import { AgenticReportError } from '../diagnostics.js';
import { resolveSourceLocation } from '../source/source-map.js';
import { slideAddress } from '../slide-address.js';

/**
 * Ссылка, которая никуда не ведёт, — ошибка сборки, а не молчаливая мёртвая ссылка на странице.
 *
 * Проверяется то, что видит читатель после сборки: пустой адрес (`[текст]()`), якорь на идентификатор,
 * которого на странице нет, и номер `tel:`/`sms:` не по правилам действий. Идентификаторы берутся из
 * собранного дерева — заголовков, секций и блоков, — поэтому якорь на любой из них проходит.
 */
const TEL = /^tel:\+?[0-9][0-9().-]{0,31}$/u;
const SMS = /^sms:\+?[0-9][0-9().,-]{0,63}(?:\?body=[^\s<>]*)?$/u;

export interface LinkTargetOptions {
  readonly sourceMap: readonly SourceMapSegment[];
}

export const rehypeLinkTargets: Plugin<[LinkTargetOptions], Root> = (options) => (tree) => {
  const ids = new Set<string>();
  const deckNames = new Set<string>();
  const roots = [tree];
  visit(tree, 'element', (node: Element) => {
    if (node.properties.dataDeck !== undefined && typeof node.properties.dataId === 'string')
      deckNames.add(node.properties.dataId);
    if (
      node.tagName === 'template' &&
      node.properties.dataCompositionOriginal !== undefined &&
      node.content !== undefined
    )
      roots.push(node.content);
  });
  visit(tree, 'element', (node: Element) => {
    const id = node.properties.id;
    if (typeof id !== 'string' || !id) return;
    if (
      node.properties.dataSemantic === 'slide' &&
      node.properties.dataId &&
      (node.properties.dataId !== id || deckNames.has(id))
    ) {
      throw linkError(node, options, 'DUPLICATE_SLIDE_ID', String(node.properties.dataId));
    }
    ids.add(id);
    // Only steps present in the final numbered tree are valid link targets.
    if (node.properties.dataSlide !== undefined) {
      const count = Number(node.properties.dataSlideSteps);
      for (let step = 0; step <= count; step++) ids.add(`${id}/${step}`);
    }
    if (node.properties.dataDeck !== undefined) {
      const stage = node.children.find(
        (child): child is Element =>
          child.type === 'element' && child.properties.dataDeckStage !== undefined,
      );
      for (let i = 1; i <= (stage?.children.length ?? 0); i++) ids.add(`${id}/${i}`);
    }
  });
  for (const root of roots) {
    const availableIds = new Set(ids);
    if (root !== tree)
      visit(root, 'element', (node: Element) => {
        if (typeof node.properties.id === 'string') availableIds.add(node.properties.id);
      });
    visit(root, 'element', (node: Element) => {
      const href =
        node.tagName === 'a'
          ? node.properties.href
          : node.properties.dataSemantic === 'item'
            ? node.properties.dataHref
            : undefined;
      if (href === undefined || href === null) return;
      const target = String(href);
      if (target.trim() === '') throw linkError(node, options, 'EMPTY_LINK_TARGET', target);
      if (target.startsWith('#')) {
        const address = slideAddress(target);
        if (
          !address ||
          !availableIds.has(
            address.position === undefined ? address.id : `${address.id}/${address.position}`,
          )
        )
          throw linkError(node, options, 'MISSING_ANCHOR_TARGET', target);
      }
      if (/^tel:/iu.test(target) && !TEL.test(target))
        throw linkError(node, options, 'INVALID_LINK_TARGET', target);
      if (/^sms:/iu.test(target) && !SMS.test(target))
        throw linkError(node, options, 'INVALID_LINK_TARGET', target);
    });
  }
};

function linkError(
  node: Element,
  options: LinkTargetOptions,
  code:
    'EMPTY_LINK_TARGET' | 'MISSING_ANCHOR_TARGET' | 'INVALID_LINK_TARGET' | 'DUPLICATE_SLIDE_ID',
  target: string,
): AgenticReportError {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  const source =
    start === undefined ? undefined : resolveSourceLocation(options.sourceMap, start, end ?? start);
  const text = {
    DUPLICATE_SLIDE_ID: {
      message: `Slide id ${target} is already in use on this page.`,
      remediation: 'Give the slide an id distinct from other slides, headings, sections and decks.',
    },
    EMPTY_LINK_TARGET: {
      message: 'A link has an empty target, so it leads nowhere.',
      remediation:
        'Give the link a target — #section-id, a relative path, or a URL — or remove the link.',
    },
    MISSING_ANCHOR_TARGET: {
      message: `A link points to ${target}, but no element on the page has that id.`,
      remediation:
        'Use the id of a section, heading, or block on this page (the heading text in lower case with hyphens), or add id="…" to the target.',
    },
    INVALID_LINK_TARGET: {
      message: `A phone or text-message link is not a number the reader's device can dial: ${target}`,
      remediation: 'Use tel:+15551234567 or sms:+15551234567 with an optional ?body=text.',
    },
  }[code];
  return new AgenticReportError({
    level: 'error',
    code,
    ...text,
    ...(source === undefined ? {} : { source }),
    details: { target },
  });
}

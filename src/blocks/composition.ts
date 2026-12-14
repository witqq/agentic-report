import type { Element, Root } from 'hast';
import { visit } from 'unist-util-visit';
import type {
  DirectiveAttributeDefinition,
  DirectiveDefinition,
} from '../authoring/directive-contract.js';
import {
  COMPOSITIONS,
  COMPOSITION_ACTIONS,
  COMPOSITION_EMPHASIS,
  COMPOSITION_TRACE_EFFECTS,
  COMPOSITION_RELATIONS,
  COMPOSITION_ANCHOR,
  compositionFrame,
  compositionTime,
  compositionAddress,
  expressionOffset,
  compositionLineLabel,
  compositionReference,
  compositionCueFrom,
} from '../composition.js';
import {
  defineBlock,
  type BlockValidationContext,
  type BlockDocumentContext,
} from './define-block.js';
import {
  enumAttribute,
  identityAttribute,
  requiredEnumAttribute,
  textAttribute,
  titleAttribute,
} from './definitions.js';
import { hasClassName, hastText, prependDirectiveTitle } from './hast.js';
import { isCodeNode, isDirectiveNode, type DirectiveNode, hasUnexpandedRows } from './mdast.js';

function definition(
  name: string,
  attributes: readonly DirectiveAttributeDefinition[],
  leaf = false,
  parent?: string | readonly [string, ...string[]],
): DirectiveDefinition {
  return {
    name,
    description:
      name === 'composition'
        ? 'A directed, responsive explanation made of named objects and timed actions.'
        : name === 'object'
          ? 'Named Markdown object on a composition stage.'
          : name === 'slot'
            ? 'Named changing value inside a stable object; content is independent of its owner.'
            : name === 'scene-group'
              ? 'A meaningful group of scene objects with a responsive package-owned arrangement.'
              : 'One declarative action at a time or step.',
    forms: leaf ? ['leaf'] : ['container'],
    attributes,
    children: leaf ? 'none' : 'markdown',
    placement: parent === undefined ? {} : { requiredParent: parent },
    behavior: { renderer: 'semantic-container', resource: 'none', runtime: 'package-owned-scene' },
    sanitizer: {
      tagName: leaf ? 'span' : 'section',
      className: `semantic-${name}`,
      properties: ['dataSemantic', ...attributes.map((a) => a.renderProperty)],
    },
    security: { authorCode: false, rawHtml: false, localResourceOnly: false },
    handoffs: ['semantic-document', 'reader-runtime'],
  };
}
const at: DirectiveAttributeDefinition = {
  ...textAttribute(
    'at',
    'Seconds or a step such as b2, b2.end or b2+0.3. Optional @name identifies the moment for an external clock. Standalone pages use the ordinal at three seconds per step.',
    true,
  ),
  constraint: {
    kind: 'string',
    normalization: 'trim',
    minLength: 1,
    maxLength: 40,
    pattern: COMPOSITION_ANCHOR.source,
  },
};
const duration: DirectiveAttributeDefinition = {
  name: 'duration',
  description: 'Movement duration in seconds (default 0.6).',
  required: false,
  default: 0.6,
  constraint: { kind: 'number', minimum: 0.1, maximum: 3, lexicalPattern: '^\\d+(?:\\.\\d+)?$' },
  renderProperty: 'dataDuration',
  invalidDiagnostic: 'INVALID_DIRECTIVE_ATTRIBUTE',
};
const example =
  '::::composition{id="edit" title="First edit" kind="ownership"}\n:::object{id="layout" title="Layout" role="source"}\nGlow + shadow\n:::\n:::object{id="shape" title="Shape" role="result"}\nInherited\n:::\n::cue{at="0" action="connect" target="layout" to="shape"}\n::cue{at="b2" action="copy" target="layout" to="shape"}\n::cue{at="b3" action="replace" target="shape" value="Glow + new shadow"}\n::::\n';
function validate(node: DirectiveNode, context: BlockValidationContext): 'accepted' | 'refused' {
  const children = (node.children ?? []).filter(isDirectiveNode);
  const groups = children.filter((c) => c.name === 'scene-group');
  const objects = children.flatMap((c) =>
    c.name === 'object'
      ? [c]
      : c.name === 'scene-group'
        ? (c.children ?? []).filter(isDirectiveNode).filter((n) => n.name === 'object')
        : [],
  );
  const cues = children.filter((c) => c.name === 'cue');
  const ids = objects.map((o) => String(context.attributes(o)?.id ?? ''));
  const fail = (n: DirectiveNode, message: string) =>
    context.report(
      context.violation(
        n,
        'INVALID_DIRECTIVE_ATTRIBUTE',
        message,
        'Use named objects and compatible cue fields inside one composition.',
      ),
    );
  const stageId = context.attributes(node)?.id;
  if (stageId !== undefined) {
    let seen = false;
    visit(context.document, (candidate) => {
      if (
        !isDirectiveNode(candidate) ||
        candidate.name !== 'composition' ||
        context.attributes(candidate)?.id !== stageId
      )
        return;
      if (candidate === node && seen) fail(node, 'Composition ids must be unique on the page.');
      seen = true;
    });
  }
  visit(node, (candidate) => {
    if (candidate !== node && isDirectiveNode(candidate) && candidate.name === 'composition')
      fail(
        candidate,
        'Compositions cannot be nested. Put independent compositions beside one another.',
      );
  });
  if (hasUnexpandedRows(node) || groups.some(hasUnexpandedRows)) return 'refused';
  if (objects.length === 0 || objects.length > 16) fail(node, 'A composition needs 1–16 objects.');
  if (cues.length > 64) fail(node, 'A composition supports at most 64 cues.');
  if (new Set(ids).size !== ids.length)
    fail(node, 'Composition object ids must be unique within the stage.');
  if (
    (node.children ?? []).some(
      (c) => !isDirectiveNode(c) || !['object', 'scene-group', 'cue'].includes(c.name),
    )
  )
    fail(
      node,
      'Put blocks inside an object; a composition directly holds objects, scene groups and cues.',
    );
  for (const group of groups) {
    if ((group.children ?? []).some((c) => !isDirectiveNode(c) || c.name !== 'object'))
      fail(group, 'A scene-group directly holds objects. Put explanations inside an object.');
    if (!(group.children ?? []).some((c) => isDirectiveNode(c) && c.name === 'object'))
      fail(group, 'A scene-group needs at least one object.');
  }
  const slots = new Map(
    objects.map((o) => [
      String(context.attributes(o)?.id),
      (o.children ?? [])
        .filter(isDirectiveNode)
        .filter((n) => n.name === 'slot')
        .map((n) => String(context.attributes(n)?.id)),
    ]),
  );
  for (const object of objects) {
    const names = slots.get(String(context.attributes(object)?.id)) ?? [];
    const fields = context.attributes(object);
    if (fields?.role !== 'code' && (fields?.notes !== undefined || fields?.lineStart !== undefined))
      fail(object, 'notes and lineStart belong to a code object.');
    if (new Set(names).size !== names.length)
      fail(object, 'Slot ids must be unique inside an object.');
  }
  for (const cue of cues) {
    const a = context.attributes(cue);
    if (a === undefined) continue;
    if (!ids.includes(String(a.target))) fail(cue, `Unknown composition object: ${a.target}.`);
    if (a.column !== undefined && a.expression === undefined)
      fail(cue, 'column requires an expression.');
    if (a.expression !== undefined) {
      const owner = objects.find((object) => context.attributes(object)?.id === a.target);
      const blocks = owner?.children?.filter(isCodeNode) ?? [];
      const nestedBlocks: unknown[] = [];
      if (owner)
        visit(owner, 'code', (block) => {
          nestedBlocks.push(block);
        });
      const changesExcerpt = cues.some((other) => {
        const move = context.attributes(other);
        if (!move) return false;
        return (
          (move.slot === undefined &&
            move.target === a.target &&
            ['replace', 'transfer'].includes(String(move.action))) ||
          (move.toSlot === undefined &&
            move.to === a.target &&
            ['copy', 'transfer'].includes(String(move.action)))
        );
      });
      if (changesExcerpt)
        fail(
          cue,
          'Expression focus requires a stable code excerpt. Move changing values into a separate object.',
        );
      if (nestedBlocks.length !== 1)
        fail(cue, 'Expression focus requires a single unambiguous fenced block in the object.');
      const line = blocks[0]?.value.split('\n')[Number(a.lines) - 1];
      if (
        a.action !== 'focus' ||
        context.attributes(owner ?? node)?.role !== 'code' ||
        blocks.length !== 1 ||
        line === undefined ||
        expressionOffset(
          line,
          String(a.expression),
          a.column === undefined ? undefined : Number(a.column),
        ) < 0
      )
        fail(
          cue,
          'Expression focus needs one fenced code block, one line and an exact match. Set column for repeated text.',
        );
    }
    if (a.action === 'annotate') {
      if (objects.find((o) => context.attributes(o)?.id === a.target)?.attributes?.role !== 'code')
        fail(cue, 'An annotation belongs to a code object.');
      if (a.to !== undefined && (!ids.includes(String(a.to)) || a.to === a.target))
        fail(cue, 'An annotation relationship needs another named object.');
    }
    if (a.until !== undefined && a.action !== 'annotate')
      fail(cue, 'until belongs to an annotation.');
    if (a.placement !== undefined && (a.action !== 'connect' || !a.value))
      fail(cue, 'placement needs a labelled connection.');
    if (a.relation !== undefined && a.action !== 'connect')
      fail(cue, 'relation belongs to a connection.');
    const hasSlot = (owner: unknown, slot: unknown) =>
      (slots.get(String(owner)) ?? []).includes(String(slot));
    if (a.slot !== undefined && !hasSlot(a.target, a.slot)) fail(cue, 'Unknown target slot.');
    if (a.toSlot !== undefined && !hasSlot(a.to, a.toSlot)) fail(cue, 'Unknown destination slot.');
    if (
      (a.slot !== undefined || a.toSlot !== undefined) &&
      !['copy', 'transfer', 'replace'].includes(String(a.action))
    )
      fail(cue, 'slot and toSlot belong to value replacement, copy or transfer.');
    if (a.toSlot !== undefined && !['copy', 'transfer'].includes(String(a.action)))
      fail(cue, 'toSlot belongs to copy or transfer.');
    if (
      ['copy', 'transfer', 'replace'].includes(String(a.action)) &&
      a.slot === undefined &&
      (slots.get(String(a.target))?.length ?? 0) > 0
    )
      fail(cue, 'Address a slot to change or move a value inside a stable object.');
    if (
      ['copy', 'transfer'].includes(String(a.action)) &&
      a.toSlot === undefined &&
      (slots.get(String(a.to))?.length ?? 0) > 0
    )
      fail(cue, 'Address the destination slot to preserve its stable owner.');
    const pair = ['copy', 'transfer', 'connect', 'compare', 'trace'].includes(String(a.action));
    if (
      pair &&
      (!ids.includes(String(a.to)) ||
        (a.to === a.target && (a.slot === undefined || a.slot === a.toSlot)))
    )
      fail(cue, 'This action needs a different named destination object.');
    if (!pair && a.action !== 'annotate' && a.to !== undefined)
      fail(cue, 'to belongs to pair actions or an annotation relationship.');
    if (a.emphasis !== undefined && !['focus', 'compare'].includes(String(a.action)))
      fail(cue, 'emphasis belongs to focus or compare.');
    if (a.effect !== undefined && a.action !== 'trace') fail(cue, 'effect belongs to trace.');
    if (['replace', 'annotate'].includes(String(a.action)) && a.value === undefined)
      fail(cue, 'This action needs a plain-text value.');
    if (a.value !== undefined && !['replace', 'connect', 'annotate'].includes(String(a.action)))
      fail(cue, 'value belongs to replacement, a connection label or annotation.');
    if (
      a.lines !== undefined &&
      (!['focus', 'annotate'].includes(String(a.action)) ||
        objects.find((o) => context.attributes(o)?.id === a.target)?.attributes?.role !== 'code')
    )
      fail(cue, 'lines belongs to focus or annotation on a code object.');
  }
  return 'accepted';
}
/** Carry the checked cue metadata unchanged to inspection and to the frame model. */
export function cueFields(node: Element): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(node.properties)) {
    if (key.startsWith('data') && key !== 'dataSemantic' && value !== undefined && value !== null)
      fields[key.charAt(4).toLowerCase() + key.slice(5)] = String(value);
  }
  return fields;
}
function cloneContent(children: Element['children'], prefix: string): Element['children'] {
  const root: Root = { type: 'root', children: structuredClone(children) };
  const ids = new Map<string, string>();
  visit(root, 'element', (node: Element) => {
    if (typeof node.properties.id === 'string')
      ids.set(node.properties.id, `${prefix}-${node.properties.id}`);
  });
  visit(root, 'element', (node: Element) => {
    delete node.position;
    delete node.properties.dataReviewTarget;
    for (const [name, value] of Object.entries(node.properties)) {
      if (typeof value === 'string')
        node.properties[name] =
          name === 'id'
            ? (ids.get(value) ?? value)
            : ['htmlFor', 'dataModalOpen'].includes(name)
              ? (ids.get(value) ?? value)
              : ['ariaLabelledBy', 'ariaDescribedBy', 'ariaControls', 'headers'].includes(name)
                ? value
                    .split(/\s+/u)
                    .map((id) => ids.get(id) ?? id)
                    .join(' ')
                : compositionReference(value, ids);
      else if (
        Array.isArray(value) &&
        ['ariaLabelledBy', 'ariaDescribedBy', 'ariaControls', 'headers', 'htmlFor'].includes(name)
      )
        node.properties[name] = value.map((id) =>
          typeof id === 'string' ? (ids.get(id) ?? id) : id,
        );
    }
  });
  return root.children.filter(
    (node): node is Element['children'][number] => node.type !== 'doctype',
  );
}
function compositionTitle(node: Element['children'][number]): node is Element & { tagName: 'h3' } {
  return node.type === 'element' && node.tagName === 'h3' && hasClassName(node, 'semantic-title');
}
function objectLabel(object: Element | undefined, id: string): string {
  const title = object?.children.find(compositionTitle);
  return title === undefined ? id : hastText(title);
}
function finalize(tree: Root, { strings }: BlockDocumentContext): void {
  visit(tree, 'element', (stage: Element) => {
    if (stage.properties.dataSemantic !== 'composition') return;
    const objects = stage.children.flatMap((c) =>
      c.type === 'element' && c.properties.dataSemantic === 'object'
        ? [c]
        : c.type === 'element' && c.properties.dataSemantic === 'scene-group'
          ? c.children.filter(
              (n): n is Element => n.type === 'element' && n.properties.dataSemantic === 'object',
            )
          : [],
    );
    const regions = objects.flatMap((o) => [
      {
        node: o,
        id: String(o.properties.dataId),
        slots: o.children.filter(
          (c): c is Element => c.type === 'element' && c.properties.dataSemantic === 'slot',
        ),
      },
      ...o.children
        .filter((c): c is Element => c.type === 'element' && c.properties.dataSemantic === 'slot')
        .map((n) => ({
          node: n,
          id: compositionAddress(String(o.properties.dataId), String(n.properties.dataId)),
          slots: [] as Element[],
        })),
    ]);
    const cueNodes = stage.children.filter(
      (c): c is Element => c.type === 'element' && c.properties.dataSemantic === 'cue',
    );
    const titles = new Map(
      regions.map(({ node: o, id }) => [id, o.children.filter(compositionTitle)]),
    );
    const originals = new Map(
      regions.map(({ node: o, id }) => [
        id,
        structuredClone(
          o.children.filter(
            (c) =>
              !(
                c.type === 'element' &&
                (compositionTitle(c) || c.properties.dataSemantic === 'slot')
              ),
          ),
        ),
      ]),
    );
    const cues = cueNodes.map((node) => compositionCueFrom(cueFields(node)));
    // A final state alone loses both the initial value and who handed it over.
    const changes = cues
      .filter((c) => ['copy', 'replace', 'transfer'].includes(c.action))
      .sort((a, b) => compositionTime(a.at) - compositionTime(b.at));
    const name = (object: string, slot?: string) => {
      const owner = objectLabel(
        objects.find((o) => o.properties.dataId === object),
        object,
      );
      if (slot === undefined) return owner;
      return (
        owner +
        ' · ' +
        objectLabel(regions.find((r) => r.id === compositionAddress(object, slot))?.node, slot)
      );
    };
    const history: Element[] = [];
    if (changes.length) {
      const words = strings.compositionSteps;
      const initial = new Set(
        changes.flatMap((c) => [
          compositionAddress(c.target, c.slot),
          ...(c.to ? [compositionAddress(c.to, c.toSlot)] : []),
        ]),
      );
      const rows = [...initial].flatMap((id) => {
        const [owner, slot] = id.split(':');
        const value = hastText({
          type: 'element',
          tagName: 'div',
          properties: {},
          children: originals.get(id) ?? [],
        });
        return value && owner ? [`${name(owner, slot)} — ${value}`] : [];
      });
      for (const cue of changes)
        rows.push(
          cue.action === 'replace'
            ? `${words.replaced} · ${name(cue.target, cue.slot)} → ${cue.value}`
            : `${cue.action === 'copy' ? words.copied : words.moved} · ${name(cue.target, cue.slot)} → ${name(cue.to ?? '', cue.toSlot)}`,
        );
      history.push({
        type: 'element',
        tagName: 'details',
        properties: { className: ['composition-history'], dataPrintDetails: '' },
        children: [
          {
            type: 'element',
            tagName: 'summary',
            properties: { className: ['semantic-disclosure-summary'] },
            children: [{ type: 'text', value: words.changes }],
          },
          {
            type: 'element',
            tagName: 'ol',
            properties: {},
            children: rows.map((value) => ({
              type: 'element',
              tagName: 'li',
              properties: {},
              children: [{ type: 'text', value }],
            })),
          },
        ],
      });
    }
    const frame = compositionFrame([...originals.keys()], cues, Number.POSITIVE_INFINITY);
    for (const { node: object, id, slots } of regions) {
      object.properties[
        object.properties.dataSemantic === 'slot' ? 'dataCompositionSlot' : 'dataCompositionObject'
      ] = id;
      // A stable address for external scene directors, independent of Report playback.
      object.properties.dataSceneTarget = id;
      const current = frame.objects.get(id);
      if (current === undefined) throw new Error(`Missing compiled composition object: ${id}`);
      const content =
        'source' in current.content
          ? current.content.source === id
            ? structuredClone(originals.get(id) ?? [])
            : cloneContent(
                originals.get(current.content.source) ?? [],
                `composition-${stage.properties.dataId}-${id}`,
              )
          : 'text' in current.content
            ? [{ type: 'text' as const, value: current.content.text }]
            : [];
      object.children = [
        ...(titles.get(id) ?? []),
        {
          type: 'element',
          tagName: 'div',
          properties: { className: ['composition-content'], dataCompositionContent: '' },
          children: content,
        },
        ...slots,
        {
          type: 'element',
          tagName: 'template',
          properties: { dataCompositionOriginal: '' },
          children: [],
          content: { type: 'root', children: originals.get(id) ?? [] },
        },
      ];
    }
    for (const object of objects) {
      const id = String(object.properties.dataId);
      object.properties.id ??= `composition-${stage.properties.dataId}-${id}`;
      const annotations = cues.filter((c) => c.action === 'annotate' && c.target === id);
      if (annotations.length === 0) continue;
      object.properties.dataCompositionAnnotated = '';
      object.children.push({
        type: 'element',
        tagName: 'div',
        properties: {
          className: ['composition-annotations'],
          dataCompositionAnnotations: '',
          role: 'note',
        },
        children: annotations.map((cue) => ({
          type: 'element',
          tagName: 'div',
          properties: { className: ['composition-annotation'] },
          children: [
            {
              type: 'element',
              tagName: 'div',
              properties: { className: ['composition-annotation-label'] },
              children: [
                {
                  type: 'text',
                  value:
                    cue.lines === undefined
                      ? ''
                      : compositionLineLabel(
                          cue.lines,
                          Number(object.properties.dataLineStart ?? 1),
                        ),
                },
              ],
            },
            {
              type: 'element',
              tagName: 'p',
              properties: {},
              children: [{ type: 'text', value: cue.value ?? '' }],
            },
            ...(cue.to === undefined
              ? []
              : [
                  {
                    type: 'element' as const,
                    tagName: 'a',
                    properties: { href: `#composition-${stage.properties.dataId}-${cue.to}` },
                    children: [
                      {
                        type: 'text' as const,
                        value: `→ ${objectLabel(
                          objects.find((o) => o.properties.dataId === cue.to),
                          cue.to,
                        )}`,
                      },
                    ],
                  },
                ]),
          ],
        })),
      });
    }
    for (const group of stage.children.filter(
      (c): c is Element => c.type === 'element' && c.properties.dataSemantic === 'scene-group',
    )) {
      const members = group.children.filter(
        (c): c is Element => c.type === 'element' && c.properties.dataSemantic === 'object',
      );
      for (const member of members)
        member.properties.dataCompositionGroup = group.properties.dataId;
      group.children = [
        ...group.children.filter(compositionTitle),
        {
          type: 'element',
          tagName: 'div',
          properties: { className: ['scene-group-objects'] },
          children: members,
        },
      ];
    }
    for (const cue of cueNodes) cue.properties.hidden = true;
    const connections = cues.filter((cue) => cue.action === 'connect');
    const transcript: Element[] =
      connections.length === 0
        ? []
        : [
            {
              type: 'element',
              tagName: 'ol',
              properties: { className: ['composition-relations'] },
              children: connections.map((cue) => ({
                type: 'element',
                tagName: 'li',
                properties: {},
                children: [
                  {
                    type: 'text',
                    value: `${objectLabel(
                      objects.find((object) => object.properties.dataId === cue.target),
                      cue.target,
                    )} → ${objectLabel(
                      objects.find((object) => object.properties.dataId === cue.to),
                      cue.to ?? '',
                    )}${cue.relation === undefined ? '' : ` (${strings.compositionRelations[cue.relation]})`}${cue.value === undefined ? '' : `: ${cue.value}`}`,
                  },
                ],
              })),
            },
          ];
    stage.properties.style = `--composition-rows: ${Math.max(1, objects.filter((o) => !['code', 'detail'].includes(String(o.properties.dataRole))).length)}`;
    const spatialItems = stage.children.filter(
      (c) =>
        c.type === 'element' &&
        (c.properties.dataSemantic === 'scene-group' ||
          (c.properties.dataSemantic === 'object' && c.properties.dataRole !== 'code')),
    ).length;
    stage.properties.style += `;--composition-columns: ${Math.max(1, Math.min(3, spatialItems))}`;
    stage.properties.dataComposition = String(stage.properties.dataKind);
    stage.properties.dataCompositionId = String(stage.properties.dataId);
    prependDirectiveTitle(stage);
    const title = stage.children.filter(compositionTitle);
    stage.children = [
      ...title,
      {
        type: 'element',
        tagName: 'div',
        properties: { className: ['composition-stage'], dataCompositionStage: '' },
        children: stage.children.filter(
          (c): c is Element =>
            c.type === 'element' &&
            ['object', 'scene-group'].includes(String(c.properties.dataSemantic)),
        ),
      },
      ...cueNodes,
      ...transcript,
      ...history,
    ];
  });
}
const stableExample = `::::::composition{id="stable" layout="column"}
:::::scene-group{id="owners" title="Independent owners" layout="row"}
::::object{id="original" title="Original"}
Keeps its value.
:::slot{id="value"}
Glow + shadow
:::
::::
::::object{id="local" title="Local"}
Owns the edited copy.
:::slot{id="value"}
Waiting
:::
::::
:::::
::cue{at="b2" action="copy" target="original" slot="value" to="local" toSlot="value"}
::cue{at="b3" action="replace" target="local" slot="value" value="Glow + new shadow"}
::::::`;
const layoutAttributes = [
  enumAttribute(
    'layout',
    'Spatial arrangement independent of the scene meaning; rows wrap on compact displays.',
    ['auto', 'row', 'column', 'grid'],
    'auto',
  ),
  enumAttribute(
    'align',
    'Shared cross-axis alignment; start preserves a common reading edge.',
    ['start', 'center', 'stretch'],
    'start',
  ),
] as const;
export const compositionGroup = defineBlock({
  definition: definition(
    'scene-group',
    [identityAttribute('id', 'Group identity.'), titleAttribute, ...layoutAttributes],
    false,
    'composition',
  ),
  enhance: prependDirectiveTitle,
  feature: 'composition',
  staticEquivalent: 'Related objects retained in their named group.',
  examples: [stableExample],
});
export const compositionSlot = defineBlock({
  definition: definition(
    'slot',
    [identityAttribute('id', 'Local value slot inside its stable owner.'), titleAttribute],
    false,
    'object',
  ),
  enhance: prependDirectiveTitle,
  feature: 'composition',
  staticEquivalent: 'The final value inside its unchanged owner.',
  examples: [stableExample],
});
export const composition = defineBlock({
  definition: definition('composition', [
    identityAttribute('id', 'Stable composition id for selection and inspection.'),
    enumAttribute(
      'density',
      'Local spacing around objects and their notes.',
      ['regular', 'compact'],
      'regular',
    ),
    ...layoutAttributes,
    titleAttribute,
    enumAttribute(
      'kind',
      'Meaning of the composition; layout is package-owned.',
      COMPOSITIONS,
      'diagram-code',
    ),
  ]),
  validate,
  finalize,
  feature: 'composition',
  staticEquivalent: 'Final object values and all explanatory Markdown, without moving overlays.',
  examples: [example],
});
export const compositionObject = defineBlock({
  definition: definition(
    'object',
    [
      identityAttribute('id', 'Local object name.'),
      enumAttribute(
        'treatment',
        'Local surface. Use bare for shared space, rail for a reading edge or panel for a separate item.',
        ['auto', 'bare', 'rail', 'panel'],
        'auto',
      ),
      titleAttribute,
      {
        ...textAttribute(
          'notes',
          'Annotation arrangement beside or below the unmodified code; default below.',
          false,
        ),
        constraint: { kind: 'enum', values: ['beside', 'below'] },
      },
      {
        name: 'lineStart',
        description:
          'Original source line of the excerpt first line; annotation labels use this offset.',
        required: false,
        constraint: { kind: 'integer', minimum: 1, lexicalPattern: '^[1-9][0-9]*$' },
        renderProperty: 'dataLineStart',
        invalidDiagnostic: 'INVALID_DIRECTIVE_ATTRIBUTE',
      },
      enumAttribute(
        'role',
        'Semantic place in the layout.',
        ['visual', 'code', 'source', 'result', 'detail'],
        'visual',
      ),
    ],
    false,
    ['composition', 'scene-group'],
  ),
  enhance: prependDirectiveTitle,
  feature: 'composition',
  staticEquivalent: 'An object with its final content.',
  examples: [example],
});
export const compositionCue = defineBlock({
  definition: definition(
    'cue',
    [
      at,
      requiredEnumAttribute('action', 'Directed operation.', COMPOSITION_ACTIONS),
      textAttribute('target', 'Local object name.', true),
      textAttribute('to', 'Destination object for pair actions.', false),
      textAttribute('slot', 'Local changing slot inside the target object.', false),
      textAttribute('toSlot', 'Local changing slot inside the destination object.', false),
      textAttribute('value', 'Replacement text or connection label.', false),
      {
        ...textAttribute(
          'placement',
          'Prefer a label near the source, centre or destination, subject to clearance.',
          false,
        ),
        constraint: { kind: 'enum', values: ['start', 'middle', 'end'] },
      },
      textAttribute('expression', 'Exact source expression on the single focused line.', false),
      {
        name: 'column',
        description: 'One-based UTF-16 column for a repeated expression.',
        required: false,
        constraint: { kind: 'integer', minimum: 1, lexicalPattern: '^[1-9][0-9]*$' },
        renderProperty: 'dataColumn',
        invalidDiagnostic: 'INVALID_DIRECTIVE_ATTRIBUTE',
      },
      {
        ...textAttribute('lines', 'Code line ranges, such as 2-4,7 (1–999).', false),
        constraint: {
          kind: 'string',
          normalization: 'trim',
          minLength: 1,
          maxLength: 80,
          pattern:
            '^[1-9][0-9]{0,2}(?:-[1-9][0-9]{0,2})?(?:\\s*,\\s*[1-9][0-9]{0,2}(?:-[1-9][0-9]{0,2})?)*$',
        },
      },
      {
        ...textAttribute(
          'emphasis',
          'Focus treatment: preserve context by default; dim is explicit, none clears attention.',
          false,
        ),
        constraint: { kind: 'enum', values: COMPOSITION_EMPHASIS },
      },
      {
        ...textAttribute(
          'effect',
          'Trace style: moving beam, pulse or packet; follows the connection direction.',
          false,
        ),
        constraint: { kind: 'enum', values: COMPOSITION_TRACE_EFFECTS },
      },
      {
        ...at,
        name: 'until',
        required: false,
        renderProperty: 'dataUntil',
        description: 'Optional step or seconds at which this annotation disappears.',
      },
      {
        ...textAttribute(
          'relation',
          'Connection meaning: call, data, event, dependency, ownership or a generic relation.',
          false,
        ),
        constraint: { kind: 'enum', values: COMPOSITION_RELATIONS },
      },
      duration,
    ],
    true,
    'composition',
  ),
  feature: 'composition',
  staticEquivalent: 'The authored action is reflected in the final object state.',
  examples: [example],
});

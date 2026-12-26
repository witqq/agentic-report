import { defineBlock } from './define-block.js';
import { identityAttribute, pathAttribute, requiredTitleAttribute } from './definitions.js';
import { takeStringProperty } from './hast.js';

const attributes = [
  identityAttribute('id', 'Stable review identity. Keep it when replacing a strip.'),
  requiredTitleAttribute(),
  pathAttribute(
    'src',
    'Current frame-strip/1 JSON. Keep its sibling <name>-frames directory of PNGs.',
    'dataStripSource',
  ),
  pathAttribute(
    'compare',
    'Earlier frame-strip/1 JSON. Align by scene, named event and progress, or by scene frame when no event is selected.',
    'dataStripCompare',
    false,
  ),
  pathAttribute(
    'video',
    'Local recording of the same full film. Requires an unestimated film clock in src. Scene samples alone cannot locate the scene in a film.',
    'dataStripVideo',
    false,
  ),
];

export const strip = defineBlock({
  definition: {
    name: 'strip',
    description:
      'Inspect local scene samples from Screencast frames --strip, compare edits and review an object at a specific moment. Does not render or edit a movie.',
    forms: ['leaf'],
    attributes,
    children: 'none',
    placement: {},
    behavior: { renderer: 'semantic-container', resource: 'strip', runtime: 'package-owned-strip' },
    sanitizer: {
      tagName: 'figure',
      className: 'semantic-strip',
      properties: ['dataSemantic', ...attributes.map((attribute) => attribute.renderProperty)],
    },
    security: { authorCode: false, rawHtml: false, localResourceOnly: true },
    handoffs: ['resource-graph', 'reader-runtime'],
  },
  enhance(node, { allocateId }) {
    const title = takeStringProperty(node, 'dataDirectiveTitle') ?? '';
    node.properties.id = allocateId(String(node.properties.dataId));
    node.children = [
      {
        type: 'element',
        tagName: 'figcaption',
        properties: { className: ['semantic-title'] },
        children: [{ type: 'text', value: title }],
      },
    ];
  },
  feature: 'strip',
  staticEquivalent: 'All sampled frames with their side, scene, frame number and clock, in order.',
  examples: ['::strip{id="crossing" title="Crossing the river" src="cut.json"}\n'],
});

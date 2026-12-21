/** Builds Lexical rich-text JSON from a compact list of blocks, for seed content. */
type Block = ['p' | 'h2' | 'h3', string] | ['ul', string[]]

const text = (value: string) => ({
  type: 'text',
  text: value,
  format: 0,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

const base = { format: '', indent: 0, version: 1, direction: 'ltr' as const }

export function lexical(blocks: Block[]) {
  return {
    root: {
      type: 'root',
      ...base,
      children: blocks.map((block) => {
        if (block[0] === 'ul') {
          return {
            type: 'list',
            listType: 'bullet',
            tag: 'ul',
            start: 1,
            ...base,
            children: block[1].map((item, i) => ({ type: 'listitem', value: i + 1, ...base, children: [text(item)] })),
          }
        }
        if (block[0] === 'p') {
          return { type: 'paragraph', textFormat: 0, textStyle: '', ...base, children: [text(block[1])] }
        }
        return { type: 'heading', tag: block[0], ...base, children: [text(block[1])] }
      }),
    },
  }
}

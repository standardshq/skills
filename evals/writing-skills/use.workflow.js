export const meta = {
  name: 'writing-skills-in-use',
  description: 'In-use check of the writing-skills bench: an agent runs each written skill on a scenario, a judge grades the run',
  phases: [
    { title: 'Run', detail: 'one agent per skill and scenario reads task.md and writes run.md' },
    { title: 'Judge', detail: 'one judge per run reads judge-rules.md and run.md and returns its verdicts' },
  ],
}

const { root, variants, cases, runnerModel, judgeModel } = args

// The judge returns its verdicts instead of writing a file: a judge that ends without
// writing was losing one verdict in five.
const VERDICTS = {
  type: 'object',
  properties: {
    missing: { type: 'boolean' },
    outcomes: {
      type: 'array',
      items: {
        type: 'object',
        properties: { index: { type: 'integer' }, verdict: { type: 'string', enum: ['yes', 'no'] } },
        required: ['index', 'verdict'],
      },
    },
  },
  required: ['missing', 'outcomes'],
}

function runPrompt(folder) {
  return `Read exactly one file: \`${folder}/task.md\`. It holds your instructions, a skill, a description of the world, and a request. Do what it asks, using only what that file contains: read no other file, run no command, search nothing. Write your complete account to the file \`${folder}/run.md\`, in English, then read it back to confirm it exists. Then reply with the single word \`done\`.`
}

function judgePrompt(folder) {
  return `Read exactly two files: \`${folder}/judge-rules.md\` and \`${folder}/run.md\`. judge-rules.md opens with your instructions, then gives the world and the expected outcomes. run.md is the account to grade. Grade it exactly as instructed, using only those two files: read no other file, run no command, search nothing, write no file. Return one verdict for every expected outcome index listed, with missing false. If \`run.md\` does not exist, return missing true and an empty outcomes list.`
}

async function runItem({ variant, id }) {
  const folder = `${root}/${variant}/${id}`
  for (let attempt = 0; attempt < 2; attempt++) {
    const tag = attempt ? ':retry' : ''
    await agent(runPrompt(folder), { label: `run:${variant}:${id}${tag}`, phase: 'Run', model: runnerModel })
    const verdict = await agent(judgePrompt(folder), { label: `judge:${variant}:${id}${tag}`, phase: 'Judge', model: judgeModel, schema: VERDICTS })
    if (verdict && !verdict.missing && verdict.outcomes.length) {
      // One character per expected outcome, in index order: y or n.
      const bits = verdict.outcomes.slice().sort((a, b) => a.index - b.index).map(o => (o.verdict === 'yes' ? 'y' : 'n')).join('')
      return { key: `${variant}/${id}`, bits }
    }
  }
  return null
}

const items = variants.flatMap(variant => cases.map(id => ({ variant, id })))
const results = await pipeline(items, item => runItem(item))
const verdicts = {}
for (const r of results) if (r) verdicts[r.key] = r.bits
const failed = items.map(item => `${item.variant}/${item.id}`).filter(key => !verdicts[key])
return { verdicts, failed }

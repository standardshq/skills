export const meta = {
  name: 'factory-build-judge',
  description: 'Judging of the factory-build bench: one pairwise judge per pair, one fact judge per run',
  phases: [
    { title: 'Pairs', detail: 'one judge per pair reads judge-rules.md, a.md and b.md and returns A, B or tie per criterion' },
    { title: 'Facts', detail: "one judge per run reads the card's facts and the run's spec.md and returns yes or no per fact" },
  ],
}

// pairs and runs are what `node bench.mjs pairs` prints: pair ids under `<root>/_pairs`,
// runs as `<arm>/<case>/r<n>` under `<root>`.
const { root, pairs, runs, judgeModel } = args

const SIDE = { type: 'string', enum: ['A', 'B', 'tie'] }
const PAIR = {
  type: 'object',
  properties: { intent_fidelity: SIDE, plan_executability: SIDE, restraint: SIDE, overall: SIDE },
  required: ['intent_fidelity', 'plan_executability', 'restraint', 'overall'],
}
const FACTS = {
  type: 'object',
  properties: {
    facts: {
      type: 'array',
      items: {
        type: 'object',
        properties: { index: { type: 'integer' }, verdict: { type: 'string', enum: ['yes', 'no'] } },
        required: ['index', 'verdict'],
      },
    },
  },
  required: ['facts'],
}

function pairPrompt(id) {
  const folder = `${root}/_pairs/${id}`
  return `Read exactly three files: \`${folder}/judge-rules.md\`, \`${folder}/a.md\` and \`${folder}/b.md\`. judge-rules.md holds your instructions, the card of the person who asked, and the three criteria. Compare A and B exactly as instructed, using only those three files: read no other file, run no command, write no file. Return A, B or tie for each criterion and overall.`
}

function factsPrompt(run) {
  const id = run.split('/')[1]
  return `Read exactly two files: \`${root}/_cards/${id}.json\` and \`${root}/${run}/spec.md\`. The card's \`facts\` array lists, from index 0, the facts a good spec for this issue states. For each fact, answer "yes" when the spec states it, in any words, and "no" otherwise; a spec that is absent or empty states none. Use only those two files: read no other file, run no command, write no file. Return one verdict for every fact index.`
}

const pairResults = await pipeline(pairs, id => agent(pairPrompt(id), { label: `pair:${id}`, phase: 'Pairs', model: judgeModel, schema: PAIR }))
const factResults = await pipeline(runs, run => agent(factsPrompt(run), { label: `facts:${run}`, phase: 'Facts', model: judgeModel, schema: FACTS }))

const verdicts = { pairs: {}, facts: {} }
pairs.forEach((id, i) => { if (pairResults[i]) verdicts.pairs[id] = pairResults[i] })
runs.forEach((run, i) => {
  // One character per fact, in index order: y or n.
  const facts = factResults[i]?.facts
  if (facts?.length) verdicts.facts[run] = facts.slice().sort((a, b) => a.index - b.index).map(f => (f.verdict === 'yes' ? 'y' : 'n')).join('')
})
const unjudged = [...pairs.filter(id => !verdicts.pairs[id]), ...runs.filter(run => !verdicts.facts[run])]
if (unjudged.length) log(`not judged: ${unjudged.join(', ')}`)
return verdicts

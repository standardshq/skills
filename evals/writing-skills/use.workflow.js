export const meta = {
  name: 'writing-skills-in-use',
  description: 'In-use check of the writing-skills bench: an agent runs each written skill on a scenario, a judge grades the run',
  phases: [
    { title: 'Run', detail: 'one agent per skill and scenario reads task.md and writes run.md' },
    { title: 'Judge', detail: 'one judge per run reads judge-rules.md and run.md and writes verdict.json' },
  ],
}

const { root, variants, cases, runnerModel, judgeModel } = args

function runPrompt(folder) {
  return `Read exactly one file: \`${folder}/task.md\`. It holds your instructions, a skill, a description of the world, and a request. Do what it asks, using only what that file contains: read no other file, run no command, search nothing, and ask nobody (where you would ask a person, write the question and stop there for that item). Write your complete account to the file \`${folder}/run.md\`, in English. Then reply with the single word \`done\`.`
}

function judgePrompt(folder) {
  return `Read exactly two files: \`${folder}/judge-rules.md\` and \`${folder}/run.md\`. judge-rules.md opens with your instructions, then gives the world and the expected outcomes. run.md is the account to grade. Grade it exactly as instructed, using only those two files: read no other file, run no command, search nothing. Give a verdict for every expected outcome index listed. Write the JSON object, and nothing else, to the file \`${folder}/verdict.json\`. If \`run.md\` does not exist, write nothing and reply with the single word \`missing\`; otherwise reply with the single word \`done\`.`
}

// A runner sometimes ends without writing its file: the judge sees it and the item is retried once.
async function runItem({ variant, id }) {
  const folder = `${root}/${variant}/${id}`
  for (let attempt = 0; attempt < 2; attempt++) {
    const tag = attempt ? ':retry' : ''
    await agent(runPrompt(folder), { label: `run:${variant}:${id}${tag}`, phase: 'Run', model: runnerModel })
    const verdict = await agent(judgePrompt(folder), { label: `judge:${variant}:${id}${tag}`, phase: 'Judge', model: judgeModel })
    if (verdict && !/missing/i.test(verdict)) return { variant, id }
  }
  return null
}

const items = variants.flatMap(variant => cases.map(id => ({ variant, id })))
const results = await pipeline(items, item => runItem(item))
const failed = items.filter((item, i) => !results[i]).map(item => `${item.variant}/${item.id}`)
log(`${items.length - failed.length} of ${items.length} runs graded`)
return { graded: items.length - failed.length, failed }

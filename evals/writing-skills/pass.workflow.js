export const meta = {
  name: 'writing-skills-bench-pass',
  description: 'One pass of the writing-skills bench: a writer agent per case writes a skill, a judge agent grades it',
  phases: [
    { title: 'Write', detail: 'one writer agent per case reads request.md and writes answer.md' },
    { title: 'Judge', detail: 'one judge agent per case reads answer.md and judge-rules.md and writes verdict.json' },
  ],
}

const { root, cases, write, writerModel, judgeModel } = args

function writerPrompt(folder) {
  return `Read exactly one file: \`${folder}/request.md\`. Its first part, above the first line that is only \`---\`, is your instructions; the rest is the request. Do what it asks, using only what that file contains: read no other file, run no command, search nothing. Write your complete answer, in the exact output format the request specifies, to the file \`${folder}/answer.md\`. Write the answer in the language the request's instructions call for, whatever other language rules you may have been given. Then reply with the single word \`done\`.`
}

function judgePrompt(folder) {
  return `Read exactly two files: \`${folder}/judge-rules.md\` and \`${folder}/answer.md\`. The first part of judge-rules.md, above the first line that is only \`---\`, is your instructions; below it are the style rules and the facts. answer.md is the skill to grade: one or more files, each introduced by a line \`=== FILE: <path> ===\`. Grade it exactly as instructed, using only what those two files contain: read no other file, run no command, search nothing. Give a verdict for every style rule id listed, and for every fact index listed; when no fact is listed, "facts" is an empty array. Write the JSON object, and nothing else, to the file \`${folder}/verdict.json\`. If \`answer.md\` does not exist, write nothing and reply with the single word \`missing\`; otherwise reply with the single word \`done\`.`
}

// A writer sometimes ends without writing its file. The judge is the one that can see
// it: it answers `missing`, and the case gets one more writer and judge.
async function runCase(id) {
  const folder = `${root}/${id}`
  for (let attempt = 0; attempt < 2; attempt++) {
    if (write) await agent(writerPrompt(folder), { label: `write:${id}${attempt ? ':retry' : ''}`, phase: 'Write', model: writerModel })
    const verdict = await agent(judgePrompt(folder), { label: `judge:${id}${attempt ? ':retry' : ''}`, phase: 'Judge', model: judgeModel })
    if (verdict && !/missing/i.test(verdict)) return { id, verdict }
    if (!write) break
  }
  return null
}

const results = await pipeline(cases, id => runCase(id))

const failed = cases.filter((id, i) => !results[i])
log(`${cases.length - failed.length} of ${cases.length} cases graded`)
return { graded: cases.length - failed.length, failed }

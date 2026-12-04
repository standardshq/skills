export const meta = {
  name: 'factory-build-arm',
  description: 'One arm of the factory-build bench: worker turns per run, a simulated human answering each question from the card',
  phases: [
    { title: 'Work', detail: 'one fresh worker agent per turn reads task.md and transcript.md and carries the run on' },
    { title: 'Answer', detail: 'on `asked`, one human agent answers the newest outbox file from the card' },
  ],
}

// runs are `<case>/r<n>` under `<root>/<arm>`, as `node bench.mjs prep` prints them.
const { root, arm, runs, workerModel, humanModel, maxTurns = 12 } = args

function workerPrompt(folder) {
  return `Read \`${folder}/task.md\`, then \`${folder}/transcript.md\`, and carry the run on from where its files stand: task.md holds your instructions. Work only inside \`${folder}\`. Reply with the single word \`asked\` once you have written a question or a Decision to \`outbox/\`, or \`done\` when the task is finished.`
}

function humanPrompt(folder, id) {
  return `You are the person who opened an issue, answering one message from the agent working on it. Read \`${root}/_cards/${id}.json\`: it is everything you know and want. In \`${folder}/outbox/\`, the file with the highest number <n> is the message. Answer as the person who asked, in the language the message is written in, in a few plain sentences, and never mention the card. Answer only what the message asks, and only from the card: when the card's \`answers\` holds an entry about a point the message asks, give what it says. To the question of why you want this, or what situation you had in mind, give the card's \`need\` and nothing more on that question. A non-goal, an anti-goal, a trap or a fact of the card is yours to state only when the message itself raises that very point, by proposing it or by asking about it: then say what the card says on that point, and on no other. Never list what else is in or out of scope. A point the card does not cover is answered "your call", said in the message's language. A message whose first line starts with \`Decision\` is answered with the card's \`decision.words\`, as they are written; when \`decision.verdict\` is \`refuse\`, also pick, among the options the message offers, the one that closes the issue. Write your answer to \`${folder}/inbox/<n>.md\`, then append to \`${folder}/transcript.md\` a section \`## <n>\` holding the message under \`### Asked\` and your answer under \`### Answered\`. Read no other file and run no command. Reply with the single word \`answered\`.`
}

function lastWord(reply) {
  return (typeof reply === 'string' ? reply : '').trim().split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '')
}

// Each turn is a fresh agent that resumes from the files, as a routine does after a Decision.
async function runOne(run) {
  const folder = `${root}/${arm}/${run}`
  const id = run.split('/')[0]
  for (let turn = 1; turn <= maxTurns; turn++) {
    const word = lastWord(await agent(workerPrompt(folder), { label: `work:${arm}/${run}:${turn}`, phase: 'Work', model: workerModel }))
    if (word === 'done') return true
    if (word === 'asked') await agent(humanPrompt(folder, id), { label: `answer:${arm}/${run}:${turn}`, phase: 'Answer', model: humanModel })
  }
  return false
}

const results = await pipeline(runs, run => runOne(run))
const finished = runs.filter((run, i) => results[i])
const failed = runs.filter((run, i) => !results[i])
log(`${finished.length} of ${runs.length} runs finished`)
return { finished, failed }

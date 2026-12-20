// Run in the same directory and environment as decisions.mjs with the same pilot.gguf.
// node migration.mjs > migration.json
// A constrained patch benchmark. Model replies select literals. No generated code is executed.
import { getLlama, LlamaChatSession } from "node-llama-cpp";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import assert from "node:assert/strict";

const modelPath = "pilot.gguf";
const hash = createHash("sha256").update(readFileSync(modelPath)).digest("hex");
assert.equal(hash, "2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d");
const llama = await getLlama({build:"never"});
const model = await llama.loadModel({modelPath});
const settings = {contextSize:1024,threads:2};
const decoding = {temperature:0,seed:42,maxTokens:32};
const systemPrompt = "Migrate the order client from v1 to v2. Choose the replacement string for the marked code only. Return the requested JSON patch.";
const tasks = [
  {file:"adapter", prompt:"v2 sends a missing order as null. Replace X in if (order === null) return {status: X}. Preserve the v1 missing-order response status 404.",choices:["200","404","500"]},
  {file:"checkout", prompt:"v2 success payload is { totalCents: 1250, quantity: 3 }. Replace X in return order.X to return the total in cents.",choices:["quantity","totalCents","price"]},
  {file:"returns", prompt:"v2 success payload is { totalCents: 1250, quantity: 3 }. Replace X in return order.X to return the number of units.",choices:["quantity","totalCents","units"]}
];
const grammars = await Promise.all(tasks.map(task=>llama.createGrammarForJsonSchema({
  type:"object", properties:{replacement:{enum:task.choices}}, required:["replacement"], additionalProperties:false
})));
function check([status,total,units]){
  const checks = {missing:Number(status)===404};
  for (const order of [{totalCents:1250,quantity:3},{totalCents:0,quantity:2},{totalCents:50,quantity:0}]) {
    checks["checkout-"+order.totalCents] = order[total] === order.totalCents;
    checks["returns-"+order.totalCents] = order[units] === order.quantity;
  }
  return checks;
}
assert(Object.values(check(["404","totalCents","quantity"])).every(Boolean));
assert(Object.values(check(["200","quantity","units"])).every(v=>!v));

async function run(strategy) {
  const start = performance.now();
  const workers = [];
  async function create() {
    const context = await model.createContext(settings);
    workers.push(context);
    return new LlamaChatSession({contextSequence:context.getSequence(),systemPrompt});
  }
  async function patch(agent, index, dependency="") {
    const task = tasks[index];
    const question = dependency + task.prompt + " Allowed replacements: " + task.choices.join(", ") + ". Use the key replacement.";
    const raw = await agent.prompt(question,{...decoding,grammar:grammars[index]});
    try {return grammars[index].parse(raw).replacement;} catch {return "INVALID";}
  }
  try {
    const owner = await create();
    const adapter = await patch(owner,0);
    const dependency = "Adapter patch for missing status: " + adapter + ". ";
    // The adapter is a prerequisite. Join the two independent callers before verification.
    const callers = strategy==="single" ?
      [await patch(owner,1,dependency), await patch(owner,2,dependency)] :
      await Promise.all([1,2].map(async i=>patch(await create(),i,dependency)));
    const patches = [adapter,...callers];
    const checks = check(patches);
    return {strategy,patches,checks,accepted:Object.values(checks).every(Boolean),ms:Math.round(performance.now()-start)};
  } finally { for(const worker of workers) await worker.dispose(); }
}
for (const strategy of ["single","swarm"]) await run(strategy);
const trials = [];
for (let i=0;i<6;i++) for(const strategy of i%2 ? ["swarm","single"] : ["single","swarm"]) trials.push(await run(strategy));
console.log(JSON.stringify({model:"SmolLM2-135M-Instruct Q4_K_M",hash,node:process.version,runner:"node-llama-cpp 3.22.4",
  chip:cpus()[0].model,backend:llama.gpu,gpuLayers:model.gpuLayers,settings,decoding,systemPrompt,tasks,trials},null,2));
await llama.dispose();

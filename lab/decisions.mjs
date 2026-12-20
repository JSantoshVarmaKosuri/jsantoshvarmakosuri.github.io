// Node 26. In an empty directory alongside this script, run
// npm install --ignore-scripts node-llama-cpp@3.22.4
// curl -fL https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_K_M.gguf -o pilot.gguf
// node decisions.mjs > decisions.json
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import { getLlama, LlamaChatSession } from "node-llama-cpp";

const modelPath = "pilot.gguf";
const hash = createHash("sha256").update(readFileSync(modelPath)).digest("hex");
if (hash !== "2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d") throw Error("Wrong model revision");
const examples = [
  ["Agreement", "A: We have agreed to ship CSV.", "CSV"],
  ["Agreement", "A: We chose PDF for the export.", "PDF"],
  ["Proposal", "A: Could we add a PDF export? B: Let's decide tomorrow.", "NONE"],
  ["Correction", "A: CSV is approved. B: Correction, replace CSV with PDF. A: Agreed.", "PDF"],
  ["Withdrawal", "A: PDF is confirmed. A: I withdraw that approval. Hold both formats.", "NONE"],
  ["Scope", "A: Ship CSV now. B: PDF next year? A: Maybe.", "CSV"],
  ["Correction", "A: Approve PDF. A: Change of plan, cancel PDF and ship CSV instead.", "CSV"],
  ["Proposal", "A: I would like CSV. B: We need a decision from product first.", "NONE"],
  ["Scope", "A: Final decision is PDF. B: What about CSV? A: Still under review.", "PDF"],
  ["Withdrawal", "A: Ship CSV. B: Pause the release. A: Agreed, no export is approved.", "NONE"],
  ["Attribution", "A: The demo uses PDF. B: The team agreed to ship CSV.", "CSV"],
  ["Attribution", "A: My notes say CSV. B: The product owner approved PDF for release.", "PDF"],
];
const systemPrompt = "Extract the final approved export format. Use NONE if no format is approved or approval was withdrawn. Ignore suggestions. Answer with a single JSON object with key format.";
const llama = await getLlama({build:"never"});
const model = await llama.loadModel({modelPath});
const grammar = await llama.createGrammarForJsonSchema({
  type:"object", properties:{ format:{enum:["CSV","PDF","NONE"]} }, required:["format"], additionalProperties:false
});
const options = {contextSize:512, threads:2};
const decoding = {temperature:0, seed:42, maxTokens:24};
async function infer(text) {
  const context = await model.createContext(options);
  try {
    const chat = new LlamaChatSession({contextSequence:context.getSequence(), systemPrompt});
    const start = performance.now();
    const raw = await chat.prompt(text,{...decoding,grammar});
    const ms = Math.round(performance.now()-start);
    let prediction = "INVALID";
    try { prediction = grammar.parse(raw).format; } catch { /* count malformed replies */ }
    return {prediction,ms,raw};
  } finally { await context.dispose(); }
}
await infer("A: Export format is still being discussed.");
const rows = examples.map(([kind,text,expected])=>({
  kind,text,expected,baseline:text.match(/CSV|PDF/g)?.at(-1) ?? "NONE",trials:[]
}));
for (let trial=0;trial<3;trial++) for (const row of rows) row.trials.push(await infer(row.text));
console.log(JSON.stringify({model:"SmolLM2-135M-Instruct Q4_K_M",hash,runner:"node-llama-cpp 3.22.4",node:process.version,
  chip:cpus()[0].model,backend:llama.gpu,gpuLayers:model.gpuLayers,systemPrompt,options,decoding,rows},null,2));
await llama.dispose();

// Run with Node 26. This tests fusion and evidence filters against hand-ranked lists.
// node retrieval.mjs > retrieval.json
import assert from "node:assert/strict";

const fixtures = [
  {query:"Policy P7",keyword:["P7","guide"],vector:["guide","P7"],expected:"P7",blocked:["guide"]},
  {query:"Return window",keyword:["old","policy"],vector:["policy","old"],expected:"policy",blocked:["old"]},
  {query:"Division forecast",keyword:["private"],vector:["private"],expected:null,blocked:["private"]},
  {query:"Who owns the returns service?",keyword:["faq","team"],vector:["team","directory"],expected:"team",blocked:[]},
  {query:"SVC-19",keyword:["SVC-19","SVC-18"],vector:["SVC-18","overview"],expected:"SVC-19",blocked:[]},
  {query:"When can I send it back?",keyword:["shipping","FAQ","rules"],vector:["rules","returns"],expected:"rules",blocked:[]},
  {query:"What qualifies a return?",keyword:["rules","terms"],vector:["terms","rules"],expected:"rules",blocked:[]},
  {query:"Is checkout healthy now?",keyword:["runbook"],vector:["runbook"],expected:null,blocked:["runbook"]},
];
const methods = ["keyword","vector","fusion"];
const cases = fixtures.map(({query,keyword,vector,expected,blocked}) => {
  const allowed = list => list.filter(id=>!blocked.includes(id));
  const lists = [allowed(keyword), allowed(vector)];
  const scores = new Map();
  for (const list of lists) list.forEach((id, i) => scores.set(id,(scores.get(id) ?? 0) + 1/(61+i)));
  // Stable sort keeps keyword order on an exact tie. This is a ranking rule, never proof.
  const fusion = [...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a));
  const predictions = {keyword:lists[0][0]??null,vector:lists[1][0]??null,fusion:fusion[0]??null};
  for (const value of Object.values(predictions)) assert(!blocked.includes(value));
  return {query,keyword,vector,expected,blocked,predictions};
});
const scores = Object.fromEntries(methods.map(method=>[method,cases.filter(row=>row.predictions[method]===row.expected).length]));
console.log(JSON.stringify({scores,cases},null,2));

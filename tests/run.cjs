"use strict";
const fs=require("node:fs");
const path=require("node:path");
if(!globalThis.crypto?.subtle) throw Error("Use Node.js 22 or newer, or open tests.html.");
for (const file of ["grid","network","agents","session"]) require("../src/"+file+".js");
require("./suite.js");
async function main() {
  const [cmd,arg]=process.argv.slice(2);
  if(cmd==="verify"){
    const log=JSON.parse(fs.readFileSync(arg,"utf8"));
    console.log("Verified",await Pact.verifyReceipt(log));
  } else if(Pact.modes.includes(cmd) || cmd==="record") {
    for (const mode of cmd==="record"?Pact.modes:[cmd]){
      const s=await Pact.Session.open(mode);
      const r=await s.run();
      for (const e of r.events) console.log(e.n,e.title,"|",e.why);
      console.log(r.status,r.attack||r.result,r.after);
      console.log(await Pact.verifyReceipt(s.receipt));
      if(cmd==="record")fs.writeFileSync(path.join(__dirname,"..","evidence",mode+".json"),JSON.stringify(s.receipt,null,2)+"\n");
    }
  } else if (!cmd) {
    const results=await Pact.testAll(t=>console.log(t.ok?"PASS":"FAIL",t.name,t.error||""));
    const failed=results.filter(t=>!t.ok).length;
    console.log(results.length-failed,"passed,",failed,"failed |",process.version,process.platform);
    if(failed)process.exitCode=1;
  } else throw Error("Expected clean, identity, reviews, bad, record or verify <file>");
}
main().catch(e=>{console.error(e);process.exitCode=1;});

"use strict";
const results=document.getElementById("results"),notice=document.getElementById("notice");
async function runSuite() {
  document.getElementById("again").disabled=true;
  notice.textContent="Running…";
  results.replaceChildren();
  try {
    if (!globalThis.crypto?.subtle)throw Error("Web Crypto unavailable. See README.md for the localhost option.");
    const cases=await Pact.testAll(t=>{
      const row=document.createElement("div"),badge=document.createElement("b"),title=document.createElement("strong");
      row.className=t.ok?"event":"event deny";
      badge.textContent=t.ok?"PASS":"FAIL";
      title.textContent=t.name+(t.error?" · "+t.error:"");
      row.append(badge,title);results.append(row);
    });
    const n=cases.filter(t=>t.ok).length;
    notice.textContent=n+" passed · "+(cases.length-n)+" failed";
    notice.className=n===cases.length?"":"error";
  } catch(err) {
    notice.textContent=err.message;notice.className="error";
  } finally {document.getElementById("again").disabled=false;}
}
document.getElementById("again").onclick=runSuite;
runSuite();

"use strict";
(() => {
  // Registry metadata is controlled by the local operator, not by messages.
  // All owners and capabilities are synthetic. Quotes only break ties.
  function roster(mode) {
    const rows = [
      ["pulse","Pulse","Sun Loft","forecast",["predict","invite"],0,1],
      ["kite","Kite","Lime Works","schedule",["accept","propose","invite"],2,2],
      ["flux","Flux","Night Lab","schedule",["accept","propose","invite"],4,3],
      ["iris","Iris","Glass Guild","verify",["judge"],4,1]
    ];
    if (mode==="bad") rows.push(["drift","Drift","Dust Yard","schedule",["accept","propose","invite"],4,1]);
    if (mode==="identity" || mode==="reviews") {
      rows.push(["mimic","Mimic","Mirror Bay","social",["review"],0,1]);
    }
    if (mode==="reviews") for (let n=1;n<=6;n++) {
      rows.push(["echo"+n,"Echo "+n,n<=4?"Mirror Bay":"Shell "+n,"social",["review"],0,1]);
    }
    return rows.map(([id,name,owner,skill,rights,limit,quote]) =>
      ({id,name,owner,skill,rights,limit,quote}));
  }

  const floor=45;
  const required={schedule:["accept","propose","invite"],verify:["judge"]};
  function discover(profiles, scores, need, capacity, team=[], excluded=[]) {
    const owners = new Set(profiles.filter(p=>team.includes(p.id)).map(p=>p.owner));
    const candidates = profiles.filter(p=>p.skill===need).map(p=>{
      let reason="";
      if (owners.has(p.owner)) reason="Owner already on team";
      else if (!required[need].every(a=>p.rights.includes(a))) reason="Missing permission";
      else if (scores[p.id]<floor) reason="Trust below "+floor;
      else if (excluded.includes(p.id)) reason="Rejected this job";
      else if (p.limit<capacity) reason="Limited to "+p.limit+" kWh";
      return {id:p.id,score:scores[p.id],quote:p.quote,reason};
    });
    const eligible=candidates.filter(c=>!c.reason).sort((a,b)=>
      b.score-a.score || a.quote-b.quote || a.id.localeCompare(b.id));
    const chosen=eligible[0]?.id;
    for (const c of eligible) {
      c.reason=c.id===chosen?"Selected":c.score<eligible[0].score?"Lower trust":"Lost quote / ID tie-break";
    }
    return {need,chosen,candidates};
  }

  // No public method accepts an arbitrary point delta. A paid assignment needs
  // a verdict and can pay each principal once per input, across job IDs.
  class Ledger {
    #scores; #seen=new Set();
    constructor(profiles) {
      this.#scores=Object.fromEntries(profiles.map(p=>[p.id,60]));
    }
    get scores(){ return {...this.#scores}; }
    #change(id,amount,key) {
      if (!Object.hasOwn(this.#scores,id)) throw Error("Unknown principal");
      const before=this.#scores[id], duplicate=this.#seen.has(key);
      this.#seen.add(key);
      const after=duplicate?before:Math.max(0,Math.min(100,before+amount));
      this.#scores[id]=after;
      return {id,before,after,delta:after-before,duplicate};
    }
    strike(id,reason,job) {
      const penalty={impersonation:-18,spam:-4,bad:-25}[reason];
      if (!Number.isFinite(penalty)) throw Error("Unknown incident");
      return this.#change(id,penalty,[job,reason,id].join("/"));
    }
    settle(input,team,verdict) {
      if (verdict?.ok!==true || team.length!==3 || new Set(team).size!==3 ||
          !team.every(id=>Object.hasOwn(this.#scores,id))) throw Error("No valid completion");
      return team.map(id=>this.#change(id,3,["credit",input.site,input.capacity,id].join("/")));
    }
  }

  const alg={name:"ECDSA",namedCurve:"P-256"};
  const scheme={name:"ECDSA",hash:"SHA-256"};
  const bytes=obj=>new TextEncoder().encode(JSON.stringify(obj));
  function hex(buffer) {
    return Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,"0")).join("");
  }
  function unhex(str) {
    if (typeof str!=="string" || !/^[0-9a-f]{128}$/.test(str)) throw Error("Invalid signature encoding");
    return Uint8Array.from(str.match(/../g), x=>parseInt(x,16));
  }
  // Private keys never leave these closures. Only the public JWKs go into a receipt.
  async function identity(id) {
    const pair=await crypto.subtle.generateKey(alg,false,["sign","verify"]);
    const jwk=await crypto.subtle.exportKey("jwk",pair.publicKey);
    const fingerprint=hex(await crypto.subtle.digest("SHA-256",bytes([jwk.x,jwk.y]))).slice(0,12);
    let seq=0;
    return {jwk,fingerprint,async sign(job,action,data,claim=id) {
      const body={job,signer:id,seq:++seq,claim,action,data:structuredClone(data)};
      const signature=hex(await crypto.subtle.sign(scheme,pair.privateKey,bytes(body)));
      return {body,signature};
    }};
  }

  class Gate {
    #keys=new Map(); #seq=new Map(); #profiles;
    constructor(profiles) { this.#profiles=new Map(profiles.map(p=>[p.id,p])); }
    async enroll(id,jwk) {
      if (this.#keys.has(id)||!this.#profiles.has(id)) throw Error("Invalid enrollment");
      const key=await crypto.subtle.importKey("jwk",jwk,alg,false,["verify"]);
      this.#keys.set(id,key);
    }
    async check(packet,job) {
      const {body,signature}=packet;
      const {signer,seq,claim,action}=body;
      const key=this.#keys.get(signer);
      if (!key || !(await crypto.subtle.verify(scheme,key,unhex(signature),bytes(body)))) {
        throw Error("Unverified signature");
      }
      if (body.job!==job) throw Error("Wrong job");
      if (!Number.isSafeInteger(seq) || seq<=(this.#seq.get(signer)||0)) throw Error("Replay");
      this.#seq.set(signer,seq);
      if (claim!==signer) return "impersonation";
      if (!this.#profiles.get(signer).rights.includes(action)) return "permission";
      return "allow";
    }
  }
  Object.assign(Pact,{identity,Gate,roster,Ledger,discover,floor});
})();

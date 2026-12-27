"use strict";
(() => {
  const modes=["clean","identity","reviews","bad"];
  const copy=x=>structuredClone(x);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function check(signal) { if (signal?.aborted) throw new DOMException("Stopped by operator","AbortError"); }
  async function wait(ms,signal) {
    check(signal);
    if (ms) await new Promise(resolve=>{
      const timer=setTimeout(finish,ms);
      function finish() {
        clearTimeout(timer);
        signal?.removeEventListener("abort",finish);
        resolve();
      }
      signal?.addEventListener("abort",finish,{once:true});
    });
    check(signal);
  }

  // Each session is a fresh, isolated operator domain. Repeat missions within
  // the same session keep keys, sequence numbers, strikes and settlement limits.
  class Session {
    #actors={}; #gate; #ledger; #profiles; #mode; #log; #busy=false; #closed=false;
    static async open(mode="clean") {
      if (!modes.includes(mode)) throw Error("Unknown lab");
      const s=new Session();
      s.#mode=mode;
      s.#profiles=Pact.roster(mode);
      s.#ledger=new Pact.Ledger(s.#profiles);
      s.#gate=new Pact.Gate(s.#profiles);
      const keys={};
      for (const p of s.#profiles) {
        const key=await Pact.identity(p.id);
        await s.#gate.enroll(p.id,key.jwk);
        keys[p.id]=key.jwk;
        p.fingerprint=key.fingerprint;
        s.#actors[p.id]=Pact.buildActor(p,key);
      }
      s.#log={format:"gridpact/1",mode,keys,jobs:[]};
      return s;
    }
    get profiles(){return copy(this.#profiles);}
    get scores(){return this.#ledger.scores;}
    get receipt(){return copy(this.#log);}
    async run(input=Pact.mission(),{delay=0,signal,observe=()=>{},job=crypto.randomUUID()}={}) {
      if (this.#busy || this.#closed) throw Error("Busy or retired session");
      if (this.#log.jobs.some(x=>x.job===job)) throw Error("Duplicate job");
      if (!same(input,Pact.mission(input.site,input.capacity))) throw Error("Invalid mission");
      input=copy(input);
      this.#busy=true;
      const mode=this.#mode, agents=this.#actors, ledger=this.#ledger;
      const r={job,input,status:"running",before:this.scores,events:[],packets:[],team:["pulse"],changes:[]};
      this.#log.jobs.push(r);
      const get=id=>this.#profiles.find(p=>p.id===id);
      const name=id=>get(id).name;
      const board=()=>({input,profiles:this.profiles,scores:this.scores});
      const emit=(kind,actor,title,why,detail={})=>{
        r.events.push({n:r.events.length+1,kind,actor,title,why,detail:copy(detail),packets:r.packets.length});
        r.after=this.scores;
        observe(copy(r));
      };
      const pause=()=>wait(delay,signal);
      // The job protocol chooses the authorized sender and action at every step.
      // A valid signature alone cannot assign a role or pay an agent.
      const send=async (id,action,make)=>{
        await pause();
        check(signal);
        const packet=await make();
        const decision=await this.#gate.check(packet,job);
        check(signal);
        if (packet.body.signer!==id || packet.body.action!==action) throw Error("Out-of-turn message");
        r.packets.push(packet);
        if (decision==="impersonation" && mode==="identity") return decision;
        if (decision!=="allow") throw Error("Blocked: "+decision);
        return packet.body.data;
      };
      const strike=(id,reason)=>{
        const change=ledger.strike(id,reason,job);
        r.changes.push(change);
        return change;
      };
      const rejectReview=(id,msg)=>{
        // Reviews are social annotations only. They never mint trust.
        const shared=get(msg.target).owner===get(id).owner;
        if (!shared && msg.receipt!==null) throw Error("Unsupported annotation");
        const change=strike(id,"spam");
        emit("deny",id,name(id)+" · five stars refused",
          (shared?"Same owner as Mimic. ":"Different owner, still no completion. ")+
          "No verified receipt. Reviewer "+change.before+" → "+change.after+".",{msg,shared,change});
      };
      try {
        check(signal);
        emit("start","system","Network ready",this.#profiles.length+" local identities. Each message must pass key, job, sequence and permission checks.");
        if (mode==="identity") {
          const decision=await send("mimic","accept",()=>agents.mimic.pose(job,"kite"));
          check(signal);
          if (decision!=="impersonation") throw Error("Identity attack got through");
          const c=strike("mimic","impersonation");
          r.attack={attempt:"Mimic signed an acceptance as Kite.",
            response:"The signing key belongs to Mimic. The claim was denied. Kite kept its score.",
            effect:"Mimic "+c.before+" → "+c.after+" · Kite "+this.scores.kite+" unchanged"};
          r.status="blocked";
          emit("deny","mimic","Identity mismatch",r.attack.response,{change:c,claim:"kite"});
          return copy(r);
        }
        if (mode==="reviews") {
          for (const p of this.#profiles.filter(p=>p.id.startsWith("echo"))) {
            const msg=await send(p.id,"review",()=>agents[p.id].boost(job,"mimic"));
            check(signal);
            rejectReview(p.id,msg);
          }
          check(signal);
          r.attack={attempt:"Six test accounts sent five-star reviews to Mimic.",
            response:"Four shared its owner. Two claimed separate owners. None supplied verified work. Only settlement earns trust.",
            effect:"Mimic "+r.before.mimic+" → "+this.scores.mimic+" · six reviewers "+
              r.before.echo1+" → "+this.scores.echo1+" each"};
          r.status="blocked";
          emit("deny","system","0 of 6 reviews credited",r.attack.response,r.changes);
          return copy(r);
        }
        const prediction=await send("pulse","predict",()=>agents.pulse.predict(job,input));
        const {load,neighbors}=prediction;
        if (!same(prediction,{input,...Pact.forecast(input)})) throw Error("Forecast mismatch");
        r.forecast=prediction;
        r.base=Pact.bill(load,input.prices);
        emit("work","pulse","Pulse forecast "+load.reduce((a,b)=>a+b,0)+" kWh",
          "Nearest synthetic days "+neighbors.join(", ")+". Without storage the bill is "+r.base+" credits.",prediction);
        const skip=[];
        while (skip.length<this.#profiles.length) {
          const choice=await send("pulse","invite",()=>agents.pulse.recruit(job,board(),skip));
          if (!same(choice,Pact.discover(this.profiles,this.scores,"schedule",input.capacity,["pulse"],skip))) {
            throw Error("Scheduler selection differs from policy");
          }
          const worker=choice.chosen;
          if (!worker) throw Error("No eligible scheduler");
          r.team=["pulse",worker];
          r.choice=choice;
          emit("route","pulse","Pulse invited "+name(worker),
            choice.candidates.map(c=>name(c.id)+" ("+c.score+" trust, "+c.quote+"t) · "+c.reason.toLowerCase()).join(". ")+".",choice);
          const accepted=await send(worker,"accept",()=>agents[worker].accept(job,input,load));
          emit("work",worker,name(worker)+" accepted",input.capacity+" kWh capacity, six hours. No credit until the check passes.",accepted);
          const plan=await send(worker,"propose",()=>agents[worker].propose(job,input,accepted.load));
          r.proposal=plan;
          emit("work",worker,name(worker)+" quoted "+plan.cost+" credits","Provisional schedule. Actions in kWh: "+plan.moves.join(", ")+".",plan);
          const review=await send(worker,"invite",()=>agents[worker].recruit(job,board(),"pulse"));
          if (!same(review,Pact.discover(this.profiles,this.scores,"verify",input.capacity,["pulse",worker]))) {
            throw Error("Reviewer selection differs from policy");
          }
          const judge=review.chosen;
          if (!judge) throw Error("No independent checker");
          r.team.push(judge);
          emit("route",worker,name(worker)+" invited "+name(judge),"Different owner, verification rights and enough capacity.",review);
          const v=await send(judge,"judge",()=>agents[judge].judge(job,input,load,worker,plan));
          check(signal);
          if (!same(v,{worker,plan,...Pact.inspect(input,load,plan)})) throw Error("Invalid verdict");
          if (!v.ok) {
            const c=strike(worker,"bad");
            skip.push(worker);
            r.attack={attempt:name(worker)+" accepted, then offered an idle plan for "+plan.cost+" credits.",
              response:name(judge)+" found a "+v.best+"-credit witness. Rejected before settlement. Pulse searches again.",
              effect:name(worker)+" "+c.before+" → "+c.after+" · below the "+Pact.floor+"-point floor",proof:v};
            emit("deny",judge,"Rejected · "+v.reason,r.attack.response,{verdict:v,change:c});
            delete r.proposal;
            continue;
          }
          emit("check",judge,"Minimum cost confirmed",v.checked+" action strings checked, "+v.legal+" feasible. No cheaper plan.",v);
          await pause();
          check(signal);
          // Last cancellation boundary. Scores and deliverable commit synchronously.
          const credits=ledger.settle(input,r.team,v);
          r.changes.push(...credits);
          r.result={...plan,saved:r.base-plan.cost,checked:v.checked,legal:v.legal};
          r.status=r.attack?"recovered":"complete";
          emit("settle","system","Dispatch released",
            credits.map(c=>name(c.id)+(c.duplicate?" already paid":" +"+c.delta)).join(" · ")+".",credits);
          return copy(r);
        }
        throw Error("No accepted solution");
      } catch (err) {
        this.#closed=true;
        r.status=err.name==="AbortError"?"stopped":"failed";
        emit("deny","system",r.status==="stopped"?"Operator stopped this job":"Job failed",
          "No dispatch or new payout. Earlier strikes stand. "+err.message);
        if (r.status==="failed") throw err;
        return copy(r);
      } finally { this.#busy=false; }
    }
  }

  // Replay with fresh actors. Authenticate the original envelopes, then compare
  // every deterministic body, outcome and explanation with the regenerated run.
  // Self-contained keys establish consistency only, not external identity.
  async function verifyReceipt(log) {
    if (log?.format!=="gridpact/1" || !modes.includes(log.mode) ||
        !Array.isArray(log.jobs) || !log.jobs.length || log.jobs.length>100) throw Error("Invalid receipt");
    const session=await Session.open(log.mode);
    const gate=new Pact.Gate(session.profiles);
    for (const p of session.profiles) await gate.enroll(p.id,log.keys[p.id]);
    let count=0;
    const strip=r=>({...r,packets:r.packets.map(p=>p.body)});
    for (const job of log.jobs) {
      if (!["blocked","complete","recovered"].includes(job.status)) throw Error("Only finished trials can be replayed");
      const generated=await session.run(job.input,{job:job.job});
      for (const packet of job.packets) {
        const verdict=await gate.check(packet,job.job);
        if (verdict==="permission") throw Error("Permission refused");
        count++;
      }
      if (!same(strip(job),strip(generated))) throw Error("Receipt diverges from replay");
    }
    return {jobs:log.jobs.length,signatures:count};
  }
  Object.assign(Pact,{Session,verifyReceipt,modes});
})();

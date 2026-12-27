"use strict";
// Runs unchanged in the browser and in Node. Every test owns fresh state.
(() => {
  const {Session,mission,verifyReceipt,forecast,inspect,optimize,discover,roster}=Pact;
  const tests=[];
  function test(name,run){tests.push({name,run});}
  function assert(ok,msg="Assertion failed"){if (!ok) throw Error(msg);}
  function eq(a,b) {
    assert(JSON.stringify(a)===JSON.stringify(b),
      "Expected "+JSON.stringify(b)+" but got "+JSON.stringify(a));
  }
  async function rejects(fn,pattern) {
    try { await fn(); } catch(e) {if(pattern.test(e.message)) return; throw e;}
    throw Error("Expected rejection: "+pattern);
  }
  test("Three distinct owners deliver a six-hour minimum",async()=>{
    const s=await Session.open(),r=await s.run();
    eq(r.team,["pulse","kite","iris"]);
    eq(new Set(s.profiles.filter(p=>r.team.includes(p.id)).map(p=>p.owner)).size,3);
    eq(r.forecast.load,[4,2,4,7,5,3]);
    eq(r.base,177);
    eq(r.result,{cost:161,moves:[1,1,0,-1,-1,0],saved:16,checked:729,legal:50});
    eq(r.after,{pulse:63,kite:63,flux:60,iris:63});
    eq(r.packets.map(p=>p.body.action),["predict","invite","accept","propose","invite","judge"]);
  });
  test("Capacity changes the selected partner without user selection",async()=>{
    const s=await Session.open();
    const r=await s.run(mission("studio",4));
    eq(r.team,["pulse","flux","iris"]);
    assert(r.choice.candidates.some(c=>c.reason.includes("Limited")));
    eq(r.forecast.neighbors,[5,6,4]);
  });
  test("Discovery enforces rights, owner separation, reputation and no-match",()=>{
    const pool=roster("clean");
    const s={pulse:60,kite:60,flux:70,iris:60};
    const pick=()=>discover(pool,s,"schedule",2,["pulse"]).chosen;
    eq(pick(),"flux");
    s.flux=44;
    eq(pick(),"kite");
    pool[1].owner=pool[0].owner;
    eq(pick(),undefined);
    pool[1].owner="Separate";
    pool[1].rights=["accept","invite"];
    eq(pick(),undefined);
  });
  test("Every site and battery size agrees with the exhaustive checker",()=>{
    for(const site of Object.keys(Pact.sites)) for(const cap of [1,2,3,4]){
      const m=mission(site,cap),{load}=forecast(m);
      const check=inspect(m,load,optimize(m,load));
      assert(check.ok && check.checked===729 && check.best<Pact.bill(load,m.prices));
    }
  });
  test("Checker catches bad rates, capacity, false totals, missing and idle work",()=>{
    const m=mission(),{load}=forecast(m);
    for(const moves of [null,[0],[2,0,0,0,0,0],[1,1,1,0,0,0],[1,0,0,0,0,0],[-1,0,0,0,0,0]]) {
      assert(!inspect(m,load,{moves,cost:161}).ok);
    }
    eq(inspect(m,load,{...optimize(m,load),cost:1}).reason,"False cost");
    eq(inspect(m,load,{moves:Array(6).fill(0),cost:177}).reason,"Cheaper schedule exists");
  });
  test("Impersonation penalizes the authenticated liar and spares Kite",async()=>{
    const s=await Session.open("identity"),r=await s.run();
    eq(r.status,"blocked"); eq(r.after.mimic,42); eq(r.after.kite,60);
    eq(r.packets[0].body.claim,"kite"); eq(r.packets[0].body.signer,"mimic");
    assert(!r.result);eq((await verifyReceipt(s.receipt)).signatures,1);
  });
  test("Six signed five-star reviews cannot mint points, even across owners",async()=>{
    const s=await Session.open("reviews"),r=await s.run();
    eq(r.after.mimic,60); eq(r.packets.length,6);
    eq(new Set(r.packets.map(p=>p.body.signer)).size,6);
    eq(r.events.filter(e=>e.detail.shared===true).length,4);
    for(const p of r.packets){eq(p.body.data.stars,5);eq(r.after[p.body.signer],56);}
    eq((await verifyReceipt(s.receipt)).signatures,6);
  });
  test("Bad work is actually accepted, disproved, penalized and rerouted",async()=>{
    const s=await Session.open("bad"),r=await s.run();
    eq(r.status,"recovered");eq(r.after.drift,35);
    eq(r.packets.filter(p=>p.body.action==="accept").map(p=>p.body.signer),["drift","kite"]);
    eq(r.attack.proof.actual,177);eq(r.attack.proof.best,161);
    eq(r.result.moves,r.attack.proof.witness);
    eq(r.team,["pulse","kite","iris"]);eq((await verifyReceipt(s.receipt)).signatures,11);
    const next=await s.run(mission("library",4));
    eq(next.team,["pulse","flux","iris"]); eq(next.after.drift,35);
    assert(!next.packets.some(p=>p.body.signer==="drift"));
  });
  test("Repeated input cannot farm rewards, even with a new job ID",async()=>{
    const s=await Session.open();
    const a=await s.run(),b=await s.run();
    eq(a.after,b.after);assert(b.changes.every(c=>c.duplicate));
    const c=await s.run(mission("studio",2));eq(c.after.kite,66);
    eq(await verifyReceipt(s.receipt),{jobs:3,signatures:18});
    await rejects(()=>s.run(mission(),{job:a.job}),/Duplicate/);
  });
  test("Gate rejects altered signatures, a forged signer, wrong jobs and replay",async()=>{
    const g=new Pact.Gate(roster("clean"));
    const a=await Pact.identity("pulse"),b=await Pact.identity("kite");
    await g.enroll("pulse",a.jwk);await g.enroll("kite",b.jwk);
    assert(!("d" in a.jwk));
    const p=await a.sign("j","predict",{value:2});
    const altered=structuredClone(p);altered.body.data.value=5;
    await rejects(()=>g.check(altered,"j"),/signature/);
    const forged=structuredClone(p);forged.body.signer="kite";
    await rejects(()=>g.check(forged,"j"),/signature/);
    await rejects(()=>g.check(p,"other"),/Wrong job/);
    eq(await g.check(p,"j"),"allow");
    await rejects(()=>g.check(p,"j"),/Replay/);
    await rejects(()=>g.enroll("pulse",b.jwk),/enrollment/);
  });
  test("A real scheduler signature cannot authorize a verdict",async()=>{
    const key=await Pact.identity("kite"),gate=new Pact.Gate(roster("clean"));
    await gate.enroll("kite",key.jwk);
    eq(await gate.check(await key.sign("j","judge",{ok:true}),"j"),"permission");
  });
  test("Stop at the last boundary prevents output and payout",async()=>{
    const s=await Session.open(),ctrl=new AbortController();
    const r=await s.run(mission(),{signal:ctrl.signal,observe(x){
      if(x.events.at(-1).kind==="check")ctrl.abort();
    }});
    eq(r.status,"stopped"); assert(!r.result); eq(r.after,r.before);
    await rejects(()=>s.run(),/retired/);
    await rejects(()=>verifyReceipt(s.receipt),/finished/);
  });
  test("Stop during recovery preserves the strike but pays nobody",async()=>{
    const s=await Session.open("bad"),ctrl=new AbortController();
    const r=await s.run(mission(),{signal:ctrl.signal,observe(x){if(x.attack)ctrl.abort();}});
    eq(r.status,"stopped");eq(r.after.drift,35);eq(r.after.kite,60);assert(!r.result);
  });
  test("Concurrent starts fail closed and a waiting job can be cancelled",async()=>{
    const s=await Session.open(),ctrl=new AbortController();
    const pending=s.run(mission(),{delay:1000,signal:ctrl.signal});
    await rejects(()=>s.run(),/Busy/);
    ctrl.abort();eq((await pending).status,"stopped");
  });
  test("Export replay detects edited totals, reasons and signed bodies",async()=>{
    const s=await Session.open();await s.run();
    const a=s.receipt;a.jobs[0].result.cost=0;
    await rejects(()=>verifyReceipt(a),/diverges/);
    const b=s.receipt;b.jobs[0].events[0].why="Changed";
    await rejects(()=>verifyReceipt(b),/diverges/);
    const c=s.receipt;c.jobs[0].packets[0].body.data.load[0]=99;
    await rejects(()=>verifyReceipt(c),/signature/);
    eq((await verifyReceipt(s.receipt)).jobs,1);
  });
  test("All twelve missions recover from the bad worker",async()=>{
    for (const site of Object.keys(Pact.sites)) for (const cap of [1,2,3,4]) {
      const r=await (await Session.open("bad")).run(mission(site,cap));
      eq(r.status,"recovered");eq(r.after.drift,35);
      eq(r.team[1],cap>2?"flux":"kite");assert(r.result.saved>0);
    }
  });
  Pact.testAll=async function(onCase=()=>{}){
    const results=[];
    for (const {name,run} of tests) {
      let entry={name,ok:true};
      try{await run();}catch(error){entry={name,ok:false,error:error.stack||error.message};}
      results.push(entry);onCase(entry);
    }
    return results;
  };
})();

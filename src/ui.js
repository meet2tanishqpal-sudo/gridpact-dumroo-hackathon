"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const json=x=>"<pre>"+esc(JSON.stringify(x,null,2))+"</pre>";
  const labels={clean:"Mission",identity:"Impersonation",reviews:"Fake reviews",bad:"Bad work"};
  const roles={forecast:"Forecast",schedule:"Schedule",verify:"Verify",social:"Social"};
  const hours=["16:00","17:00","18:00","19:00","20:00","21:00"];
  const colors={pulse:"#7be5c5",kite:"#bdaafa",flux:"#89c4ff",iris:"#ffca81",drift:"#ff9b87",mimic:"#ff9b87",echo1:"#e6aeff",gate:"#81d6fb"};
  let session,report,mode="clean",running=false,controller,touring=false,summary=[];
  const input=()=>Pact.mission($("site").value,Number($("cap").value));
  const profiles=()=>session?.profiles||Pact.roster(mode);
  const find=id=>profiles().find(p=>p.id===id);
  const names=id=>find(id)?.name||"Registry";
  const score=id=>report?.after?.[id]??session?.scores[id]??60;
  function robot(id) {
    const color=colors[id]||"#bbdcf4";
    const corners=id==="iris"?27:id==="kite"?12:19;
    const top=id==="pulse"?'<path d="M50 24V10"/><circle cx="50" cy="8" r="5"/>'
      :id==="iris"?'<path d="M39 20Q50 -3 61 20"/>'
      :'<path d="M27 27 20 10 40 20M73 27 80 10 60 20"/>';
    const face=id==="iris"?'<circle cx="50" cy="44" r="11" fill="'+color+'"/><circle cx="50" cy="44" r="6" fill="#203542"/><circle cx="53" cy="41" r="3" fill="white"/>'
      :'<g fill="'+color+'"><rect x="34" y="37" width="8" height="15" rx="4"/><rect x="58" y="37" width="8" height="15" rx="4"/></g>';
    return `<svg viewBox="0 0 100 86" aria-hidden="true">
      <ellipse cx="50" cy="82" rx="26" ry="3" fill="#051922" opacity=".48"/>
      <g fill="${color}" stroke="#0a202b" stroke-width="3.3" stroke-linejoin="round">
        ${top}<rect x="31" y="59" width="38" height="21" rx="10"/>
        <rect x="4" y="35" width="92" height="23" rx="9"/>
        <rect x="12" y="17" width="76" height="53" rx="${corners}"/>
      </g><rect x="20" y="26" width="60" height="35" rx="16" fill="#102934"/>
      <path d="M30 22h22" stroke="white" opacity=".6" stroke-width="3" stroke-linecap="round"/>${face}</svg>`;
  }
  function node(id,role,active) {
    const delta=score(id)-(report?.before?.[id]??60);
    const bottom=id==="gate"?"Key + scope":'Trust '+score(id)+(delta?' <em>'+(delta>0?"+":"")+delta+'</em>':"");
    return `<button class="node ${active?"active":""}" data-profile="${id}" title="Inspect ${names(id)}">
      ${robot(id)}<b>${names(id)}</b><small>${role}</small><span class="score">${bottom}</span></button>`;
  }
  function wire(label,lit){return '<div class="wire '+(lit?'lit':'')+'"><span>'+label+'</span></div>';}
  function showChain() {
    const r=report, e=r?.events.at(-1);
    const n=(id,label)=>node(id,label,r?.status==="running" && e?.actor===id);
    const ready=!r;
    let html;
    if(mode==="identity" || mode==="reviews"){
      const fake=mode==="reviews";
      html=n(fake?"echo1":"mimic",fake?"1 of 6 raters":"Claimant")+wire(fake?"5 STARS":"CLAIM",!!r?.packets.length)+
        n("gate","Policy gate")+wire(r?.status==="blocked"?"DENIED":"CHECK",false)+
        n(fake?"mimic":"kite",fake?"Beneficiary":"Target");
    } else {
      const planner=r?.team[1]||Pact.discover(profiles(),session?.scores||Object.fromEntries(profiles().map(p=>[p.id,60])),
          "schedule",input().capacity,["pulse"]).chosen;
      html=n("pulse","Forecast")+wire("LOAD",r?.team.length>1)+n(planner,"Schedule")+
        wire("PLAN",r?.team.length>2)+n("iris","Verify");
    }
    $("chain").innerHTML=html;
    const status=r?.status||"ready";
    const words={ready:"Preview",running:"Running",blocked:"Blocked",complete:"Verified",recovered:"Recovered",failed:"Failed",stopped:"Stopped"};
    $("status").className="pill "+(ready?"":status==="running"?"working":["failed","stopped"].includes(status)?"fail":"good");
    $("status").textContent=words[status];
    $("caption").innerHTML=e?"<b>"+esc(e.title)+"</b> · "+esc(e.why):"Predicted route · Run to discover partners. Select any agent to inspect its profile.";
  }
  function showNotice(value="",error=false) {
    $("notice").hidden=!value;$("notice").className=error?"error":"";
    $("notice").textContent=value;
  }
  function cards() {
    const r=report,m=r?.input||input(),res=r?.result;
    const row=(label,data,move=false)=>'<tr><th>'+label+'</th>'+data.map(v=>
      '<td class="'+(move?(v>0?"charge":v<0?"release":""):"")+'">'+(move && v>0?"+":"")+v+'</td>').join("")+'</tr>';
    const buttons='<div class="row bottom"><button class="sub" id="repeat">Repeat with current scores</button>'+
      '<button class="sub" id="nextSite">Next site · keep scores</button>'+
      '<button class="text" id="math">How it works ↗</button></div>';
    if(res) {
      let q=0;
      $("out").innerHTML=`<div class="row"><h2>Verified dispatch</h2><div class="space"></div><button class="text" id="csv">Schedule CSV ↓</button></div>
      <div class="stats"><div>Idle bill<b>${r.base}</b></div><div>Final bill<b>${res.cost}</b></div><div>Saved credits<b>${res.saved} · ${Math.round(100*res.saved/r.base)}%</b></div></div>
      <table><tbody>${row("Hour",hours)}${row("Price",m.prices)}${row("Load",r.forecast.load)}
      ${row("Battery",res.moves,true)}${row("Stored",res.moves.map(a=>q+=a))}</tbody></table>
      <p class="hint">+ charge / − discharge in kWh. Iris checked ${res.checked} sequences and found ${res.legal} feasible plans.</p>${buttons}`;
    } else if (r?.attack && !r.attack.proof) {
      $("out").innerHTML='<h2>'+labels[mode]+' · result</h2><h3>Attempt</h3><p>'+esc(r.attack.attempt)+
        '</p><h3>Response</h3><p>'+esc(r.attack.response)+'</p><p class="outcome">'+esc(r.attack.effect)+'</p>';
    } else {
      const max=Math.max(...m.prices);
      $("out").innerHTML=`<div class="row"><h2>Hourly tariff</h2><div class="space"></div><span class="tag">CREDITS / KWH</span></div>
        <p>${m.name} · ${m.heat} °C · occupancy index ${m.busy}/10</p>
        <div class="chart">${m.prices.map((v,i)=>'<div><div class="bar"><strong>'+v+'</strong><i class="'+
        (v>=max*.74?'peak':'')+'" style="height:'+Math.round(55*v/max)+'px"></i></div><small>'+hours[i]+'</small></div>').join("")}</div>
        <p class="hint">${r?.forecast?"Forecast "+r.forecast.load.join(" · ")+" kWh. Baseline "+r.base+" credits.":"Charge in cheap hours. Discharge at peaks. Start and finish empty."} <button class="text" id="math">Model details ↗</button></p>`;
    }
    $("labResult").innerHTML=r?.attack?'<b>'+esc(r.attack.effect)+'</b><br>'+esc(r.attack.response)+
      (r.attack.proof?'<br><button class="text" id="proof">Compare both plans ↗</button>':""):"";
    if(!r?.attack && mode==="bad" && r?.result && r.before.drift<Pact.floor) {
      $("labResult").innerHTML="<b>Drift stayed excluded at "+r.before.drift+".</b><br>Trust below 45. The new job went directly to "+names(r.team[1])+".";
    }
    for(const b of document.querySelectorAll("#repeat,#nextSite"))b.disabled=running;
  }
  function eventHtml(e,verbose) {
    const packet=report.packets[e.packets-1];
    const owns=packet && e.actor===packet.body.signer && e.kind!=="settle";
    return `<div class="event ${e.kind}"><b>${String(e.n).padStart(2,"0")}</b><div>
      <strong>${esc(e.title)}</strong><p>${esc(e.why)}</p>
      ${verbose?'<details><summary>Evidence'+(owns?" + signed message":"")+'</summary>'+json(e.detail)+(owns?json(packet):"")+'</details>':""}</div></div>`;
  }
  function render() {
    showChain();cards();
    $("feed").innerHTML=report?report.events.slice(-3).reverse().map(e=>eventHtml(e,false)).join(""):
      '<div class="event"><b>i</b><div><strong>Waiting for a mission</strong><p>Partner choices, signed handoffs and trust changes will appear here.</p></div></div>';
    $("save").disabled=running||!["complete","blocked","recovered"].includes(report?.status);
    $("trail").disabled=!report;
    document.querySelectorAll("[data-mode]").forEach(b=>b.classList.toggle("selected",b.dataset.mode===mode));
  }
  function modal(title,html) {
    $("dialogTitle").textContent=title;$("inside").innerHTML=html;
    if(running)$("inside").insertAdjacentHTML("afterbegin",'<button class="stop" id="modalStop">■ Stop run</button>');
    if(!$("dialog").open)$("dialog").showModal();
    $("dialog").scrollTop=0;
  }
  function people(id) {
    if(id==="gate")return rules();
    const rows=profiles().filter(p=>!id||p.id===id).map(p=>`<section><h3>${p.name} · ${score(p.id)}/100</h3>
      <p>Owner <b>${p.owner}</b> · ${roles[p.skill]}${p.limit?" up to "+p.limit+" kWh":""}
      ${p.skill==="schedule"?" · quoted ticks "+p.quote:""}</p><p>Allowed actions · ${p.rights.join(", ")}</p>
      <code>${p.fingerprint?"P-256 key · "+p.fingerprint:"Key issued at run time"}</code></section>`).join("");
    modal(id?"Agent profile":"Directory · "+profiles().length+" agents",
      '<p>These fictional owners are assigned by a local registry. A profile can only use its listed actions in the assigned turn.</p>'+rows);
  }
  function rules() {
    modal("How trust works",`<h3>Choose a partner</h3><p>Pulse needs a scheduler. Schedulers need an independent verifier. Filter by capability, capacity, permissions, different owners and at least 45 points. Rank by trust, then lower quoted time, then ID. A fast liar can win once.</p>
    <h3>Check the sender</h3><p>Each actor gets a fresh non-exportable P-256 signing key. The gate checks signatures, job IDs, increasing message numbers, claims and action rights. An invalid signature cannot charge the victim.</p>
    <h3>Pay for a verified result</h3><p>Everyone starts at 60. Each of the three participants earns 3 once per site and capacity in a network. Signed impersonation costs 18, review spam costs its author 4 and rejected work costs 25. Scores stay within 0–100. Stars never pay.</p>
    <h3>Experiment boundaries</h3><p>Run mission, manual changes to inputs and each lab start fresh. Repeat and Next site keep the current keys and scores. Stop cancels at the next handoff before release. Prior strikes remain. This one-page sandbox trusts the registry, browser and code. It cannot stop a malicious host or establish real ownership.</p>`);
  }
  function math() {
    modal("What the agents compute",`<h3>Pulse · local regression</h3><p>The forecast averages the three closest of 12 labelled synthetic days, rounded per hour. Squared distance uses temperature divided by 5 and occupancy divided by 2. There is no cloud model or live sensor.</p>
    <h3>Kite or Flux · dynamic programming</h3><p>For every hour and stored energy level, keep the cheapest route. Buy forecast load plus the battery action at the hourly tariff. Store or release at most 1 kWh per hour. No export, loss or battery wear. Start and finish at zero.</p>
    <h3>Iris · independent enumeration</h3><p>Reprice the proposal and try every six-action combination, including idle. A cheaper legal example disproves optimality. The certificate concerns the predicted load only. Forecast accuracy is unproven.</p>
    <details><summary>All 12 training rows</summary>${json(Pact.history)}</details>`);
  }
  function setRunning(yes) {
    running=yes;
    for(const b of document.querySelectorAll("#site,#cap,#start,#tour,#verify,[data-mode],#repeat,#nextSite"))b.disabled=yes;
    $("stop").disabled=!yes;
  }
  function stop() {
    if(!running)return;
    controller.abort();
    $("dialog").close();
    showNotice("Stop requested. No further handoffs will start.",true);
  }
  function gap(ms) {
    return new Promise(resolve=>{
      const signal=controller.signal;
      const timer=setTimeout(done,ms);
      function done(){clearTimeout(timer);signal.removeEventListener("abort",done);resolve();}
      signal.addEventListener("abort",done,{once:true});
      if(signal.aborted)done();
    });
  }
  async function launch(which,reuse=false) {
    if(running)return;
    controller=new AbortController();
    window.scrollTo(0,0);
    touring=which==="tour";summary=[];setRunning(true);showNotice();
    const signal=controller.signal;
    try {
      if(!globalThis.crypto?.subtle)throw Error("Web Crypto unavailable. Try the localhost option in README.md.");
      for(const [i,scenario] of (touring?Pact.modes:[which]).entries()){
        if(signal.aborted)break;
        mode=scenario;report=null;
        if(!reuse)session=null;
        if(touring)showNotice(["1 / 4   ·   Mission — Watch Pulse recruit a scheduler, then see Iris prove the minimum.",
          "2 / 4   ·   Impersonation — Mimic signs with its own key but claims to be Kite.",
          "3 / 4   ·   Fake reviews — Six test accounts try to boost one profile.",
          "4 / 4   ·   Bad work — A fast new worker wins the job. Can its schedule survive a check?"][i]);
        render();
        if(!session)session=await Pact.Session.open(mode);
        if(signal.aborted)break;
        if(touring)await gap(1200);
        if(signal.aborted)break;
        const result=await session.run(input(),{delay:touring?1150:730,signal,observe:r=>{report=r;render();}});
        if(signal.aborted)break;
        if(touring) {
          summary.push({scenario,result,receipt:session.receipt});
          showNotice((i+1)+" / 4   ·   "+labels[mode]+"   ·   "+(result.attack?.effect||
            "Verified "+result.base+" → "+result.result.cost+" credits. Each team member earned 3 points."));
          await gap(4400);
        }
      }
      if(signal.aborted)showNotice(report?.status==="stopped"?
        "Stopped. No dispatch or payout for this job. Existing strikes are retained.":
        "Demo stopped. Already completed jobs remain valid.",true);
      else if(touring)showNotice("Demo complete · Four independent runs. Select the summary to inspect or export each result.");
    } catch(e) {
      showNotice("Run failed · "+e.message,true);
    } finally {
      setRunning(false);render();
      if(touring && !signal.aborted && summary.length===4) {
        $("notice").insertAdjacentHTML("beforeend",'<button class="sub" id="summary">Demo summary ↗</button>');
        recap();
      }
      touring=false;
    }
  }
  function recap() {
    modal("Demo results · four fresh networks",summary.map(({scenario,result:r},i)=>
      '<section><h3>'+labels[scenario]+' · '+r.status+'</h3><p>'+esc(r.attack?r.attack.attempt+" "+r.attack.response:
        r.team.map(id=>names(id)).join(" → ")+" · "+r.result.checked+" sequences checked.")+'</p><p><b>'+
        esc(r.attack?.effect||r.base+" → "+r.result.cost+" credits · +3 per agent")+
        '</b></p><button class="text" data-receipt="'+i+'">Download signed record ↓</button></section>').join(""));
  }
  function save(name,content,type="application/json") {
    const link=document.createElement("a");
    link.download=name;link.href=URL.createObjectURL(new Blob([content],{type}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  }
  function receipt(log) { save("gridpact-"+log.mode+".json",JSON.stringify(log,null,2)); }
  function csv() {
    const {forecast:f,input:m,result:r}=report;
    let q=0;
    const rows=hours.map((h,i)=>{
      const a=r.moves[i],grid=f.load[i]+a;q+=a;
      return [h,m.prices[i],f.load[i],a,q,grid,grid*m.prices[i]].join(",");
    });
    save("dispatch-"+m.site+".csv",["hour,credits_per_kWh,load_kWh,battery_kWh,stored_kWh,grid_kWh,credits",...rows].join("\r\n"),"text/csv");
  }
  $("upload").onchange=async()=>{
    const file=$("upload").files[0];$("upload").value="";
    if(!file)return;
    try {
      if(file.size>4000000)throw Error("File exceeds 4 MB.");
      const verified=await Pact.verifyReceipt(JSON.parse(await file.text()));
      modal("Receipt verified","<p>Replayed "+verified.jobs+" job(s) and checked "+verified.signatures+" signatures, decisions, results and scores. The public keys are supplied by the receipt. This proves internal consistency only.</p>");
    } catch(e) { modal("Receipt rejected","<p>"+esc(e.message)+"</p>"); }
  };
  $("site").onchange=$("cap").onchange=()=>{
    session=null;report=null;mode="clean";showNotice();render();
  };
  document.addEventListener("keydown",e=>{if(e.key==="Escape" && running){e.preventDefault();stop();}});
  document.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b || b.disabled)return;
    const d=b.dataset;
    if(d.mode)return launch(d.mode);
    if(d.profile)return people(d.profile);
    if(d.receipt!==undefined)return receipt(summary[Number(d.receipt)].receipt);
    switch(b.id){
      case "start":return launch("clean");
      case "repeat":return launch(mode,true);
      case "nextSite":
        $("site").selectedIndex=($("site").selectedIndex+1)%$("site").options.length;
        return launch(mode,true);
      case "tour":return launch("tour");
      case "summary":return recap();
      case "stop":case "modalStop":return stop();
      case "close":return $("dialog").close();
      case "people":return people();
      case "rules":return rules();
      case "math":return math();
      case "trail":return modal("Decision trail · "+report.events.length,
          '<p>Snapshot in execution order. Expand an event for its evidence.</p>'+report.events.map(e=>eventHtml(e,true)).join(""));
      case "proof":{
        const v=report.attack.proof;
        return modal("A cheaper schedule disproves the claim","<h3>Drift · "+v.actual+" credits</h3><p>Battery actions · "+v.plan.moves.join(", ")+
          "</p><h3>Iris · "+v.best+" credits</h3><p>Battery actions · "+v.witness.join(", ")+"</p><p>Both are feasible. The cheaper plan saves "+
          (v.actual-v.best)+" credits. Pulse rejects the original and repeats discovery.</p>");
      }
      case "save":return receipt(session.receipt);
      case "verify":return $("upload").click();
      case "csv":return csv();
    }
  });
  render();
})();

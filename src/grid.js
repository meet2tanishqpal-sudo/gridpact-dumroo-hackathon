// The world is deliberately small: integer energy blocks and six one-hour slots.
// No real-world device, account, grid or price feed is attached.
"use strict";
globalThis.Pact = {};
(() => {
  const sites = {
    atrium: {name:"Solar campus", heat:32, busy:7, prices:[3,2,5,12,9,4]},
    studio: {name:"Night studio", heat:25, busy:9, prices:[6,3,2,5,14,10]},
    library:{name:"Reading room", heat:22, busy:4, prices:[2,8,13,6,3,9]}
  };
  // Fictional metered days [degrees, occupancy index, net hourly demand in kWh].
  const history = [
    [20,3,[2,2,3,4,3,1]], [21,5,[3,2,4,5,4,2]], [23,4,[2,1,3,4,3,2]],
    [24,8,[3,3,3,5,7,6]], [25,9,[4,3,4,6,8,5]], [26,9,[3,2,4,6,7,6]],
    [28,6,[3,2,4,5,6,4]], [30,7,[4,2,4,6,5,3]], [33,8,[4,3,5,7,6,4]],
    [32,6,[3,1,4,7,5,3]], [36,8,[5,2,6,8,7,4]], [37,9,[6,3,6,8,8,5]]
  ];
  function mission(site="atrium", capacity=2) {
    if (!Object.hasOwn(sites, site) || ![1,2,3,4].includes(capacity)) {
      throw new RangeError("Unknown synthetic site or storage size");
    }
    return {site, capacity, ...structuredClone(sites[site])};
  }

  // Pulse is a non-parametric regression agent. Fit = retain the labelled days.
  // Features are normalized by typical spreads, then the closest three vote.
  function forecast({heat,busy}) {
    const rows = history.map(([h,b,load],i) => ({
      day:i+1, d:((h-heat)/5)**2 + ((b-busy)/2)**2, load
    })).sort((a,b) => a.d-b.d || a.day-b.day).slice(0,3);
    return {
      neighbors:rows.map(x=>x.day),
      load:rows[0].load.map((_,i)=>Math.round(rows.reduce((s,x)=>s+x.load[i],0)/3))
    };
  }
  const bill = (load, prices) => load.reduce((s,q,i)=>s+q*prices[i],0);

  // Shortest path over (hour, charge). Positive = buy an extra block to store.
  function optimize({prices,capacity}, load) {
    let layer = new Map([[0,{cost:0, moves:[]}]]);
    for (const [i,p] of prices.entries()) {
      const next = new Map();
      for (const [q,path] of layer) {
        for (const delta of [-1,0,1]) {
          const dest = q+delta;
          if (dest<0 || dest>capacity || load[i]+delta<0) continue;
          const cost = path.cost + (load[i]+delta)*p;
          if (!next.has(dest) || cost < next.get(dest).cost) {
            next.set(dest,{cost,moves:path.moves.concat(delta)});
          }
        }
      }
      layer = next;
    }
    return layer.get(0);
  }

  // Iris uses no optimizer code. Enumerate all 3^6 action strings, discard
  // infeasible ones, and independently reprice both the optimum and proposal.
  function inspect({prices,capacity}, load, proposal) {
    let best = Infinity, witness, legal = 0;
    const n = prices.length;
    for (let mask=0; mask<3**n; mask++) {
      let code=mask, stored=0, total=0;
      const actions=[];
      for (let t=0;t<n;t++) {
        const a=(code%3)-1;
        code=Math.floor(code/3);
        stored+=a;
        if (stored<0 || stored>capacity || load[t]+a<0) break;
        actions.push(a);
        total+=prices[t]*(load[t]+a);
      }
      if (actions.length===n && stored===0) {
        legal++;
        if (total<best) { best=total; witness=actions; }
      }
    }
    const moves=proposal?.moves;
    let q=0, actual=0, fault="";
    if (!Array.isArray(moves) || moves.length!==n) fault="Missing hourly actions";
    else for (let i=0; i<n; i++) {
      const a=moves[i];
      if (!Number.isInteger(a) || Math.abs(a)>1) {fault="Invalid rate"; break;}
      q+=a;
      if (q<0 || q>capacity || load[i]+a<0) {fault="Infeasible energy balance"; break;}
      actual+=(load[i]+a)*prices[i];
    }
    if (!fault && q!==0) fault="Unreturned energy";
    if (!fault && actual!==proposal.cost) fault="False cost";
    if (!fault && actual!==best) fault="Cheaper schedule exists";
    return {ok:!fault,reason:fault||"Minimum cost confirmed",best,witness,actual,legal,checked:3**n};
  }
  Object.assign(Pact,{sites,history,mission,forecast,bill,optimize,inspect});
})();

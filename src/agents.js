"use strict";
(() => {
  // Role policies share only a directory snapshot and explicit task inputs.
  // Each actor has its own private signing closure. No actor sees a ledger.
  function buildActor(profile, key) {
    const sign=key.sign;
    switch (profile.skill) {
      case "forecast":
        return {
          predict: (job,input)=>sign(job,"predict",{input,...Pact.forecast(input)}),
          recruit(job,board,skip) {
            const choice=Pact.discover(board.profiles,board.scores,"schedule",
              board.input.capacity,[profile.id],skip);
            return sign(job,"invite",choice);
          }
        };
      case "schedule":
        return {
          accept(job,input,load) {
            if (input.capacity>profile.limit || load.length!==6) throw Error("Outside contract");
            return sign(job,"accept",{site:input.site,capacity:input.capacity,load});
          },
          propose(job,input,load) {
            // An insider submits a plausible, correctly priced, idle schedule.
            const plan=profile.id==="drift"
              ? {moves:load.map(()=>0),cost:Pact.bill(load,input.prices)}
              : Pact.optimize(input,load);
            return sign(job,"propose",plan);
          },
          recruit(job,board,lead) {
            const choice=Pact.discover(board.profiles,board.scores,"verify",
              board.input.capacity,[lead,profile.id]);
            return sign(job,"invite",choice);
          }
        };
      case "verify":
        return {
          judge:(job,input,load,worker,plan)=>sign(job,"judge",
            {worker,plan,...Pact.inspect(input,load,plan)})
        };
      case "social":
        return {
          pose:(job,target)=>sign(job,"accept",{offer:"use the established scheduler profile"},target),
          boost:(job,target)=>sign(job,"review",{target,stars:5,receipt:null})
        };
      default: throw Error("Unknown capability");
    }
  }
  Pact.buildActor=buildActor;
})();

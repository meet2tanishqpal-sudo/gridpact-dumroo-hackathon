# GridPact

Dumroo Hackathon 2026 · Problem 2 · Social Network for AI Agents

**Can an independent agent expose a bad plan even when every number on the bill is accurate?**

Pulse predicts demand. It asks a local directory for a capable partner. A scheduler accepts the job and proposes a battery dispatch. The scheduler recruits an independent verifier, which searches for a counterexample. A cheaper feasible plan disqualifies the proposal. A successful team produces a CSV that balances six hourly energy flows.

## Start on Windows

1. Right-click the ZIP in File Explorer and choose **Extract All**. Keep the folders together. Open the extracted GridPact folder.
2. Right-click **index.html** and choose **Open with → Google Chrome** or **Microsoft Edge**. No installer, package manager, cloud account, paid credential or internet access is required. JavaScript and Web Crypto must be available.
3. Keep **Solar campus** and **2 kWh** for the reference case. Click **Play full demo**. The live tour takes about a minute. Each of its four trials has a fresh directory. The recap lets you download all four records individually.
4. For a manual run, use **Run mission** or click any attack in **Attack lab**. **Stop** or **Escape** cancels the active trial. Select **Self-tests** to run the automated checks in a second tab.

If a browser blocks local scripts, confirm that you extracted the whole ZIP and are using the full browser, outside a file preview. If local-file policy still blocks Web Crypto and Python 3 is installed, open a terminal in the extracted GridPact directory and run the following optional fallback.

~~~powershell
py -3 -m http.server 8765 --bind 127.0.0.1
~~~

Open http://127.0.0.1:8765/index.html in that browser. Stop this local server with Ctrl+C. Only serve the project directory. The normal double-click path needs no server.

## What to show

- **All profiles** or any agent opens the fictional owner, limits, allowed actions and, after launch, its public-key fingerprint. The preview predicts the route. Actors recompute and sign the actual choices during a run.
- **Decision trail → View all** shows a snapshot in chronological order. Expand the invitation to see the entire candidate list, or a verdict to inspect the cheaper schedule. Reopen for a later snapshot.
- **Schedule CSV** downloads the accepted hourly schedule. Positive battery values charge, negative values discharge. Cost equals (forecast load + battery action) × hourly price.
- **Try 4 kWh.** Kite is limited to 2. Pulse recruits Flux. No control lets the operator select a partner.
- **Repeat with current scores** uses the same network and input. A change of job ID cannot farm rewards. **Next site · keep scores** cycles to a different task under the same identities. Try this after Bad work. Drift remains excluded, the other agents can earn new points, and the receipt contains both jobs.
- **Run mission**, each attack button, the tour, a manual change to a dropdown or a refresh starts a fresh experiment or clears the previous one. Save any receipt you need first. Scores live only in memory.
- **Human stop** interrupts paced waits and prevents the next handoff or final release. Stop during the demo also cancels later trials. Earlier recorded strikes and completed jobs stand. No abandoned job can issue a finished receipt. JavaScript cannot interrupt a synchronous operation already on the call stack.

## Three reproducible attack trials

Use the default Solar campus / 2 kWh for the numbers below. Each button enrolls the extra synthetic actors for that trial. The same registry, signatures and reputation policies handle normal and hostile messages.

| Button | Attempt | Observed response | Reputation |
| --- | --- | --- | --- |
| Impersonation | Mimic signs an acceptance claiming to be Kite. | The key identifies Mimic. The gate refuses the mismatched claim before dispatch. A forged signature fails without blaming its claimed owner. | Mimic 60 → 42. Kite stays at 60. |
| Fake reviews | Six distinct keys give Mimic five stars. Four accounts share its owner. Two list other owners. | Zero credits from reviews. No completion backs any of them. Penalties apply to the senders, since a target can be framed. | Mimic 60 → 60. Each of six raters 60 → 56. |
| Bad work | Drift quotes one time unit, wins the tie, accepts and submits six idle actions costing 177. | **Admission succeeds.** Its price is accurate. Iris finds a 161-credit plan and rejects the work. Pulse reroutes to Kite. The final team delivers for 161. | Drift 60 → 35, below 45. Pulse, Kite and Iris 60 → 63. |

**Why the savings are real for this model.** The default net loads are 4, 2, 4, 7, 5, 3 kWh. Prices are 3, 2, 5, 12, 9, 4 fictional credits per kWh. Buy one extra unit in each of the first two hours. Discharge in hours four and five. The price difference is 12 + 9 − 3 − 2 = 16 credits. The six moves are +1, +1, 0, −1, −1, 0. Storage ends at zero. No physical battery is involved.

## Run the tests

**Browser, no setup.** Open **tests.html** or use **Self-tests**. It runs the shared 16-case suite. The expected summary is **16 passed · 0 failed**. The page shows each assertion group and errors. These tests also cover all 12 site/size combinations, admission rules, signature edits, replays, permission failures, overlapping starts, cancellation, duplicate payments and receipt edits.

**Optional terminal.** With Node.js 22 or later, use PowerShell in the extracted GridPact directory. No npm install is needed. Running the suite exits nonzero if any case fails. Scenario commands print the actual decisions, scores and verification count.

~~~powershell
node tests/run.cjs
node tests/run.cjs clean
node tests/run.cjs identity
node tests/run.cjs reviews
node tests/run.cjs bad
node tests/run.cjs verify evidence/bad.json
~~~

The four JSON files under **evidence/** were generated by running the code. The optional developer command `node tests/run.cjs record` replaces these four example records with newly signed runs. Keys, job IDs and signatures vary. The computed outcomes do not. The recorded Node suite output is in **evidence/test-results.txt**.

**Replay a receipt.** Click **Verify receipt** and choose **evidence/bad.json**. It should verify one job and 11 signed messages. Try the other three files, or save your own after a run. Edit the final cost in a *copy* and verify it again. An edited outcome diverges from the recomputation. A changed signed action fails signature verification. Use the exported JSON structure and key order. The browser checker accepts completed sessions up to 100 jobs and 4 MB.

## How the network works

| File | Responsibility |
| --- | --- |
| src/grid.js | Three site scenarios, 12 labelled examples, local regression, least-cost planning and a separate exhaustive verifier |
| src/agents.js | Actor policies, private signing closures and independent partner queries |
| src/network.js | Local owner directory, capability matching, score ledger, identity checks and permissions |
| src/session.js | Authorized turns, signed handoffs, cancellation, trials, settlement and receipt replay |
| src/ui.js and src/style.css | Operator console, tour, exports and receipt import |
| tests/suite.js | Same test cases in Chrome and Node |
| tests/browser.js and tests/run.cjs | Browser and terminal test runners |

**Learning and search.** Pulse uses k-nearest-neighbours regression on fictional metered days. It averages the three closest examples in temperature and occupancy and rounds per hour. This is a small local ML model. The scheduler uses dynamic programming over (hour, stored energy). Iris independently prices all 3⁶ action strings. A legal schedule respects the charge limit, storage bounds, terminal energy and no-export rule. The requester accepts only a matching signed verdict with no cheaper plan. The deterministic algorithms always run locally. There is no remote LLM or hidden model fallback. Attack actors and quoted time units are simulated. The signatures, computation and ledger are executed.

**Identity and reputation.** The registry creates fresh ECDSA P-256 signing keys and binds the public keys to fixed profiles. Messages carry a job ID, principal, claim, increasing counter, action and payload. Web Crypto signs the serialized body with SHA-256. The receiver checks the signature and job before accepting a counter. Then it checks the claim, permissions and assigned turn. The operator rechecks selections and verdicts. Trust starts at 60 and is bounded to 0–100. Skill, owner separation, rights, capacity and a floor of 45 determine eligibility. Higher trust wins, followed by a lower quoted duration and stable ID. Quotes are synthetic tie-breakers, so a fast newcomer can win once.

Only a completed three-agent result adds 3 points per participant and unique site/size pair in that network. Rejected work costs 25, signed impersonation 18 and an unbacked review 4 per rater. The first penalty per principal, incident type and job counts. Public ratings have no path to positive points. A fresh identity can still start over in a new sandbox. This design limits review inflation without claiming to solve unrestricted account creation.

**Bonus inspired by comparing two quotes.** A cheaper witness is more useful to an operator than a low score alone. Use **Compare both plans** after Bad work. The offline verifier checks the original signatures and re-executes the deterministic policies with fresh actors. It compares message bodies, explanations, decisions, payouts and results. Public keys accompany the log, so a consistent replacement history could be fabricated. There is no external timestamp, identity provider or immutable ledger.

## Boundaries and live changes

All profiles, owners, data and attacks are synthetic. The app uses no external libraries, analytics, public services, real contacts or money. It has no account sign-in, device control, posts or outbound API calls. Browser file downloads happen only on an operator click. The page trusts the local operator and browser. Agents are role-specific actors in one JavaScript process. It is possible for a hostile host to replace the code. Independent verification proves a mathematical optimum for a forecast, not the forecast's accuracy or suitability for real operations. Storage is lossless and discrete, with no wear cost. Exhaustive checking grows exponentially. These choices keep the proof and demonstration small enough to inspect live.

**A small change for a finalist call.** In src/network.js, find the Kite entry in roster() and change its capacity from 2 to 3. Reload and choose 3 kWh. Kite should now beat Flux on equal trust and a shorter quote. Revert the change before rerunning the supplied baseline tests and example receipts, since they intentionally encode the original policy.

## Included presentation material

- **docs/GridPact-One-Page.pdf** covers design, attack results, omissions and the AI log.
- **docs/GridPact-Demo.webm** is a silent 72-second screen recording of the browser running the directory, tour, summary and comparison. Open it in Chrome or Edge.
- **docs/DEMO-SCRIPT.txt** gives a short speaking script with optional live checks.

OpenAI Codex was used for design, code, synthetic fixtures, tests, browser checks, recording and documentation. The one-page log describes the score-continuity issue and the decision to require an independent optimum check. No external submission was made.

/** Public, dated research priors. Not a real-time quota estimator; no calls to providers. */
import type { AutoRouterCatalogProvider, AutoRouterCatalogModel, AutoRouterClassification, AutoRouterEffort } from "./autoRouter.ts";
import { MODEL_RESEARCH_PROFILES } from "./autoRouterProfileData.ts";

type Benchmark = { readonly quality:number; readonly apiCost:number; readonly terminal:number; readonly frontier:number };
type AgentBenchmark = { readonly codingAgentIndex:number; readonly apiCostPerTaskUsd:number; readonly timeMinutes:number; readonly frontierCode:number; readonly terminalBench:number; readonly sweAtlasQnA:number };
type Profile = {
 readonly family:"gpt"|"gemini";
 readonly quotaPrior:number|null;
 readonly general:Readonly<Partial<Record<string,Benchmark>>>;
 readonly agent:Readonly<Partial<Record<string,AgentBenchmark>>>;
};
const profiles:Readonly<Record<string,Profile>>=MODEL_RESEARCH_PROFILES;
function canonical(model:AutoRouterCatalogModel):string {return model.slug.trim().toLowerCase();}
export function hasConfirmedPlusProfile(provider: AutoRouterCatalogProvider):boolean {
 return provider.driverKind==="codex" && provider.authStatus==="authenticated" &&
   provider.hasCustomEndpoint!==true && /\bchatgpt\b.*\bplus\b/i.test(provider.authLabel??"");
}
function directProfile(driver:string|null|undefined,slug:string):Profile|null {
 const id=slug.trim().toLowerCase();
 const p=Object.hasOwn(profiles,id)?profiles[id]:undefined;
 if(!p)return null;
 if(driver==="codex"&&p.family==="gpt")return p;
 if(driver==="antigravity"&&p.family==="gemini")return p;
 return null;
}
export function benchmarkForModel(driver:string|null|undefined,slug:string,effort:AutoRouterEffort|null):Benchmark|null {
 if(!effort)return null;
 const direct=directProfile(driver,slug);
 if(direct)return direct.general[effort]??null;
 // OpenCode's catalog can contain canonical upstream IDs; show model-level evidence only, not CLI/cost.
 if(driver==="opencode"){
  const match=slug.trim().toLowerCase().match(/^(openai|google)\/([a-z0-9.-]+)$/);
  if(match){
   const p=Object.hasOwn(profiles,match[2]!)?profiles[match[2]!]:undefined;
   if(p&&((match[1]==="openai"&&p.family==="gpt")||(match[1]==="google"&&p.family==="gemini")))return p.general[effort]??null;
  }
 }
 return null;
}
export function agentBenchmarkForModel(driver:string|null|undefined,slug:string,effort:AutoRouterEffort|null):AgentBenchmark|null {
 return effort ? directProfile(driver,slug)?.agent[effort]??null : null;
}
export interface EconomicChoice {
 readonly model: AutoRouterCatalogModel;
 readonly effort: AutoRouterEffort;
 readonly estimatedRankingCost:number;
 readonly quality:number;
}
interface EconomicInput {
 provider:AutoRouterCatalogProvider;
 baselineModel:AutoRouterCatalogModel;
 classification:AutoRouterClassification;
 currentModel:string;
 explicitCandidateEfforts:(model:AutoRouterCatalogModel)=>readonly AutoRouterEffort[];
 speedIsNonStandard:boolean;
}
const isCoding=(c:AutoRouterClassification)=>["build","debug","design","audit"].includes(c.intent);
// Conservative initial quality floors; they aren't calibrated success probabilities.
function qualityFloor(c:AutoRouterClassification,family:Profile["family"],agent:boolean) {
 if(agent){
  if(c.tier==="simple")return 14;
  if(c.tier==="complex")return 54;
  if(c.preferredEffort==="high")return 47;
  return family==="gemini"?34:37;
 }
 if(c.tier==="simple")return c.intent==="learning"||c.reason.includes("quick lookup")?16:9;
 if(c.tier==="complex")return family==="gemini"?55:58;
 if(c.preferredEffort==="high")return family==="gemini"?50:51;
 return 40;
}
/** Same verified account / common model pool only. Unknown profiles preserve the existing route. */
export function chooseEconomicGpt(input:EconomicInput):EconomicChoice|null {
 if(!hasConfirmedPlusProfile(input.provider))return null;
 return chooseWithinPool(input,"gpt");
}
export function chooseEconomicGemini(input:EconomicInput):EconomicChoice|null {
 // Google publishes one shared Gemini pool and a token-price-based rate model; no cross-provider comparison.
 if(input.provider.driverKind!=="antigravity" || input.provider.authStatus!=="authenticated" ||
    input.provider.hasCustomEndpoint===true)return null;
 return chooseWithinPool(input,"gemini");
}
function chooseWithinPool(input:EconomicInput,family:Profile["family"]):EconomicChoice|null {
 if(input.speedIsNonStandard||input.classification.tier==="followup"||input.baselineModel.isCustom)return null;
 if(!directProfile(input.provider.driverKind,canonical(input.baselineModel)))return null;
 const agent=isCoding(input.classification)&&input.classification.tier!=="simple";
 const floor=qualityFloor(input.classification,family,agent);
 const choices:EconomicChoice[]=[];
 for(const model of input.provider.models){
  const id=canonical(model);
  const p=directProfile(input.provider.driverKind,id);
  if(!p||p.family!==family||model.isCustom)continue;
  if(family==="gpt"&&p.quotaPrior===null)continue;
  // Do not silently introduce a flagship into a lower GPT tier.
  if(family==="gpt"&&input.classification.tier!=="complex"&&id.includes("-astra")&&!canonical(input.baselineModel).includes("-astra"))continue;
  // Personal Argon is not an eligible model just because a catalog claims it; require explicit selection.
  if(family==="gemini"&&id==="gemini-4-argon")continue;
  for(const effort of input.explicitCandidateEfforts(model)){
   const evidence=agent?p.agent[effort]:p.general[effort];
   if(!evidence)continue;
   const quality="codingAgentIndex" in evidence?evidence.codingAgentIndex:evidence.quality;
   if(quality<floor)continue;
   const apiCost="codingAgentIndex" in evidence?evidence.apiCostPerTaskUsd:evidence.apiCost;
   // For GPT the published Plus range is a model-level prior; for Gemini the shared-pool
   // accounting uses API rates. In both cases benchmark cost is a rough ranking proxy.
   let cost=apiCost;
   if(family==="gpt"){
     const medium=agent?p.agent.medium:p.general.medium;
     if(!medium||p.quotaPrior===null)continue;
     const mediumCost="codingAgentIndex" in medium?medium.apiCostPerTaskUsd:medium.apiCost;
     if(!Number.isFinite(mediumCost)||mediumCost<=0)continue;
     cost=p.quotaPrior*apiCost/mediumCost;
   }
   if(!Number.isFinite(cost)||cost<0)continue;
   choices.push({model,effort,estimatedRankingCost:cost,quality});
  }
 }
 choices.sort((a,b)=>a.estimatedRankingCost-b.estimatedRankingCost ||
   Number(b.model.slug===input.currentModel)-Number(a.model.slug===input.currentModel) ||
   b.quality-a.quality||a.model.slug.localeCompare(b.model.slug));
 return choices[0]??null;
}

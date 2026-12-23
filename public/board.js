/* Brief board: ported from the Claude artifact.
   Differences from the artifact:
   - Storage: MongoDB through /api/briefs (polled every 5s so the team sees each other's changes).
   - "Only Aditya can set brand cost": an admin PIN (ADMIN_PIN env), checked on the server.
   - Auto-fill from pasted notes: /api/autofill (Claude API, needs ANTHROPIC_API_KEY).
   - Google Sheets log: /api/sheet-log (Apps Script webhook, needs SHEET_WEBHOOK_URL). */
(() => {
const BOARD_URL = location.origin + location.pathname;
const SHEET = "1p2YVslRyQSUvVFV850M-dZYT6Lt164JSuGTEYhtY5yk";
const SHEET_URL = "https://docs.google.com/spreadsheets/d/"+SHEET+"/edit";
const $ = id => document.getElementById(id);
const TYPES=["Awareness","Performance / installs","Product launch","UGC for ads","Always-on","Event / offline"];
const PLATS=["Instagram","YouTube","YouTube Shorts","LinkedIn","X","Moj / ShareChat"];
const TIERS=["Nano (<10K)","Micro (10–100K)","Mid (100–500K)","Macro (500K–1M)","Mega (1M+)"];
const STATUS=[["With team","#ffe98a"],["With Aditya","#ffcf9e"],["Shared with client","#bfe3ee"],["Won","#9fe0b6"],["On hold","#e4d6f5"],["Lost","#d9d9d3"]];
const FLOW=["With team","With Aditya","Shared with client"];
const FLOWTXT={"With team":"Team adds profiles and internal costs","With Aditya":"Aditya adds brand costs","Shared with client":"Shortlist with pricing sent to the client"};
const COLOR=Object.fromEntries(STATUS);
const FIELDS=["brand","campaign","poc","capturedBy","objective","deliverables","niche","count","age","gender","geo","lang","budget","perCreator","listDue","golive","approver","avoid","notes2"];
const REQ=[["brand","Brand"],["campaign","Campaign name"],["poc","POC name"],["objective","Objective"],["platforms","Platforms"],["deliverables","Deliverables"],["niche","Niche"],["count","No. of creators"],["budget","Total budget"],["perCreator","Budget per creator"],["listDue","List due date"],["approver","Final approver"]];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const inr=n=>"₹"+Number(n).toLocaleString("en-IN");
const short=n=>{n=+n;return n>=1e7?"₹"+(n/1e7).toFixed(1).replace(/\.0$/,"")+"Cr":n>=1e5?"₹"+(n/1e5).toFixed(1).replace(/\.0$/,"")+"L":n>=1e3?"₹"+Math.round(n/1e3)+"K":"₹"+n};
const pd=s=>{if(!s)return null;const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const fmtDate=s=>{const d=pd(s);return d?d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):""};
const fmtTs=ms=>new Date(ms).toLocaleDateString("en-IN",{day:"numeric",month:"short"});
const todayStr=()=>{const t=new Date(),p=n=>String(n).padStart(2,"0");return `${t.getFullYear()}-${p(t.getMonth()+1)}-${p(t.getDate())}`};

/* ---------- storage: MongoDB via API, same shape as the artifact's db ---------- */
const PIN_KEY="briefboard.adminPin",EDITOR_KEY="briefboard.editor";
const pinHeader=()=>{const p=localStorage.getItem(PIN_KEY);return p?{"x-admin-pin":p}:{}};
async function api(method,url,body){
  const r=await fetch(url,{method,cache:"no-store",headers:{"Content-Type":"application/json",...pinHeader()},body:body===undefined?undefined:JSON.stringify(body)});
  if(!r.ok){const j=await r.json().catch(()=>({}));throw Object.assign(new Error("HTTP "+r.status),{status:r.status,code:j.error})}
  return r.json();
}
const createDb=()=>{
  const subs=[];let loaded=false,seq=0,applied=0;
  async function refresh(){
    const my=++seq;
    try{
      const {briefs:list}=await api("GET","/api/briefs");
      if(my<applied)return; // a newer response already landed (e.g. right after a save)
      applied=my;loaded=true;
      const snap={docs:(list||[]).map(b=>({id:b.id,data:()=>b}))};
      subs.forEach(([ok])=>ok(snap));
    }catch(e){if(!loaded)subs.forEach(([,err])=>err&&err(e))}
  }
  setInterval(()=>{if(!document.hidden&&subs.length)refresh()},5000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&subs.length)refresh()});
  const url=path=>"/api/briefs/"+encodeURIComponent(path.split("/")[1]);
  return {
    collection:()=>({onSnapshot(ok,err){subs.push([ok,err]);refresh()}}),
    doc:path=>({
      set:async d=>{await api("PUT",url(path),d);await refresh()},
      update:async d=>{await api("PATCH",url(path),d);await refresh()},
      delete:async()=>{await api("DELETE",url(path));await refresh()},
    }),
  };
};

function chips(el,name,list){el.innerHTML=list.map((t,i)=>`<label><input type="checkbox" id="${name}${i}" value="${esc(t)}"><span>${esc(t)}</span></label>`).join("")}
chips($("typeChips"),"ty",TYPES);chips($("platChips"),"pl",PLATS);chips($("tierChips"),"ti",TIERS);
const picked=n=>[...document.querySelectorAll(`#${n} input:checked`)].map(i=>i.value);
const setPicked=(n,v)=>document.querySelectorAll(`#${n} input`).forEach(i=>i.checked=(v||[]).includes(i.value));

/* ---------- summary ---------- */
function summary(d,id,v){
  const L=[`*Campaign brief: ${d.brand||"(brand)"}${d.campaign?" – "+d.campaign:""}*`+(id?` (${id.toUpperCase()}, v${v})`:"")];
  L.push(v>1?"Updated brief. Please confirm or correct:":"Here's what we understood from our conversation. Please confirm or correct:");L.push("");
  const add=(k,x)=>{if(x)L.push(`• ${k}: ${x}`)};
  add("Objective",d.objective);
  add("Campaign",[ (d.types||[]).join(", "), (d.platforms||[]).length?"on "+d.platforms.join(", "):""].filter(Boolean).join(" "));
  add("Deliverables per creator",d.deliverables);
  add("Creators",[d.count?d.count+" creators":"",(d.tiers||[]).join(" / "),d.niche].filter(Boolean).join(", "));
  add("Audience",[d.age,d.gender,d.geo,d.lang].filter(Boolean).join(", "));
  add("Budget",[d.budget?inr(d.budget)+" total":"",d.perCreator?"about "+inr(d.perCreator)+" per creator":""].filter(Boolean).join(", "));
  add("Go-live",fmtDate(d.golive));add("Must avoid",d.avoid);add("Final sign-off",d.approver);
  L.push("");L.push(d.listDue?`We'll share the first creator shortlist by ${fmtDate(d.listDue)}. Any change to the brief after confirmation may move this date.`:"We'll share the first creator shortlist once this is confirmed.");
  return L.join("\n");
}

/* ---------- board ---------- */
let briefs=[], filter="Open", db=null, openId=null;
const OPEN=s=>!["Won","Lost"].includes(s);
$("filters").innerHTML=["Open","All",...STATUS.map(s=>s[0])].map(f=>`<button type="button" data-f="${esc(f)}" aria-pressed="${f==="Open"}">${esc(f)}</button>`).join("");
$("filters").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;filter=b.dataset.f;[...$("filters").children].forEach(x=>x.setAttribute("aria-pressed",x===b));draw()});
$("q").addEventListener("input",draw);
function rot(id){let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))|0;return ((Math.abs(h)%7)-3)*0.8}
function draw(){
  const q=$("q").value.trim().toLowerCase();
  const list=briefs.filter(b=>filter==="All"||(filter==="Open"?OPEN(b.status):b.status===filter))
    .filter(b=>!q||[b.cur.brand,b.cur.campaign,b.cur.niche,b.cur.poc].join(" ").toLowerCase().includes(q))
    .sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  const open=briefs.filter(b=>OPEN(b.status)).length;
  $("boardCount").textContent=briefs.length?`${open} open brief${open===1?"":"s"} · ${briefs.length} pinned in all`:"No briefs pinned yet";
  $("empty").hidden=!!briefs.length;
  const today=todayStr();
  $("notes").innerHTML=list.map(b=>{const d=b.cur;const late=d.listDue&&d.listDue<today&&b.status==="With team";const c=b.cost||{};const mg=(+c.brand>0&&+c.internal>0)?Math.round((c.brand-c.internal)/c.brand*100):null;
    const facts=[d.budget?short(d.budget):"",d.count?d.count+" creators":"",(d.platforms||[]).slice(0,2).join(", "),d.listDue?"List "+fmtDate(d.listDue).replace(/ \d{4}$/,""):"",mg!=null?"Margin "+mg+"%":""].filter(Boolean);
    const lk=allLinks(b);
    return `<article class="note" style="--c:${COLOR[b.status]||"#ffe98a"};--r:${rot(b.id)}deg"><button type="button" class="open" data-id="${esc(b.id)}"><h3>${esc(d.brand||"Untitled")}</h3>${d.campaign?`<div class="camp">${esc(d.campaign)}</div>`:""}<div class="obj">${esc(d.objective||d.niche||"")}</div><div class="facts">${facts.map(f=>`<span>${esc(f)}</span>`).join("")}</div><div class="foot"><span>${esc(b.status)}${b.version>1?" · v"+b.version:""}</span><span class="${late?"late":""}">${late?"List overdue":"Pinned "+esc(fmtTs(b.createdAt))}</span></div></button>${lk.length?`<div class="links">${lk.map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("")}</div>`:""}</article>`}).join("");
  if(!list.length&&briefs.length) $("notes").innerHTML=`<div class="empty" style="grid-column:1/-1"><h2>No match</h2><p>Nothing pinned under this filter.</p></div>`;
  if(openId) fillDetail();
}
$("notes").addEventListener("click",e=>{const n=e.target.closest(".open");if(n)openDetail(n.dataset.id)});
const SHEETS=[["internalSheet","Internal sheet"],["brandSheet","Brand sheet"],["briefDoc","Briefing doc"]];
function costOf(b){const c={...(b.cost||{})};if(!c.internalSheet&&c.shortlist)c.internalSheet=c.shortlist;return c}
function allLinks(b){const c=costOf(b);return SHEETS.filter(([k])=>/^https:\/\//.test(c[k]||"")).map(([k,l])=>({label:l,url:c[k]}))}

/* ---------- detail ---------- */
$("dStatus").innerHTML=STATUS.map(s=>`<option>${esc(s[0])}</option>`).join("");
function openDetail(id){if(openId!==id)costDirty=false;openId=id;if(location.hash!=="#"+id)location.hash=id;fillDetail();$("detail").hidden=false;$("dMsg").textContent="";document.body.style.overflow="hidden";}
function fillDetail(){
  const b=briefs.find(x=>x.id===openId);if(!b){return}
  const d=b.cur;
  $("dTitle").textContent=(d.brand||"Untitled")+(d.campaign?": "+d.campaign:"");
  $("dSub").textContent=`${b.id.toUpperCase()} · v${b.version} · pinned ${new Date(b.createdAt).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}${d.capturedBy?" by "+d.capturedBy:""}`;
  const rows=[["POC",d.poc],["Objective",d.objective],["Campaign type",(d.types||[]).join(", ")],["Platforms",(d.platforms||[]).join(", ")],["Deliverables",d.deliverables],["Niche",d.niche],["Creators",[d.count,(d.tiers||[]).join(" / ")].filter(Boolean).join(" · ")],["Audience",[d.age,d.gender,d.geo,d.lang].filter(Boolean).join(", ")],["Total budget",d.budget?inr(d.budget):""],["Per creator",d.perCreator?inr(d.perCreator):""],["List due",fmtDate(d.listDue)],["Go-live",fmtDate(d.golive)],["Final approver",d.approver],["Must avoid",d.avoid],["Notes",d.notes2]].filter(r=>r[1]);
  const fi=FLOW.indexOf(b.status);
  $("dSteps").innerHTML=FLOW.map((s,i)=>`<li class="${fi>i||!FLOW.includes(b.status)&&b.status==="Won"?"done":fi===i?"cur":""}"><b>${esc(s)}</b>${esc(FLOWTXT[s])}</li>`).join("");
  const nx={"With team":"Send to Aditya for brand costs","With Aditya":"Mark as shared with client"}[b.status];
  $("dNext").hidden=!nx;$("dNext").textContent=(nx&&nextArmed===b.id+FLOW[fi+1])?"Send anyway":(nx||"");
  const c=costOf(b);const ins=["sInt","cInt","sBrand","cBrand","sBrief"].map($);
  if(!costDirty&&!ins.includes(document.activeElement)){$("sInt").value=c.internalSheet||"";$("cInt").value=c.internal||"";$("sBrand").value=c.brandSheet||"";$("cBrand").value=c.brand||"";$("sBrief").value=c.briefDoc||""}
  $("cBrand").disabled=!owner;$("cBrandNote").textContent=owner?"Added by you":"Only Aditya can set this";
  $("unlockBtn").hidden=owner;
  showMargin();
  $("dList").innerHTML=rows.map(r=>`<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join("");
  $("dSum").textContent=summary(d,b.id,b.version);
  if(document.activeElement!==$("dStatus"))$("dStatus").value=b.status;
  $("dHist").innerHTML=[...(b.history||[])].reverse().map(h=>`<li><b>v${esc(h.v)}</b> · ${esc(new Date(h.at).toLocaleDateString("en-IN",{day:"numeric",month:"short"}))}${h.by?" · "+esc(h.by):""}<br>${esc(h.change||"First brief")}</li>`).join("");
}
function closeAll(){$("detail").hidden=true;$("formOv").hidden=true;openId=null;document.body.style.overflow="";if(location.hash)history.replaceState(null,"",location.pathname+location.search)}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeAll));
document.querySelectorAll(".ov").forEach(o=>o.addEventListener("click",e=>{if(e.target===o)closeAll()}));
addEventListener("keydown",e=>{if(e.key==="Escape")closeAll()});
addEventListener("hashchange",()=>{const h=location.hash.slice(1);if(h&&h!==openId&&briefs.some(b=>b.id===h))openDetail(h)});
$("dCopy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("dSum").textContent);$("dMsg").textContent="Copied. Paste it into WhatsApp or email."}catch(e){$("dMsg").textContent="Copy was blocked. Select the text and copy it by hand."}});
let costDirty=false,owner=false;

/* ---------- admin (Aditya) unlock: replaces the artifact's owner check ---------- */
async function checkAdmin(){
  if(!localStorage.getItem(PIN_KEY)){owner=false;return false}
  try{const r=await api("POST","/api/auth");owner=!!r.admin}catch(_){owner=false}
  if(!owner)localStorage.removeItem(PIN_KEY);
  return owner;
}
checkAdmin().then(()=>{if(openId)fillDetail()});
$("unlockBtn").addEventListener("click",async()=>{
  const pin=prompt("Admin PIN (Aditya only)");if(!pin)return;
  localStorage.setItem(PIN_KEY,pin.trim());
  $("dMsg").textContent=(await checkAdmin())?"Unlocked. You can set the brand cost on this device.":"That PIN didn't match.";
  fillDetail();
});

function showMargin(){const i=+$("cInt").value,br=+$("cBrand").value;
  $("cMargin").textContent=(i>0&&br>0)?`Margin ${inr(br-i)} (${Math.round((br-i)/br*100)}%)`:(i>0?"Internal cost "+inr(i)+". Brand cost not added yet.":"")}
["sInt","cInt","sBrand","cBrand","sBrief"].forEach(k=>$(k).addEventListener("input",()=>{costDirty=true;showMargin()}));
async function saveCost(){
  const b=briefs.find(x=>x.id===openId);if(!b||!db)return false;
  const v={internalSheet:$("sInt").value.trim(),brandSheet:$("sBrand").value.trim(),briefDoc:$("sBrief").value.trim()};
  for(const [k,l] of SHEETS){if(v[k]&&!/^https:\/\//.test(v[k])){$("dMsg").textContent=l+" link should start with https://";return false}}
  const prev=costOf(b);
  const cost={...v,internal:$("cInt").value.trim(),brand:owner?$("cBrand").value.trim():(prev.brand||"")};
  try{await db.doc("briefs/"+b.id).update({cost,updatedAt:Date.now()});costDirty=false;return true}
  catch(e){$("dMsg").textContent="Couldn't save. Check your connection and try again.";return false}
}
$("cSave").addEventListener("click",async()=>{if(await saveCost())$("dMsg").textContent="Saved."});
let nextArmed="",nextT=0;
$("dNext").addEventListener("click",async()=>{
  const b=briefs.find(x=>x.id===openId);if(!b||!db)return;
  if(costDirty&&!(await saveCost()))return;
  const c=costOf(briefs.find(x=>x.id===openId)||b);
  const isheet=$("sInt").value.trim()||c.internalSheet,internal=$("cInt").value.trim()||c.internal,bsheet=$("sBrand").value.trim()||c.brandSheet,brand=$("cBrand").value.trim()||c.brand;
  let next,miss=[];
  if(b.status==="With team"){if(!isheet)miss.push("internal sheet");if(!internal)miss.push("internal cost");next="With Aditya"}
  else if(b.status==="With Aditya"){if(!bsheet)miss.push("brand sheet");if(!brand)miss.push("brand cost");next="Shared with client"}
  else return;
  if(miss.length&&nextArmed!==b.id+next){
    nextArmed=b.id+next;clearTimeout(nextT);nextT=setTimeout(()=>{nextArmed="";fillDetail()},6000);
    const m=miss.join(" and ");$("dMsg").textContent=m[0].toUpperCase()+m.slice(1)+" not added yet. Tap again to send anyway.";
    $("dNext").textContent="Send anyway";return}
  nextArmed="";clearTimeout(nextT);
  try{await db.doc("briefs/"+b.id).update({status:next,updatedAt:Date.now()});$("dMsg").textContent="Moved to "+next+"."}
  catch(e){$("dMsg").textContent="Couldn't move it. Check your connection and try again."}
});
$("dStatus").addEventListener("change",async()=>{
  const b=briefs.find(x=>x.id===openId);if(!b||!db)return;const s=$("dStatus").value;
  try{await db.doc("briefs/"+b.id).update({status:s,updatedAt:Date.now()});$("dMsg").textContent="Status set to "+s+"."}catch(e){$("dMsg").textContent="Couldn't change the status. Check your connection and try again.";$("dStatus").value=b.status}
});
let delArmed=false;
$("dDel").addEventListener("click",async()=>{
  if(!delArmed){delArmed=true;$("dDel").textContent="Tap again to remove for everyone";setTimeout(()=>{delArmed=false;$("dDel").textContent="Take off the board"},4000);return}
  const b=briefs.find(x=>x.id===openId);if(!b||!db)return;
  try{await db.doc("briefs/"+b.id).delete();closeAll()}catch(e){$("dMsg").textContent="Couldn't remove it. Check your connection and try again."}
});
$("dRebrief").addEventListener("click",()=>{const b=briefs.find(x=>x.id===openId);if(b)openForm(b)});

/* ---------- form ---------- */
let editing=null;
function formData(){const d={};FIELDS.forEach(k=>d[k]=$(k).value.trim());d.types=picked("typeChips");d.platforms=picked("platChips");d.tiers=picked("tierChips");
  if(!d.perCreator&&+d.budget>0&&+d.count>0){d.perAuto=String(Math.round(+d.budget/+d.count))}return d}
function checkForm(){
  const d=formData();
  const miss=REQ.filter(([k])=>k==="platforms"?!d.platforms.length:k==="perCreator"?!(d.perCreator||d.perAuto):!d[k]).map(r=>r[1]);
  const m=$("miss");
  if(miss.length){m.className="miss";m.textContent="";const b=document.createElement("b");b.textContent="Ask before you hang up: ";m.append(b,miss.join(", "))}
  else{m.className="miss done";m.textContent="Brief is complete."}
  $("perHint").textContent=d.perAuto?"Works out to "+inr(d.perAuto)+" each. Confirm with the client.":"";
}
$("f").addEventListener("input",checkForm);$("f").addEventListener("change",checkForm);
function openForm(b){
  editing=b||null;$("f").reset();$("raw").value="";$("fMsg").textContent="";$("fillMsg").textContent="";
  if(b){const d=b.cur;FIELDS.forEach(k=>$(k).value=d[k]??"");$("briefDoc").value=costOf(b).briefDoc||"";setPicked("typeChips",d.types);setPicked("platChips",d.platforms);setPicked("tierChips",d.tiers);
    $("fTitle").textContent="Edit: "+(d.brand||"");$("fSub").textContent=`Anyone on the team can edit this brief. It saves as v${b.version+1} on the same note, with your name in the history.`;$("saveBtn").textContent="Save changes";$("changeWrap").hidden=false;$("change").value="";$("rebrief").checked=false;$("editedBy").value=localStorage.getItem(EDITOR_KEY)||""}
  else{$("fTitle").textContent="Pin a new brief";$("fSub").textContent="Fill this during or right after the client call.";$("saveBtn").textContent="Pin to board";$("changeWrap").hidden=true}
  $("detail").hidden=true;$("formOv").hidden=false;document.body.style.overflow="hidden";checkForm();
}
$("pinBtn").addEventListener("click",()=>openForm(null));
function newId(){const t=new Date(),p=n=>String(n).padStart(2,"0");return "br-"+String(t.getFullYear()).slice(2)+p(t.getMonth()+1)+p(t.getDate())+"-"+Math.random().toString(36).slice(2,5)}
function sheetMsg(code){switch(code){
  case "not_configured":return "Sheet logging isn't set up yet (SHEET_WEBHOOK_URL), so it wasn't logged.";
  case "upstream_error":return "The Sheet may or may not have logged it. Check before adding it by hand.";
  default:return "Couldn't log it to the Sheet ("+(code||"error")+").";}}
$("f").addEventListener("submit",async e=>{
  e.preventDefault();const msg=$("fMsg");
  if(!db){msg.textContent="The board's storage isn't available. Reload the page and try again.";return}
  const d=formData();if(!d.brand){msg.textContent="Add the brand first.";$("brand").focus();return}
  if(editing&&!$("editedBy").value){msg.textContent="Choose your name, so the team knows who edited it.";$("editedBy").focus();return}
  if(editing&&!$("change").value.trim()){msg.textContent="Say what changed, so the team can see it in the history.";$("change").focus();return}
  if(!d.perCreator&&d.perAuto)d.perCreator=d.perAuto;delete d.perAuto;
  const now=Date.now(),by=editing?$("editedBy").value:(d.capturedBy||"");const bd=$("briefDoc").value.trim();if(bd&&!/^https:\/\//.test(bd)){msg.textContent="The briefing document link should start with https://";return}
  $("saveBtn").disabled=true;msg.textContent="Saving…";
  try{
    if(editing){
      const v=editing.version+1;
      const rb=$("rebrief").checked;localStorage.setItem(EDITOR_KEY,by);
      const hist=[...(editing.history||[]),{v,at:now,by,change:(rb?"Re-brief: ":"")+$("change").value.trim()}];
      await db.doc("briefs/"+editing.id).set({id:editing.id,createdAt:editing.createdAt,updatedAt:now,status:rb?"With team":editing.status,version:v,cur:d,cost:{...costOf(editing),briefDoc:bd||costOf(editing).briefDoc||""},history:hist});
      const id=editing.id;editing=null;$("f").reset();$("formOv").hidden=true;openDetail(id);$("dMsg").textContent=`Saved as v${v}. Copy the new summary and send it for confirmation.`;
    }else{
      const id=newId();
      await db.doc("briefs/"+id).set({id,createdAt:now,updatedAt:now,status:"With team",version:1,cur:d,cost:{briefDoc:bd},history:[{v:1,at:now,by,change:"First brief"}]});
      $("f").reset();$("formOv").hidden=true;openDetail(id);$("dMsg").textContent="Pinned. ";
      const link=BOARD_URL+"#"+id;
      try{
        const r=await api("POST","/api/sheet-log",{date:new Date(now).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}),brand:d.brand,link});
        if(r.logged){$("dMsg").append("Logged in the ");const a=document.createElement("a");a.href=SHEET_URL;a.target="_blank";a.rel="noopener";a.textContent="brief log";$("dMsg").append(a,".")}
        else $("dMsg").append(sheetMsg(r.code));
      }catch(err){$("dMsg").append(sheetMsg("error"))}
    }
  }catch(err){msg.textContent=err&&err.code==="conflict"?"Someone else edited this brief while you had it open. Close this form, reopen the brief to see their changes, then make your edit again.":"Couldn't save. Check your connection and try again."}
  finally{$("saveBtn").disabled=false}
});

/* ---------- auto-fill (Claude API via /api/autofill) ---------- */
(async()=>{
  try{const r=await api("GET","/api/autofill");if(!r.enabled)return}catch(_){return}
  $("pasteBox").hidden=false;
  $("fillBtn").addEventListener("click",async()=>{
    const raw=$("raw").value.trim(),msg=$("fillMsg");if(!raw){msg.textContent="Paste the brief first.";return}
    $("fillBtn").disabled=true;msg.textContent="Reading the brief…";
    try{
      const r=await fetch("/api/autofill",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({raw,today:new Date().toDateString()})});
      const res=await r.json().catch(()=>({}));
      if(!r.ok)throw {code:res.code};
      const j=res.fields;let n=0;
      FIELDS.forEach(k=>{if(j&&j[k]!=null&&j[k]!==""&&!$(k).value){const el=$(k);el.value=String(j[k]);if(el.tagName==="SELECT"&&el.value!==String(j[k]))el.value=el.options[0].value;else n++}});
      [["types","typeChips"],["platforms","platChips"],["tiers","tierChips"]].forEach(([k,c])=>{if(Array.isArray(j&&j[k]))document.querySelectorAll(`#${c} input`).forEach(i=>{if(j[k].includes(i.value)&&!i.checked){i.checked=true;n++}})});
      msg.textContent=n?`Filled ${n} fields. Check them, then fill the gaps.`:"Didn't find anything new to fill.";checkForm();
    }catch(e){msg.textContent=e&&e.code==="rate_limited"?"Too many requests. Try again in a minute.":"Couldn't read that. Fill the form by hand."}
    finally{$("fillBtn").disabled=false}
  });
})();

/* ---------- data ---------- */
draw();
(()=>{
  const timer=setTimeout(()=>{if(!briefs.length){$("boardCount").textContent="Still loading. Check your connection."}},10000);
  db=createDb();
  db.collection("briefs").onSnapshot(snap=>{
    clearTimeout(timer);
    briefs=snap.docs.map(x=>{const v=x.data()||{};return {...v,id:v.id||x.id,cur:v.cur||{},version:v.version||1}});
    draw();
    const h=location.hash.slice(1);if(h&&!openId&&briefs.some(b=>b.id===h))openDetail(h);
  },err=>{clearTimeout(timer);$("boardCount").textContent=({
    missing_uri:"Couldn't load the board: MONGODB_URI isn't set on the server. Add it in Vercel → Settings → Environment Variables, then redeploy.",
    auth_failed:"Couldn't load the board: MongoDB rejected the username or password in MONGODB_URI.",
    cannot_connect:"Couldn't load the board: the server can't reach MongoDB. In Atlas → Network Access, allow 0.0.0.0/0.",
  })[err&&err.code]||"Couldn't load the board. Reload the page to try again."});
})();
})();

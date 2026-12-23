export const MARKUP = `
<header>
  <div class="wrap">
    <div class="top">
      <div><h1>Brief board</h1><p id="boardCount">Loading briefs…</p><p style="margin:2px 0 0;font-size:14px">Brief → team adds profiles and internal costs → Aditya adds brand costs → shared with client</p></div>
      <button type="button" id="pinBtn">+ Pin a new brief</button>
    </div>
    <div class="tools">
      <input id="q" type="search" placeholder="Search brand, campaign, niche, POC" aria-label="Search briefs">
    </div>
    <div class="filters" id="filters" style="margin-top:10px"></div>
  </div>
</header>

<section class="board" aria-label="Pinned briefs">
  <div class="notes" id="notes"></div>
  <div class="empty" id="empty" hidden><h2>Nothing pinned yet</h2><p>Tap "Pin a new brief" after your next client call. Every brief you save hangs here for the whole team and moves from the team, to Aditya, to the client.</p></div>
  <p class="sample" id="offline" hidden></p>
</section>

<div class="ov" id="detail" hidden role="dialog" aria-modal="true" aria-labelledby="dTitle">
  <div class="sheet">
    <div class="shead"><div><h2 id="dTitle"></h2><div class="sub" id="dSub"></div></div><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <h3 class="sec">Stage</h3>
    <ol class="steps" id="dSteps"></ol>
    <div class="acts"><button type="button" class="pri" id="dNext"></button></div>
    <h3 class="sec">Sheets and costing</h3>
    <div class="grid">
      <label class="f">Internal sheet <small>Profiles and internal costs, by the team</small><input id="sInt" type="url" inputmode="url" placeholder="https://docs.google.com/..."></label>
      <label class="f">Internal cost (₹)<input id="cInt" type="number" inputmode="numeric" min="0"></label>
      <label class="f">Brand sheet <small>With brand costs, shared with the client</small><input id="sBrand" type="url" inputmode="url" placeholder="https://docs.google.com/..."></label>
      <label class="f">Brand cost (₹) <small id="cBrandNote">Added by Aditya</small><input id="cBrand" type="number" inputmode="numeric" min="0"></label>
      <label class="f full">Briefing document<input id="sBrief" type="url" inputmode="url" placeholder="https://docs.google.com/..."></label>
    </div>
    <p class="margin" id="cMargin"></p>
    <div class="acts"><button type="button" id="cSave">Save</button><button type="button" id="unlockBtn">I'm Aditya: unlock brand cost</button></div>
    <h3 class="sec">Brief</h3>
    <dl id="dList"></dl>
    <h3 class="sec">Client confirmation</h3>
    <pre class="sum" id="dSum"></pre>
    <div class="acts">
      <button type="button" id="dCopy">Copy for WhatsApp</button>
      <label>Status <select id="dStatus"></select></label>
      <button type="button" id="dRebrief">Edit brief</button>
    </div>
    <p class="msg" id="dMsg"></p>
    <p class="sub">Anyone on the team can edit this brief. Each edit is saved as a new version with the editor's name.</p>
    <h3 class="sec">Version history</h3>
    <ul class="hist" id="dHist"></ul>
    <div class="acts"><button type="button" class="danger" id="dDel">Take off the board</button></div>
  </div>
</div>

<div class="ov" id="formOv" hidden role="dialog" aria-modal="true" aria-labelledby="fTitle">
  <div class="sheet">
    <div class="shead"><div><h2 id="fTitle">Pin a new brief</h2><div class="sub" id="fSub">Fill this during or right after the client call.</div></div><button type="button" class="x" data-close aria-label="Close">✕</button></div>
    <form id="f" autocomplete="off">
      <section class="paste" id="pasteBox" hidden>
        <p><b>Paste what the client sent.</b> WhatsApp, email or call notes. Claude fills the form and you check it.</p>
        <textarea id="raw" placeholder="Hi team, we want 25 finance creators for a credit card launch, reels + stories, ₹8L total, live by 10 Jan..."></textarea>
        <div class="acts" style="margin-top:8px"><button type="button" id="fillBtn">Fill the form from this</button><span class="sub" id="fillMsg"></span></div>
      </section>
      <fieldset><legend>Client</legend><div class="grid">
        <label class="f"><span class="req">Brand</span><input id="brand"></label>
        <label class="f"><span class="req">Campaign name</span><input id="campaign" placeholder="Credit card launch, Jan 2027"></label>
        <label class="f"><span class="req">POC name</span><input id="poc"></label>
        <label class="f">Captured by<select id="capturedBy"><option value="">Choose</option><option>Aditya</option><option>Shivanjali</option><option>Mahak</option><option>Neharika</option><option>Khushi</option><option>Nishtha</option></select></label>
      </div></fieldset>
      <fieldset><legend>Campaign</legend><div class="grid">
        <label class="f full"><span class="req">Objective</span><textarea id="objective" placeholder="What does success look like for them?"></textarea></label>
        <div class="f full"><b style="font-size:14px">Campaign type</b><div class="chips" id="typeChips"></div></div>
        <div class="f full"><b class="req" style="font-size:14px">Platforms</b><div class="chips" id="platChips"></div></div>
        <label class="f full"><span class="req">Deliverables per creator</span><input id="deliverables" placeholder="1 reel + 2 stories, 30-day usage rights"></label>
      </div></fieldset>
      <fieldset><legend>Creators and audience</legend><div class="grid">
        <label class="f"><span class="req">Niche or category</span><input id="niche"></label>
        <label class="f"><span class="req">No. of creators</span><input id="count" type="number" inputmode="numeric" min="0"></label>
        <div class="f full"><b style="font-size:14px">Creator tier</b><div class="chips" id="tierChips"></div></div>
        <label class="f">Audience age<input id="age" placeholder="22–35"></label>
        <label class="f">Audience gender<select id="gender"><option value="">Any</option><option>Mostly male</option><option>Mostly female</option><option>Balanced</option></select></label>
        <label class="f">Geography<input id="geo"></label>
        <label class="f">Languages<input id="lang"></label>
      </div></fieldset>
      <fieldset><legend>Budget and timing</legend><div class="grid">
        <label class="f"><span class="req">Total budget (₹)</span><input id="budget" type="number" inputmode="numeric" min="0"></label>
        <label class="f"><span class="req">Budget per creator (₹)</span><input id="perCreator" type="number" inputmode="numeric" min="0"><span class="hint" id="perHint"></span></label>
        <label class="f"><span class="req">First list due by</span><input id="listDue" type="date"></label>
        <label class="f">Go-live date<input id="golive" type="date"></label>
      </div></fieldset>
      <fieldset><legend>Guardrails</legend><div class="grid">
        <label class="f"><span class="req">Final approver</span><input id="approver" placeholder="Name, role"></label>
        <label class="f">Briefing document <small>Optional link</small><input id="briefDoc" type="url" inputmode="url" placeholder="https://docs.google.com/..."></label>
        <label class="f full">Must avoid<input id="avoid"></label>
        <label class="f full">Notes<textarea id="notes2"></textarea></label>
        <div class="f full" id="changeWrap" hidden><div class="grid">
          <label class="f"><span class="req">Edited by</span><select id="editedBy"><option value="">Choose</option><option>Aditya</option><option>Shivanjali</option><option>Mahak</option><option>Neharika</option><option>Khushi</option><option>Nishtha</option></select></label>
          <label class="f"><span class="req">What changed?</span><input id="change" placeholder="Budget cut to ₹6L, added YouTube Shorts"></label>
          <label class="f full"><span><input type="checkbox" id="rebrief"> Client re-briefed: send it back to the team for new costs</span></label>
        </div></div>
      </div></fieldset>
      <div class="miss" id="miss"></div>
      <div class="acts"><button type="submit" class="pri" id="saveBtn">Pin to board</button><button type="button" data-close>Cancel</button></div>
      <p class="msg" id="fMsg"></p>
    </form>
  </div>
</div>
`;

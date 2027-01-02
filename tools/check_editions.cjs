// Run from any directory with node tools/check_editions.cjs. No network calls.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const assert = require("node:assert/strict");
const read = file => readFileSync(join(__dirname, "..", file), "utf8");
const buy = read("buy.html");
const claimUrl = "https://support.audiocitra.com/claim/tula";
const ref = "1a".repeat(16);
assert(buy.includes('id="claim" href="' + claimUrl + '"'));
assert(buy.includes("$10 USD once") && buy.includes("Coming soon"));
assert(!buy.includes("Paddle.Checkout"));
for (const [search, linked] of [
  ["", false], ["?ref=" + ref, true], ["?product=tula&ref=" + ref, true],
  ["?product=tula&product=agni&ref=" + ref, false],
  ["?product=bundle&ref=" + ref, false], ["?ref=bad", false]
]) {
  const claim = { href: claimUrl };
  runInNewContext(buy.split("<script>").find(script => script.includes("new URLSearchParams")).split("</script>")[0], {
    location:{ search }, URLSearchParams,
    document:{ getElementById:id => id === "claim" ? claim : {} }
  });
  assert.equal(claim.href, claimUrl + (linked ? "?ref=" + ref : ""));
}

async function beta(id, name) {
  const events = {}, fields = {email:"test@example.com",daw:"Test DAW",notes:"Hello",website:""};
  const submit = {}, status = {}, fallback = {};
  let sent, reset = false, ok = false;
  const form = {
    elements:{email:{focus(){}}}, scrollIntoView(){}, reset(){reset=true;},
    addEventListener:(k,fn) => events[k]=fn,
    querySelector:s => ({"[type=submit]":submit,"[role=status]":status,".email":fallback})[s] || {addEventListener(){}}
  };
  const link = {
    dataset:{name, beta:name}, href:"mailto:support@audiocitra.com?subject="+name,
    closest:() => ({id,append(){}}), setAttribute(){}, addEventListener(){}
  };
  runInNewContext(read("beta.js"), {
    document:{querySelectorAll:()=>[link],getElementById:()=>({content:{firstElementChild:{cloneNode:()=>form}}})},
    location:{hash:"#beta-"+id,hostname:"audiocitra.com"}, addEventListener(){},
    FormData:class {get(k){return fields[k]}}, AbortSignal:{timeout(){}},
    fetch:async (url,options) => {
      assert.equal(url,"https://support.audiocitra.com/v1/contact");
      sent=JSON.parse(options.body);
      return {ok,status:ok ? 200 : 429};
    }
  });
  assert.equal(form.hidden,false);
  assert(fallback.href.startsWith("mailto:"));
  await events.submit({preventDefault(){}});
  assert.equal(submit.disabled,false);
  assert(!reset && status.textContent.includes("hour"));
  ok=true;
  await events.submit({preventDefault(){}});
  assert(sent.message.includes(name) && sent.message.includes(fields.daw));
  assert.equal(sent.email,fields.email);
  assert(reset && submit.disabled);
}
const entries=[...read("workshop.html").matchAll(/<article id="([^"]+)"[^\n]*?data-beta="([^"]+)"/g)];
assert.equal(entries.length,8);
Promise.all(entries.map(([,id,name])=>beta(id,name))).then(()=>console.log("Licence routing and eight beta forms passed"));

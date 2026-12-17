const catalog=[
{type:'Control rationale',title:'NIST SP 800-41 Rev. 1',loc:'Guidelines on Firewalls and Firewall Policy · Abstract',note:'Firewalls control traffic between hosts or networks with different security needs. Use this guidance to explain purpose. Confirm the requirement in your own policy.',url:'https://csrc.nist.gov/pubs/sp/800/41/r1/final'},
{type:'Setting requirement',title:'Windows 11 STIG V2R11',loc:'WN11-00-000140 · V-253282',note:'On Windows 11 domain workstations, restrict inbound firewall exceptions to authorized remote management hosts. Verify this public mirror against the adopted DISA baseline.',url:'https://stigaview.com/products/win11/v2r11/WN11-00-000140/'},
{type:'Vendor guidance',title:'Microsoft Learn · Windows Firewall',loc:'Firewall rules · Applications rules',note:'Describes Windows inbound blocking and application exceptions. A product default alone does not establish a local mandate.',url:'https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/rules#applications-rules'}]
function refCard(r,n,action=''){
return '<div class=ref><span class=pill>'+esc(r.type)+'</span><strong>'+(n?'['+n+'] ':'')+esc(r.title)+'</strong><small>'+esc(r.loc)+'</small><p>'+esc(r.note)+'</p><div class="row space">'+link(r.url,'Open source')+action+'</div></div>'}
function revisionTools(d,v){
if(v.access==='Restricted')return ''
let final=v.status==='Approved'
return (v.refs?.length?'<h3>References</h3>'+v.refs.map((r,i)=>refCard(r,i+1)).join(''):'')+
`<div class=box><h3>PDF publication</h3><p class=muted>${final?'Use your approved signing application to sign the leadership field. Retain the signed file in the official repository. This export is unsigned.':'Only an approved revision can be exported for signature.'}</p><button class=primary onclick="downloadPDF(by('${d.id}'),by('${d.id}').versions.find(x=>x.n===${v.n}))">${final?'Download PDF for signature':'Download review PDF'}</button></div>`}
function setupEditor(f,v,d){
let refs=[...(v.refs||[])],list=[...catalog,...(data.custom||[]),...data.docs.filter(x=>x!==d&&approved(x)?.access==='Pilot').map(x=>{let a=approved(x);return {type:'Pilot procedure',title:a.title,loc:x.id+' · Rev '+a.n+' · '+a.section,note:a.body.slice(0,200),url:a.url||''}})]
$('aside').innerHTML='<h3>Reference finder</h3><p class=muted>Place the cursor after a claim, then choose Cite. Check the scope and version before relying on a requirement.</p><input id=find type=search aria-label="Search references" placeholder="Search references or rule IDs"><select id=kind aria-label="Reference type"><option value="">All reference types</option>'+[...new Set(list.map(r=>r.type))].map(x=>'<option>'+esc(x)+'</option>').join('')+'</select><details><summary>Add a source manually</summary><form id=manual>'+field('title','Publication or policy',null,'required')+field('loc','Version and paragraph',null,'required')+field('note','What this supports',null,'required')+field('url','Source URL',null,urlOpt)+'<button>Add to library</button></form></details><small>Public examples and local pilot records</small><div id=results></div>'
let body=f.elements.body,search=$('#find'),kind=$('#kind'),text=f.elements.title,notice=$('#notice')
body.setSelectionRange(body.value.length,body.value.length)
function results(){
let tokens=s=>s.toLowerCase().match(/[a-z0-9-]+/g)||[],terms=tokens(search.value),context=tokens(text.value+' '+body.value).filter(t=>t.length>4)
let hits=list.map((r,i)=>{let full=Object.values(r).join(' ').toLowerCase();return {r,i,score:new Set(context.filter(t=>full.includes(t))).size,ok:(!kind.value||kind.value===r.type)&&terms.every(t=>full.includes(t))}}).filter(x=>x.ok).sort((a,b)=>b.score-a.score)
$('#results').innerHTML=hits.map(({r,i})=>refCard(r,0,'<button class=primary data-cite="'+i+'">Cite</button>')).join('')||'<p>No matches. Try a rule ID or add the source manually.</p>'
}
function attached(){
$('#attached').innerHTML=refs.length?'<b>References ('+refs.length+')</b>'+refs.map((r,i)=>'<div class="row space ref"><span>['+(i+1)+'] '+esc(r.title)+'</span><button type=button data-remove="'+i+'">Remove</button></div>').join(''):''
}
$('#manual').onsubmit=e=>{e.preventDefault();let r={...Object.fromEntries(new FormData(e.target)),type:'Local reference'};(data.custom??=[]).unshift(r);save();list.unshift(r);kind.value='';search.value=r.title;e.target.reset();$('aside details').open=false;results()}
$('#results').onclick=e=>{let i=e.target.dataset.cite;if(i===undefined)return
let r=list[i],k=refs.findIndex(x=>x.title===r.title&&x.loc===r.loc&&x.url===r.url)
if(k<0){refs.push(r);k=refs.length-1}
let pos=body.selectionEnd;body.setRangeText((pos&&!/\s/.test(body.value[pos-1])?' ':'')+'['+(k+1)+']',pos,pos,'end');attached();notice.textContent='';body.focus()}
$('#attached').onclick=e=>{let i=e.target.dataset.remove;if(i===undefined)return;refs.splice(+i,1);body.value=body.value.replace(/\[(\d+)\]/g,(s,n)=>+n===+i+1?'':+n>+i+1?'['+(n-1)+']':s);attached()}
search.oninput=kind.onchange=text.oninput=body.oninput=results
results();attached()
function collect(fields){
if(fields.access==='Restricted')return true
let nums=[...fields.body.matchAll(/\[(\d+)\]/g)].map(x=>Number(x[1]))
if(nums.some(n=>n<1||n>refs.length)||refs.some((_,i)=>!nums.includes(i+1))){notice.textContent='Check citation numbers. Remove unused references or cite them again.';notice.scrollIntoView({block:'nearest'});return false}
fields.refs=refs;return true}
$('#preview').onclick=()=>{if(!f.reportValidity())return;let fields=Object.fromEntries(new FormData(f));if(collect(fields))downloadPDF(d||{id:'NEW'},{...fields,status:'Draft',date:today(),n:(v.n||0)+1})}
return collect
}

(() => {
 const $=s=>document.querySelector(s);
 let csrfToken="",currentAdmin=null,items=[];
 const typeNames={page:"Page",product:"Product",event:"Event",course:"Course",project:"Project",insight:"Insight"};
 async function request(url,options,retried){
  options=options||{};
  const isLogin=url==="/api/admin/login";
  if(options.method&&options.method!=="GET"&&!isLogin&&!csrfToken)await getCsrf();
  const headers=Object.assign({"Content-Type":"application/json"},options.headers||{});
  if(options.method&&options.method!=="GET"&&!isLogin&&csrfToken)headers["X-CSRF-Token"]=csrfToken;
  const response=await fetch(url,Object.assign({credentials:"same-origin"},options,{headers}));
  const data=await response.json().catch(()=>({}));
  if(response.status===403&&!retried&&String(data.error||"").toLowerCase().includes("security token")){
   await getCsrf();return request(url,options,true);
  }
  if(!response.ok)throw new Error(data.error||"Something went wrong.");return data;
 }
 function safe(v){return String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 function renderMarkdown(source){
  const escaped=safe(source||"");
  return escaped.split(/\n{2,}/).map(block=>{
   const lines=block.split("\n");
   if(lines.every(line=>/^\s*[-*]\s+/.test(line)))return "<ul>"+lines.map(line=>"<li>"+inlineMarkdown(line.replace(/^\s*[-*]\s+/,""))+"</li>").join("")+"</ul>";
   if(lines.every(line=>/^\s*\d+\.\s+/.test(line)))return "<ol>"+lines.map(line=>"<li>"+inlineMarkdown(line.replace(/^\s*\d+\.\s+/,""))+"</li>").join("")+"</ol>";
   if(lines.every(line=>/^\s*>/.test(line)))return "<blockquote>"+lines.map(line=>inlineMarkdown(line.replace(/^\s*>\s?/,""))).join("<br>")+"</blockquote>";
   return lines.map((line,index)=>{const heading=line.match(/^(#{1,3})\s+(.+)$/);return heading?"<h"+heading[1].length+">"+inlineMarkdown(heading[2])+"</h"+heading[1].length+">":inlineMarkdown(line)+(index<lines.length-1?"<br>":"");}).join("");
  }).join("");
 }
 function inlineMarkdown(value){return value.replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(.+?)\*/g,"<em>$1</em>");}
 function updateEditorPreview(){
  const body=$("#bodyEditor"),preview=$("#bodyPreview"),count=$("#bodyCount");if(!body||!preview)return;
  const value=body.value;count.textContent=value.length.toLocaleString()+" characters";
  preview.innerHTML=value.trim()?renderMarkdown(value):"<p>Your content preview will appear here as you write.</p>";
 }
 function insertFormatting(kind){
  const field=$("#bodyEditor");if(!field)return;
  const start=field.selectionStart,end=field.selectionEnd,selected=field.value.slice(start,end),wrappers={bold:["**","**"],italic:["*","*"],heading:["## ",""],link:["[","](https://example.com)"],list:["- ",""],quote:["> ",""]};
  const pair=wrappers[kind];if(!pair)return;
  field.setRangeText(pair[0]+(selected||"text")+pair[1],start,end,"select");field.focus();updateEditorPreview();
 }
 function notice(message){const el=$("#notice");el.textContent=message;el.classList.add("show");window.setTimeout(()=>el.classList.remove("show"),4500);}
 function showView(name){
  document.querySelectorAll(".view").forEach(el=>el.hidden=true);const target=$("#"+name+"View");if(target)target.hidden=false;
  document.querySelectorAll(".side-link[data-view]").forEach(el=>el.classList.toggle("active",el.dataset.view===name));
  $("#pageTitle").textContent=name==="create"?"Content studio":name==="users"?"Team & access":name==="audit"?"Audit history":"Content library";
 }
 async function getCsrf(){const response=await fetch("/api/admin/csrf",{credentials:"same-origin",cache:"no-store"});const d=await response.json().catch(()=>({}));if(!response.ok||!d.csrfToken)throw new Error(d.error||"Could not refresh the security session.");csrfToken=d.csrfToken;}
 async function enter(admin){
  // Authentication has succeeded at this point. Keep the workspace visible even
  // if a secondary dashboard request (summary, team list or content list) fails.
  currentAdmin=admin;$("#loginPanel").hidden=true;$("#workspace").hidden=false;
  $("#adminIdentity").textContent=admin.displayName+" · "+admin.role.replace("_"," ")+(admin.isFounder?" · Founder":"");$("#logoutBtn").hidden=false;
  if(admin.role==="super_admin"){
   document.querySelectorAll(".super-only").forEach(el=>el.hidden=false);
   await loadUsers();
  }
  await loadSummary();
  $("#userForm").querySelector('[name="role"]').value="admin";
  showView("content");
  try{await loadContent();}
  catch(error){notice("You are signed in, but the content library could not load: "+error.message);}
 }
 async function check(){try{const d=await request("/api/admin/me");csrfToken=d.csrfToken;await enter(d.admin);}catch(_){try{await getCsrf();}catch(e){$("#loginMessage").textContent=e.message;}}}
 async function loadSummary(){
  try{
   const d=await request("/api/admin/cms/summary"),s=d.summary||{};
   $("#cmsSummary").innerHTML=[["All content",s.total||0],["Published",s.published||0],["Drafts",s.drafts||0],["In review",s.review||0],["Scheduled",s.scheduled||0]].map(([label,value])=>'<article class="cms-stat"><span>'+label+'</span><strong>'+value+'</strong></article>').join("");
  }catch(e){notice(e.message);}
 }
 async function loadContent(){
  const p=new URLSearchParams();if($("#filterType").value)p.set("type",$("#filterType").value);if($("#filterStatus").value)p.set("status",$("#filterStatus").value);
  const d=await request("/api/admin/content?"+p.toString());items=d.items||[];renderContent();
 }
 function renderContent(){
  const term=($("#searchContent").value||"").toLowerCase(),list=items.filter(i=>(i.title+" "+i.excerpt+" "+i.slug).toLowerCase().includes(term));
  $("#contentList").innerHTML=list.length?list.map(i=>'<article class="content-row"><div><h3>'+safe(i.title)+'</h3><p>'+safe(typeNames[i.type]||i.type)+' · /'+safe(i.slug)+' · Updated '+new Date(i.updated_at).toLocaleDateString()+'</p></div><div class="row-actions"><span class="tag">'+safe(i.status)+'</span><button data-edit="'+i.id+'">Edit</button><button data-preview="'+i.id+'">Preview</button><button data-archive="'+i.id+'">Archive</button></div></article>').join(""):'<p class="toolbar">No matching content yet. Create your first draft to get started.</p>';
 }
 function edit(item){
  const f=$("#contentForm");f.reset();f.elements.id.value=item?item.id:"";
  ["type","status","title","slug","excerpt","body","cover_image_url","cover_image_key","video_url"].forEach(k=>{f.elements[k].value=item?(item[k]||""):(k==="type"?"page":k==="status"?"draft":"");});
  const meta=item&&item.metadata&&typeof item.metadata==="object"?item.metadata:{};
  ["category","tags","seo_title","seo_description","canonical_url"].forEach(k=>{if(f.elements[k])f.elements[k].value=k==="tags"?Array.isArray(meta.tags)?meta.tags.join(", "):String(meta.tags||""):(meta[k]||"");});
  f.elements.published_at.value=item&&item.published_at?new Date(item.published_at).toISOString().slice(0,16):"";
  $("#editorTitle").textContent=item?"Edit and refine content.":"Create something useful.";$("#editorMessage").textContent="";showView("create");updateEditorPreview();
 }
 async function loadUsers(){
  if(!currentAdmin||currentAdmin.role!=="super_admin")return;
  try{
   const d=await request("/api/admin/users");
   $("#userList").innerHTML=d.users.map(u=>{
    const isSelf=String(u.id)===String(currentAdmin.id),isFounderAccount=Boolean(u.is_founder);
    let actions="";
    if(!isSelf&&!isFounderAccount&&u.role==="admin") actions+='<button data-user-active="'+u.id+'" data-active="'+(!u.is_active)+'">'+(u.is_active?"Disable":"Enable")+'</button>';
    if(currentAdmin.isFounder&&!isSelf&&!isFounderAccount&&u.role==="admin") actions+='<button data-authorize="'+u.id+'">Authorize Super Admin</button>';
    if(currentAdmin.isFounder&&!isSelf&&!isFounderAccount&&u.role==="super_admin") actions+='<button data-revoke="'+u.id+'">Revoke Super Admin</button>';
    return '<article class="content-row"><div><h3>'+safe(u.display_name)+'</h3><p>'+safe(u.email)+' · Last sign-in: '+(u.last_login_at?new Date(u.last_login_at).toLocaleString():"Never")+'</p></div><div class="row-actions"><span class="tag">'+safe(u.role.replace("_"," "))+(u.is_active?"":" · disabled")+'</span>'+actions+'</div></article>';
   }).join("")||"<p>No administrators yet.</p>";
  }catch(e){notice(e.message);}
 }
 async function loadAudit(){
  try{const d=await request("/api/admin/audit");$("#auditList").innerHTML=d.logs.map(log=>'<article class="content-row"><div><h3>'+safe(log.action)+'</h3><p>'+safe(log.admin_email)+' · '+new Date(log.created_at).toLocaleString()+' · '+safe(JSON.stringify(log.details||{}))+'</p></div><span class="tag">'+(log.content_id?"Content #"+log.content_id:"Admin")+'</span></article>').join("")||"<p>No administrator actions recorded yet.</p>";}
  catch(e){notice(e.message);}
 }
 $("#loginForm").addEventListener("submit",async e=>{
  e.preventDefault();$("#loginMessage").textContent="";const f=new FormData(e.currentTarget);
  try{const d=await request("/api/admin/login",{method:"POST",body:JSON.stringify({email:f.get("email"),password:f.get("password")})});csrfToken=d.csrfToken;await enter(d.admin);}
  catch(err){$("#loginMessage").textContent=err.message;}
 });
 $("#logoutBtn").addEventListener("click",async()=>{try{await request("/api/admin/logout",{method:"POST",body:"{}"});window.location.reload();}catch(e){notice(e.message);}});
 document.querySelectorAll(".side-link[data-view]").forEach(el=>el.addEventListener("click",()=>{showView(el.dataset.view);if(el.dataset.view==="create")edit(null);if(el.dataset.view==="users")loadUsers();if(el.dataset.view==="audit")loadAudit();}));
 document.querySelectorAll("[data-open-create]").forEach(el=>el.addEventListener("click",()=>edit(null)));
 $("#cancelEdit").addEventListener("click",()=>showView("content"));
 $("#contentList").addEventListener("click",async e=>{
  const id=e.target.dataset.edit,archive=e.target.dataset.archive,preview=e.target.dataset.preview;if(id)edit(items.find(i=>String(i.id)===id));
  if(preview){const item=items.find(i=>String(i.id)===preview);if(item)window.open("/content/"+encodeURIComponent(item.slug)+"?preview="+encodeURIComponent(preview),"_blank","noopener");}
  if(archive&&confirm("Archive this content? It will no longer appear publicly.")){try{await request("/api/admin/content/"+archive,{method:"DELETE",body:"{}"});notice("Content archived.");await loadContent();}catch(err){notice(err.message);}}
 });
 $("#bodyEditor").addEventListener("input",updateEditorPreview);
 document.querySelectorAll("[data-format]").forEach(button=>button.addEventListener("click",()=>insertFormatting(button.dataset.format)));
 ["title","excerpt"].forEach(name=>{
  const field=$("#contentForm").elements[name],counter=document.createElement("span");counter.className="field-count";field.parentElement.appendChild(counter);
  const update=()=>counter.textContent=field.value.length+" / "+field.maxLength+" characters";
  field.addEventListener("input",update);update();
 });
 $("#contentForm").addEventListener("submit",async e=>{
  e.preventDefault();const payload=Object.fromEntries(new FormData(e.currentTarget).entries()),id=payload.id;delete payload.id;
  payload.published_at=payload.published_at?new Date(payload.published_at).toISOString():null;
  payload.metadata={category:String(payload.category||"").trim(),tags:String(payload.tags||"").split(",").map(v=>v.trim()).filter(Boolean).slice(0,20),seo_title:String(payload.seo_title||"").trim(),seo_description:String(payload.seo_description||"").trim(),canonical_url:String(payload.canonical_url||"").trim()};
  ["category","tags","seo_title","seo_description","canonical_url"].forEach(k=>delete payload[k]);
  try{await request(id?"/api/admin/content/"+id:"/api/admin/content",{method:id?"PATCH":"POST",body:JSON.stringify(payload)});$("#editorMessage").textContent="Saved successfully.";notice("Your content has been saved.");await loadContent();showView("content");}
  catch(err){$("#editorMessage").textContent=err.message;}
 });
 $("#uploadCoverBtn").addEventListener("click",async()=>{
  const file=$("#coverImageFile").files[0],message=$("#uploadMessage"),button=$("#uploadCoverBtn");
  if(!file){message.textContent="Choose an image before uploading.";return;}
  if(file.size>10*1024*1024){message.textContent="This image is larger than 10 MB.";return;}
  button.disabled=true;message.textContent="Uploading securely to Neon Object Storage…";
  try{
   const result=await request("/api/admin/uploads",{method:"POST",headers:{"Content-Type":file.type},body:file});
   $("#contentForm").elements.cover_image_key.value=result.key;
   $("#contentForm").elements.cover_image_url.value="";
   message.textContent="Image uploaded and attached to this content. Save the content to publish the change.";
  }catch(error){message.textContent=error.message;}
  finally{button.disabled=false;}
 });
 ["filterType","filterStatus"].forEach(id=>$("#"+id).addEventListener("change",()=>loadContent().catch(e=>notice(e.message))));
 $("#searchContent").addEventListener("input",renderContent);
 $("#userList").addEventListener("click",async e=>{
  const activeId=e.target.dataset.userActive,authorizeId=e.target.dataset.authorize,revokeId=e.target.dataset.revoke;
  if(!activeId&&!authorizeId&&!revokeId)return;
  let payload={};
  if(activeId) payload={is_active:e.target.dataset.active==="true"};
  if(authorizeId||revokeId){
   const granting=Boolean(authorizeId),phrase=granting?"AUTHORIZE SUPER ADMIN":"REVOKE SUPER ADMIN";
   if(window.prompt('Founder confirmation required. Type exactly: '+phrase)!==phrase)return;
   const reason=window.prompt("Record the reason for this authorization change:");
   if(!reason||reason.trim().length<8){notice("Please provide a reason of at least 8 characters.");return;}
   payload={role:granting?"super_admin":"admin",founder_confirmation:phrase,authorization_reason:reason.trim()};
  }
  try{await request("/api/admin/users/"+(activeId||authorizeId||revokeId),{method:"PATCH",body:JSON.stringify(payload)});notice(authorizeId?"Super Admin access authorized.":revokeId?"Super Admin access revoked.":"Administrator access updated.");await loadUsers();}
  catch(err){notice(err.message);}
 });
 $("#userForm").addEventListener("submit",async e=>{
  e.preventDefault();const payload=Object.fromEntries(new FormData(e.currentTarget).entries());
  try{await request("/api/admin/users",{method:"POST",body:JSON.stringify(payload)});e.currentTarget.reset();notice("Administrator added.");await loadUsers();}
  catch(err){notice(err.message);}
 });
 const authError=new URLSearchParams(location.search).get("auth_error");
 if(authError) $("#loginMessage").textContent=authError==="google_not_configured"?"Google sign-in is not configured yet. Use email/password for now.":authError==="not_authorized"?"This Google account is not authorized for the Control Centre.":"Google sign-in could not be completed. Please try again.";
 check();
})();
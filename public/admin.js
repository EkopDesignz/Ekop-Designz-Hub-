(() => {
  const $ = s => document.querySelector(s);
  let csrfToken = "", currentAdmin = null, items = [];
  const typeNames = {page:"Page",product:"Product",event:"Event",course:"Course",project:"Project",insight:"Insight"};
  async function request(url, options) {
    options = options || {};
    const headers = Object.assign({"Content-Type":"application/json"},options.headers || {});
    if (options.method && options.method !== "GET" && csrfToken) headers["X-CSRF-Token"] = csrfToken;
    const response = await fetch(url,Object.assign({credentials:"same-origin"},options,{headers}));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
    return data;
  }
  function safe(value) { return String(value == null ? "" : value).replace(/[&<>"']/g,c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function notice(message) { const el=$("#notice");el.textContent=message;el.classList.add("show");window.setTimeout(() => el.classList.remove("show"),4500); }
  function showView(name) {
    document.querySelectorAll(".view").forEach(el => el.hidden=true);
    const target=$("#"+name+"View");if(target)target.hidden=false;
    document.querySelectorAll(".side-link[data-view]").forEach(el => el.classList.toggle("active",el.dataset.view===name));
    $("#pageTitle").textContent=name==="create"?"Content studio":name==="users"?"Team & access":"Content library";
  }
  async function getCsrf(){const d=await request("/api/admin/csrf");csrfToken=d.csrfToken;}
  async function enter(admin){
    currentAdmin=admin;$("#loginPanel").hidden=true;$("#workspace").hidden=false;
    $("#adminIdentity").textContent=admin.displayName+" · "+admin.role.replace("_"," ");$("#logoutBtn").hidden=false;
    if(admin.role==="super_admin"){document.querySelectorAll(".super-only").forEach(el=>el.hidden=false);await loadUsers();}
    await loadContent();showView("content");
  }
  async function check(){try{const d=await request("/api/admin/me");csrfToken=d.csrfToken;await enter(d.admin);}catch(_){try{await getCsrf();}catch(e){$("#loginMessage").textContent=e.message;}}}
  async function loadContent(){
    const p=new URLSearchParams();if($("#filterType").value)p.set("type",$("#filterType").value);if($("#filterStatus").value)p.set("status",$("#filterStatus").value);
    const d=await request("/api/admin/content?"+p.toString());items=d.items||[];render();
  }
  function render(){
    const term=($("#searchContent").value||"").toLowerCase();
    const list=items.filter(i=>(i.title+" "+i.excerpt+" "+i.slug).toLowerCase().includes(term));
    $("#contentList").innerHTML=list.length?list.map(i=>'<article class="content-row"><div><h3>'+safe(i.title)+'</h3><p>'+safe(typeNames[i.type]||i.type)+' · /'+safe(i.slug)+' · Updated '+new Date(i.updated_at).toLocaleDateString()+'</p></div><div class="row-actions"><span class="tag">'+safe(i.status)+'</span><button data-edit="'+i.id+'">Edit</button><button data-archive="'+i.id+'">Archive</button></div></article>').join(""):'<p class="toolbar">No matching content yet. Create your first draft to get started.</p>';
  }
  function edit(item){
    const f=$("#contentForm");f.reset();f.elements.id.value=item?item.id:"";
    ["type","status","title","slug","excerpt","body","cover_image_url","video_url"].forEach(k=>{f.elements[k].value=item?(item[k]||""):(k==="type"?"page":k==="status"?"draft":"");});
    f.elements.published_at.value=item&&item.published_at?new Date(item.published_at).toISOString().slice(0,16):"";
    $("#editorTitle").textContent=item?"Edit and refine content.":"Create something useful.";$ ("#editorMessage").textContent="";showView("create");
  }
  $("#loginForm").addEventListener("submit",async e=>{
    e.preventDefault();$("#loginMessage").textContent="";
    const f=new FormData(e.currentTarget);
    try{const d=await request("/api/admin/login",{method:"POST",body:JSON.stringify({email:f.get("email"),password:f.get("password")})});csrfToken=d.csrfToken;await enter(d.admin);}
    catch(err){$("#loginMessage").textContent=err.message;}
  });
  $("#logoutBtn").addEventListener("click",async()=>{try{await request("/api/admin/logout",{method:"POST",body:"{}"});window.location.reload();}catch(e){notice(e.message);}});
  document.querySelectorAll(".side-link[data-view]").forEach(el=>el.addEventListener("click",()=>{showView(el.dataset.view);if(el.dataset.view==="create")edit(null);if(el.dataset.view==="users")loadUsers();}));
  document.querySelectorAll("[data-open-create]").forEach(el=>el.addEventListener("click",()=>edit(null)));
  $("#cancelEdit").addEventListener("click",()=>showView("content"));
  $("#contentList").addEventListener("click",async e=>{
    const id=e.target.dataset.edit, archive=e.target.dataset.archive;
    if(id)edit(items.find(i=>String(i.id)===id));
    if(archive&&confirm("Archive this content? It will no longer appear publicly.")){try{await request("/api/admin/content/"+archive,{method:"DELETE",body:"{}"});notice("Content archived.");await loadContent();}catch(err){notice(err.message);}}
  });
  $("#contentForm").addEventListener("submit",async e=>{
    e.preventDefault();const payload=Object.fromEntries(new FormData(e.currentTarget).entries()),id=payload.id;delete payload.id;
    payload.published_at=payload.published_at?new Date(payload.published_at).toISOString():null;
    try{await request(id?"/api/admin/content/"+id:"/api/admin/content",{method:id?"PATCH":"POST",body:JSON.stringify(payload)});$("#editorMessage").textContent="Saved successfully.";notice("Your content has been saved.");await loadContent();showView("content");}
    catch(err){$("#editorMessage").textContent=err.message;}
  });
  ["filterType","filterStatus"].forEach(id=>$("#"+id).addEventListener("change",()=>loadContent().catch(e=>notice(e.message))));
  $("#searchContent").addEventListener("input",render);
  async function loadUsers(){
    if(!currentAdmin||currentAdmin.role!=="super_admin")return;
    try{const d=await request("/api/admin/users");$("#userList").innerHTML=d.users.map(u=>'<article class="content-row"><div><h3>'+safe(u.display_name)+'</h3><p>'+safe(u.email)+' · Last sign-in: '+(u.last_login_at?new Date(u.last_login_at).toLocaleString():"Never")+'</p></div><span class="tag">'+safe(u.role.replace("_"," "))+'</span></article>').join("")||"<p>No administrators yet.</p>";}
    catch(e){notice(e.message);}
  }
  $("#userForm").addEventListener("submit",async e=>{
    e.preventDefault();const payload=Object.fromEntries(new FormData(e.currentTarget).entries());
    try{await request("/api/admin/users",{method:"POST",body:JSON.stringify(payload)});e.currentTarget.reset();notice("Administrator added.");await loadUsers();}
    catch(err){notice(err.message);}
  });
  check();
})();
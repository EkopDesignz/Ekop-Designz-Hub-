(() => {
 const results=document.querySelector("#hubResults"),empty=document.querySelector("#hubEmpty"),search=document.querySelector("#hubSearch");
 if(!results)return;
 let activeType="all",timer=null;
 const fallback={product:"https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&q=80",event:"https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1000&q=80",course:"https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1000&q=80",project:"https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1000&q=80",insight:"https://images.unsplash.com/photo-1455390582262-044c361a2d4e?auto=format&fit=crop&w=1000&q=80",page:"https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=80"};
 const labels={product:"Product",event:"Event",course:"Course",project:"Project",insight:"Insight",page:"Page"};
 function esc(v){return String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 function render(items){
  if(!items.length){results.innerHTML="";empty.hidden=false;return;}
  empty.hidden=true;
  results.innerHTML=items.map(item=>'<article class="hub-card"><div class="hub-card-media"><img src="'+esc(item.cover_image_url||fallback[item.type]||fallback.project)+'" alt="'+esc(item.title)+'" loading="lazy" onerror="this.src=\''+fallback[item.type]+'\'"><span class="hub-card-type">'+esc(labels[item.type]||item.type)+'</span></div><div class="hub-card-copy"><h3>'+esc(item.title)+'</h3><p>'+esc(item.excerpt||item.body||"More details will be shared soon.")+'</p>'+(item.video_url?'<a href="'+esc(item.video_url)+'" target="_blank" rel="noopener">Watch / explore ↗</a>':'')+'</div></article>').join("");
 }
 async function load(){
  results.innerHTML='<div class="loading-card"><span class="loader"></span><p>Finding published content…</p></div>';empty.hidden=true;
  const params=new URLSearchParams();if(activeType!=="all")params.set("type",activeType);if(search.value.trim())params.set("q",search.value.trim());
  try{const response=await fetch("/api/content?"+params.toString());if(!response.ok)throw new Error("Content service is not connected");const data=await response.json();render(data.items||[]);}
  catch(_){results.innerHTML='<div class="loading-card"><p>The live content library is being connected. The visual hub is ready; published listings will appear here once the database is configured.</p></div>';}
 }
 document.querySelectorAll(".filter-tabs button").forEach(button=>button.addEventListener("click",()=>{document.querySelectorAll(".filter-tabs button").forEach(b=>b.classList.remove("active"));button.classList.add("active");activeType=button.dataset.type;load();}));
 search.addEventListener("input",()=>{clearTimeout(timer);timer=setTimeout(load,250);});
 document.querySelector("#clearSearch").addEventListener("click",()=>{search.value="";activeType="all";document.querySelectorAll(".filter-tabs button").forEach(b=>b.classList.toggle("active",b.dataset.type==="all"));load();});
 load();
})();
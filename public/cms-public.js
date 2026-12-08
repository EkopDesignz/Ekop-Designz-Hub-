(() => {
 const config = {
  "/products.html": {type:"product",title:"Products from the Hub",intro:"Explore products published by Ekop Designz Hub."},
  "/events.html": {type:"event",title:"Upcoming Hub events",intro:"Discover events and experiences from our community."},
  "/insights.html": {type:"insight",title:"Ideas worth exploring",intro:"Fresh perspectives and useful ideas from the Hub."},
  "/portfolio.html": {type:"project",title:"Selected work",intro:"Projects and work published by the Ekop Designz Hub team."},
  "/academy.html": {type:"course",title:"Learning opportunities",intro:"Courses and learning experiences published by the Hub."},
  "/": {type:null,title:"Latest from the Hub",intro:"New products, projects, events and ideas from our team."}
 };
 const page=config[location.pathname]||null;
 if(!page)return;
 const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const section=document.createElement("section");section.className="cms-live-section";section.innerHTML='<div class="container"><div class="cms-live-heading"><p class="eyebrow">LIVE FROM THE CONTENT STUDIO</p><h2>'+esc(page.title)+'</h2><p>'+esc(page.intro)+'</p></div><div class="cms-live-grid" aria-live="polite"><p class="cms-live-loading">Loading published content…</p></div></div>';
 const footer=document.querySelector("footer");if(footer)footer.before(section);else document.querySelector("main")?.append(section);
 const params=new URLSearchParams({limit:"6"});if(page.type)params.set("type",page.type);
 fetch("/api/content?"+params.toString(),{headers:{Accept:"application/json"}}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||"Unable to load published content.");return d.items||[];}).then(items=>{
  const grid=section.querySelector(".cms-live-grid");
  if(!items.length){grid.innerHTML='<p class="cms-live-empty">There is no published content here yet. Check back soon.</p>';return;}
  grid.innerHTML=items.map(item=>'<article class="cms-live-card">'+(item.cover_image_url?'<img loading="lazy" src="'+esc(item.cover_image_url)+'" alt="">':'<div class="cms-live-placeholder"><span>EKOP DESIGNZ</span><b>THINK TECH</b></div>')+'<div class="cms-live-card-copy"><span class="cms-live-type">'+esc(item.type)+'</span><h3>'+esc(item.title)+'</h3><p>'+esc(item.excerpt||"Discover more from Ekop Designz Hub.")+'</p><a href="/content/'+encodeURIComponent(item.slug)+'">Explore <span aria-hidden="true">↗</span></a></div></article>').join("");
 }).catch(()=>{section.querySelector(".cms-live-grid").innerHTML='<p class="cms-live-empty">Published content is temporarily unavailable. Please check back shortly.</p>';});
})();
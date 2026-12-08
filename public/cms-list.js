(() => {
 const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const excerpt = value => String(value || "").replace(/\s+/g," ").trim().slice(0,180);
 document.querySelectorAll("[data-cms-type]").forEach(async section => {
  const type=section.dataset.cmsType;
  const target=section.querySelector("[data-cms-items]");
  if(!target)return;
  try{
   const query=type==="all"?"?limit=12":"?type="+encodeURIComponent(type)+"&limit=12";
   const response=await fetch("/api/content"+query);
   if(!response.ok)throw new Error("Content service unavailable");
   const data=await response.json();
   const items=(data.items||[]).slice(0,12);
   if(!items.length){section.hidden=true;return;}
   target.innerHTML=items.map(item=>{
    const image=item.cover_image_url?'<img loading="lazy" src="'+esc(item.cover_image_url)+'" alt="'+esc(item.title)+'">':'<div class="cms-card-art"><span>EKOP DESIGNZ HUB</span><b>'+esc(item.type.toUpperCase())+'</b></div>';
    const date=item.published_at?new Date(item.published_at).toLocaleDateString():"";
    return '<article class="cms-card">'+image+'<div class="cms-card-copy"><small>'+esc(item.type)+' '+(date?' / '+esc(date):'')+'</small><h3>'+esc(item.title)+'</h3><p>'+esc(excerpt(item.excerpt||item.body))+'</p><a href="/content/'+encodeURIComponent(item.slug)+'">Read more <b>↗</b></a></div></article>';
   }).join("");
  }catch(error){section.hidden=true;console.warn("CMS list:",error.message);}
 });
})();
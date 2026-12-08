(() => {
 const root=document.querySelector("#cmsArticle");if(!root)return;
 const slug=decodeURIComponent(location.pathname.split("/").filter(Boolean).pop()||"");
 const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 fetch("/api/content?slug="+encodeURIComponent(slug)+"&limit=1").then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||"Unable to load this content.");return (d.items||[])[0];}).then(item=>{
  if(!item)throw Error("This content is not available.");
  document.title=item.title+" — Ekop Designz Hub";
  root.innerHTML='<article class="cms-article"><a class="cms-back" href="javascript:history.back()">← Back</a><p class="eyebrow">'+esc(item.type)+'</p><h1>'+esc(item.title)+'</h1>'+(item.excerpt?'<p class="cms-article-excerpt">'+esc(item.excerpt)+'</p>':'')+(item.cover_image_url?'<img class="cms-article-cover" src="'+esc(item.cover_image_url)+'" alt="">':'')+'<div class="cms-article-body">'+esc(item.body||"").replace(/\n/g,"<br>")+'</div>'+(item.video_url?'<p><a href="'+esc(item.video_url)+'" rel="noopener noreferrer" target="_blank">Watch related video ↗</a></p>':'')+'</article>';
 }).catch(e=>{root.innerHTML='<section class="cms-article"><h1>Content unavailable</h1><p>'+esc(e.message)+'</p><a href="/">Return to the Hub</a></section>';});
})();
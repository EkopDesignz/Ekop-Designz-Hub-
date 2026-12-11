(() => {
 const root=document.querySelector("#contentDetail");if(!root)return;
 const slug=decodeURIComponent(location.pathname.split("/").filter(Boolean).pop()||"");
 function esc(v){return String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 function video(url){
  if(!url)return "";
  try{
   const u=new URL(url);
   if(u.protocol!=="https:")return "";
   if(/\.(mp4|webm|ogg)(\?.*)?$/i.test(u.pathname))return '<video class="detail-video" controls playsinline preload="metadata"><source src="'+esc(u.href)+'"></video>';
   let id="";
   if(u.hostname==="youtu.be")id=u.pathname.slice(1);
   if(u.hostname.endsWith("youtube.com"))id=u.searchParams.get("v")||u.pathname.split("/").filter(Boolean).pop();
   if(id&&/^[\w-]{6,20}$/.test(id))return '<iframe class="detail-video" src="https://www.youtube-nocookie.com/embed/'+esc(id)+'" title="Published video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>';
   if(u.hostname.endsWith("vimeo.com")){const vid=u.pathname.split("/").filter(Boolean).pop();if(/^\d+$/.test(vid))return '<iframe class="detail-video" src="https://player.vimeo.com/video/'+vid+'" title="Published video" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>';}
  }catch(_){}
  return "";
 }
 const previewId=new URLSearchParams(location.search).get("preview");
 const endpoint=previewId?"/api/admin/content/"+encodeURIComponent(previewId)+"/preview":"/api/content?slug="+encodeURIComponent(slug);
 fetch(endpoint,{credentials:"same-origin"}).then(r=>{if(!r.ok)throw new Error(previewId?"Sign in to the Control Centre to preview drafts.":"Content not available");return r.json();}).then(data=>{
  const item=previewId?data.item:(data.items||[])[0];if(!item)throw new Error("This content is not published or may have moved.");
  if(previewId){const banner=document.createElement("p");banner.className="preview-notice";banner.textContent="PRIVATE PREVIEW · "+String(item.status||"draft").toUpperCase();root.prepend(banner);}
  document.title=item.title+" | Ekop Designz Hub";
  root.innerHTML='<article class="detail-article"><p class="eyebrow">'+esc(item.type)+' / EKOP DESIGNZ HUB</p><h1>'+esc(item.title)+'</h1><p class="detail-excerpt">'+esc(item.excerpt)+'</p>'+(item.cover_image_url?'<img class="detail-cover" src="'+esc(item.cover_image_url)+'" alt="'+esc(item.title)+'">':'')+video(item.video_url)+'<div class="detail-body">'+esc(item.body)+'</div><p class="detail-meta">Published '+(item.published_at?new Date(item.published_at).toLocaleDateString():"by Ekop Designz Hub")+'</p></article>';
 }).catch(error=>{root.innerHTML='<div class="hub-empty"><h3>We can’t find that page.</h3><p>'+esc(error.message)+'</p><a href="/explore.html">Return to the hub ↗</a></div>';});
})();
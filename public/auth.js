(() => {
 const form=document.querySelector("#authForm"),message=document.querySelector("#message");
 if(!form)return;
 let csrf="";
 const params=new URLSearchParams(location.search);
 if(params.has("auth_error")) message.textContent=({google_not_configured:"Google sign-in is not configured yet. Use email for now.",not_authorized:"This Google account is not authorized for the Control Centre.",cancelled:"Google sign-in was cancelled.",state:"Your sign-in session expired. Please try again.",account_disabled:"This account is disabled. Contact the Hub team.",account_link_conflict:"This Google account cannot be linked automatically. Contact support."})[params.get("auth_error")]||"Sign-in could not be completed.";
 async function init(){const r=await fetch("/api/auth/csrf",{credentials:"same-origin"});const d=await r.json();if(!r.ok)throw Error(d.error||"Account service unavailable.");csrf=d.csrfToken;}
 init().catch(e=>message.textContent=e.message);
 form.addEventListener("submit",async e=>{
  e.preventDefault();message.textContent="";const data=Object.fromEntries(new FormData(form).entries());
  try{
   if(!csrf)await init();
   const endpoint=form.dataset.mode==="signup"?"/api/auth/signup":"/api/auth/login";
   const r=await fetch(endpoint,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(data)});
   const d=await r.json();if(!r.ok)throw Error(d.error||"Could not sign in.");
   location.href="/account";
  }catch(err){message.textContent=err.message;}
 });
})();
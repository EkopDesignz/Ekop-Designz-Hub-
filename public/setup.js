(() => {
 const form=document.querySelector("#setupForm"),message=document.querySelector("#setupMessage");
 let csrfToken="";
 async function refreshCsrf(){
  const response=await fetch("/api/admin/csrf",{credentials:"same-origin",cache:"no-store"});
  const data=await response.json().catch(()=>({}));
  if(!response.ok||!data.csrfToken)throw new Error(data.error||"Founder setup is unavailable. Refresh the page and try again.");
  csrfToken=data.csrfToken;
 }
 async function init(){await refreshCsrf();}
 form.addEventListener("submit",async event=>{
  event.preventDefault();message.textContent="";
  const values=Object.fromEntries(new FormData(form).entries());
  if(values.password!==values.confirm_password){message.textContent="The passwords do not match.";return;}
  if(values.password.length<14){message.textContent="Use a password of at least 14 characters.";return;}
  delete values.confirm_password;
  try{
   await refreshCsrf();
   const response=await fetch("/api/admin/setup",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-CSRF-Token":csrfToken},body:JSON.stringify(values)});
   const data=await response.json().catch(()=>({}));
   if(response.status===403&&String(data.error||"").toLowerCase().includes("security token")){await refreshCsrf();throw new Error("Your security session was refreshed. Please press Create founder account again.");}
   if(!response.ok)throw new Error(data.error||"Founder setup could not be completed.");
   message.textContent="Founder account created. Opening the control centre…";
   window.location.replace("/admin");
  }catch(error){message.textContent=error.message;}
 });
 init().catch(error=>{message.textContent=error.message;form.querySelector('button[type="submit"]').disabled=true;});
})();
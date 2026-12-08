(() => {
 const form=document.querySelector("#setupForm"),message=document.querySelector("#setupMessage");
 let csrfToken="";
 async function init(){
  const response=await fetch("/api/admin/csrf",{credentials:"same-origin"});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"Founder setup is unavailable.");
  csrfToken=data.csrfToken;
 }
 form.addEventListener("submit",async event=>{
  event.preventDefault();message.textContent="";
  const values=Object.fromEntries(new FormData(form).entries());
  if(values.password!==values.confirm_password){message.textContent="The passwords do not match.";return;}
  if(values.password.length<14){message.textContent="Use a password of at least 14 characters.";return;}
  delete values.confirm_password;
  try{
   const response=await fetch("/api/admin/setup",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-CSRF-Token":csrfToken},body:JSON.stringify(values)});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error||"Founder setup could not be completed.");
   message.textContent="Founder account created. Opening the control centre…";
   window.location.replace("/admin");
  }catch(error){message.textContent=error.message;}
 });
 init().catch(error=>{message.textContent=error.message;form.querySelector('button[type="submit"]').disabled=true;});
})();
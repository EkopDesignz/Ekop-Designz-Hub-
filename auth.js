const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const accountLimiter = rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:"draft-8",legacyHeaders:false});

function registerAuthRoutes(app, { pool, sessionReady, csrfRequired }) {
  const unavailable = (_req,res,next) => sessionReady ? next() : res.status(503).json({error:"Account services are not configured yet."});
  const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
  const csrfToken = asyncRoute(async (req,res) => {
    if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString("hex");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    await new Promise((resolve,reject)=>req.session.save(error=>error?reject(error):resolve()));
    res.json({csrfToken:req.session.csrfToken});
  });
  const safeUser = u => ({id:u.id,email:u.email,displayName:u.display_name,provider:u.google_sub?"google":"password"});
  app.get("/api/auth/csrf", unavailable, csrfToken);

  app.post("/api/auth/signup", unavailable, accountLimiter, csrfRequired, asyncRoute(async(req,res)=>{
    const b=req.body||{}, email=String(b.email||"").trim().toLowerCase(), name=String(b.display_name||"").trim(), password=String(b.password||"");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!name||name.length>100||password.length<12||password.length>200)
      return res.status(400).json({error:"Enter a valid email, your name and a password of at least 12 characters."});
    const hash=await bcrypt.hash(password,12);
    try {
      const r=await pool.query("INSERT INTO hub_members(email,display_name,password_hash) VALUES($1,$2,$3) RETURNING id,email,display_name,google_sub",[email,name,hash]);
      await new Promise((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve()));
      req.session.member=safeUser(r.rows[0]); req.session.csrfToken=crypto.randomBytes(32).toString("hex");
      res.status(201).json({member:req.session.member,csrfToken:req.session.csrfToken});
    } catch(e) { if(e.code==="23505") return res.status(409).json({error:"An account with this email already exists. Sign in instead."}); throw e; }
  }));

  app.post("/api/auth/login", unavailable, accountLimiter, csrfRequired, asyncRoute(async(req,res)=>{
    const email=String((req.body||{}).email||"").trim().toLowerCase(), password=String((req.body||{}).password||"");
    const r=await pool.query("SELECT id,email,display_name,password_hash,google_sub,is_active FROM hub_members WHERE email=$1 LIMIT 1",[email]);
    const u=r.rows[0];
    if(!u||!u.is_active||!u.password_hash||!(await bcrypt.compare(password,u.password_hash)))
      return res.status(401).json({error:"Email or password is incorrect. If you registered with Google, use Google sign-in."});
    await new Promise((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve()));
    req.session.member=safeUser(u); req.session.csrfToken=crypto.randomBytes(32).toString("hex");
    await pool.query("UPDATE hub_members SET last_login_at=NOW() WHERE id=$1",[u.id]);
    res.json({member:req.session.member,csrfToken:req.session.csrfToken});
  }));

  app.get("/api/auth/me", unavailable, (req,res)=>{
    if(!req.session.member) return res.status(401).json({error:"Sign in required."});
    res.json({member:req.session.member,csrfToken:req.session.csrfToken});
  });
  app.post("/api/auth/logout", unavailable, csrfRequired, (req,res)=>{
    req.session.destroy(()=>{res.clearCookie("edh_admin_session",{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production"});res.json({ok:true});});
  });

  app.get("/auth/google/:audience", unavailable, (req,res)=>{
    const audience=req.params.audience;
    if(!["member","admin"].includes(audience)) return res.sendStatus(404);
    if(!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET||!process.env.GOOGLE_REDIRECT_URI)
      return res.redirect((audience==="admin"?"/admin":"/login")+"?auth_error=google_not_configured");
    const state=crypto.randomBytes(32).toString("hex");
    req.session.googleOAuthState={state,audience,createdAt:Date.now()};
    const params=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID,redirect_uri:process.env.GOOGLE_REDIRECT_URI,response_type:"code",scope:"openid email profile",state,prompt:"select_account"});
    res.redirect("https://accounts.google.com/o/oauth2/v2/auth?"+params.toString());
  });

  app.get("/auth/google/callback", unavailable, asyncRoute(async(req,res)=>{
    const pending=req.session.googleOAuthState; delete req.session.googleOAuthState;
    if(!pending||!req.query.state||pending.state!==req.query.state||Date.now()-pending.createdAt>10*60*1000)
      return res.redirect(pending&&pending.audience==="admin"?"/admin?auth_error=state":"/login?auth_error=state");
    if(req.query.error||!req.query.code) return res.redirect(pending.audience==="admin"?"/admin?auth_error=cancelled":"/login?auth_error=cancelled");
    const tokenResponse=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:String(req.query.code),client_id:process.env.GOOGLE_CLIENT_ID,client_secret:process.env.GOOGLE_CLIENT_SECRET,redirect_uri:process.env.GOOGLE_REDIRECT_URI,grant_type:"authorization_code"})});
    const tokens=await tokenResponse.json();
    if(!tokenResponse.ok||!tokens.access_token) throw new Error("Google sign-in could not be completed.");
    const profileResponse=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+tokens.access_token}});
    const profile=await profileResponse.json();
    if(!profileResponse.ok||!profile.email||profile.email_verified!==true) throw new Error("Google did not return a verified email address.");
    const email=String(profile.email).toLowerCase(), name=String(profile.name||profile.given_name||"Hub member").slice(0,100);
    if(pending.audience==="admin"){
      const found=await pool.query("SELECT id,email,display_name,role,is_active FROM admin_users WHERE LOWER(email)=LOWER($1) LIMIT 1",[email]);
      const admin=found.rows[0];
      if(!admin||!admin.is_active) return res.redirect("/admin?auth_error=not_authorized");
      await new Promise((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve()));
      req.session.admin={id:admin.id,email:admin.email,role:admin.role,displayName:admin.display_name,isFounder:String(email)===String(process.env.FOUNDER_EMAIL||"").toLowerCase()&&admin.role==="super_admin"};
      req.session.csrfToken=crypto.randomBytes(32).toString("hex");
      await pool.query("UPDATE admin_users SET last_login_at=NOW() WHERE id=$1",[admin.id]);
      return res.redirect("/admin");
    }
    let memberResult=await pool.query("SELECT id,email,display_name,google_sub,is_active FROM hub_members WHERE LOWER(email)=LOWER($1) LIMIT 1",[email]);
    let member=memberResult.rows[0];
    if(member&&!member.is_active) return res.redirect("/login?auth_error=account_disabled");
    if(!member){
      const created=await pool.query("INSERT INTO hub_members(email,display_name,google_sub) VALUES($1,$2,$3) RETURNING id,email,display_name,google_sub",[email,name,String(profile.sub)]);
      member=created.rows[0];
    } else if(!member.google_sub) {
      await pool.query("UPDATE hub_members SET google_sub=$1,last_login_at=NOW() WHERE id=$2",[String(profile.sub),member.id]);
      member.google_sub=String(profile.sub);
    } else if(member.google_sub!==String(profile.sub)) {
      return res.redirect("/login?auth_error=account_link_conflict");
    }
    await new Promise((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve()));
    req.session.member=safeUser(member); req.session.csrfToken=crypto.randomBytes(32).toString("hex");
    await pool.query("UPDATE hub_members SET last_login_at=NOW() WHERE id=$1",[member.id]);
    return res.redirect("/account");
  }));
}
module.exports={registerAuthRoutes};

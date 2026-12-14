import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, query, where, orderBy, limit, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

const cfg = window.FIREBASE_CONFIG || {};
const configured = cfg.apiKey && cfg.apiKey !== "YOUR_API_KEY";
const $ = id => document.getElementById(id);
const modal = $("authModal");
let mode = "register", currentUser = null, db, auth, functions;

$("year").textContent = new Date().getFullYear();
const appCfg = window.GAEL_TECH_CONFIG;
$("supportEmail").textContent = appCfg.supportEmail;
$("supportEmail").href = `mailto:${appCfg.supportEmail}`;
$("supportPhone").textContent = "WhatsApp support";
$("supportPhone").href = `https://wa.me/${appCfg.supportPhone}`;

function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3200)}
function showModal(m){mode=m; $("authTitle").textContent=m==="register"?"Create your account":"Welcome back";$("nameWrap").classList.toggle("hidden",m!=="register");$("refWrap").classList.toggle("hidden",m!=="register");$("authSubmit").textContent=m==="register"?"Create account":"Login";$("authSwitch").innerHTML=m==="register"?'Already registered? <button id="switchMode">Login</button>':'New to GAEL TECH? <button id="switchMode">Create account</button>'; $("switchMode").onclick=()=>showModal(mode==="register"?"login":"register");$("authMessage").textContent="";modal.classList.remove("hidden")}
$("openLogin").onclick=()=>showModal("login");$("openRegister").onclick=()=>showModal("register");$("closeModal").onclick=()=>modal.classList.add("hidden");
$("switchMode").onclick=()=>showModal("login");

if(!configured){toast("Website preview: connect your Firebase project to enable accounts.");}
else {
  const app=initializeApp(cfg); auth=getAuth(app); db=getFirestore(app); functions=getFunctions(app);
  onAuthStateChanged(auth, async user=>{currentUser=user;if(user){modal.classList.add("hidden");$("dashboard").classList.remove("hidden");await loadDashboard();const token=await user.getIdTokenResult(true);if(token.claims.admin){$("admin").classList.remove("hidden");await loadAdmin()}}else{$("dashboard").classList.add("hidden");$("admin").classList.add("hidden")}});
}

$("authForm").onsubmit=async e=>{e.preventDefault();if(!configured){$("authMessage").textContent="Firebase is not configured yet. Follow the README setup steps.";return}
  try{let cred;if(mode==="register"){cred=await createUserWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);const fn=httpsCallable(functions,"createProfile");await fn({displayName:$("fullName").value.trim(),referralCode:$("referralCode").value.trim()})}else{cred=await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value)}toast(mode==="register"?"Account created. Welcome!":"Logged in.");}
  catch(err){$("authMessage").textContent=err.message}
};
$("logout").onclick=()=>signOut(auth);
async function loadDashboard(){const snap=await getDoc(doc(db,"users",currentUser.uid));if(!snap.exists())return;const u=snap.data();$("balance").textContent=`${Number(u.balanceFc||0).toLocaleString()} FC`;$("refCode").textContent=u.referralCode||"—";$("refLink").value=`${location.origin}/?ref=${encodeURIComponent(u.referralCode||"")}`;
 const rq=query(collection(db,"referrals"),where("inviterUid","==",currentUser.uid));const rs=await getDocs(rq);let count=0;rs.forEach(d=>{if(d.data().status==="verified")count++});$("refCount").textContent=count;
 const lq=query(collection(db,"ledger"),where("uid","==",currentUser.uid),orderBy("createdAt","desc"),limit(8));const ls=await getDocs(lq);$("activity").innerHTML=ls.empty?"No activity yet.":ls.docs.map(d=>{const x=d.data();return `<div>${safe(x.description||"Account activity")} — ${Number(x.amountFc||0).toLocaleString()} FC</div>`}).join("");
}
function safe(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("copyLink").onclick=async()=>{await navigator.clipboard.writeText($("refLink").value);toast("Referral link copied.");};
$("withdrawForm").onsubmit=async e=>{e.preventDefault();if(!currentUser)return;try{const fn=httpsCallable(functions,"requestWithdrawal");await fn({amountFc:Number($("withdrawAmount").value),method:$("paymentMethod").value,recipientName:$("recipientName").value.trim(),recipientPhone:$("recipientPhone").value.trim()});toast("Withdrawal request submitted for review.");$("withdrawForm").reset();await loadDashboard()}catch(err){toast(err.message)}};
async function loadAdmin(){try{const fn=httpsCallable(functions,"adminListWithdrawals");const res=await fn({});const rows=res.data.requests||[];$("adminQueue").innerHTML=rows.length?rows.map(r=>`<div class="admin-row"><b>${safe(r.recipientName)}</b> · ${Number(r.amountFc).toLocaleString()} FC · ${safe(r.method)} · ${safe(r.status)} <button class="btn outline" data-id="${safe(r.id)}" data-action="approve">Mark reviewed</button> <button class="btn outline" data-id="${safe(r.id)}" data-action="reject">Reject</button></div>`).join(""):"No pending requests.";document.querySelectorAll("[data-id]").forEach(b=>b.onclick=()=>review(b.dataset.id,b.dataset.action))}catch(e){$("adminQueue").textContent=e.message}}
async function review(id,action){try{await httpsCallable(functions,"adminReviewWithdrawal")({withdrawalId:id,decision:action});toast("Request updated.");await loadAdmin()}catch(e){toast(e.message)}}
$("refreshAdmin").onclick=loadAdmin;

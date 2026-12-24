import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";
const auth=getAuth(initializeApp(firebaseConfig));
const panel=document.createElement("section");
panel.innerHTML='<h2>Customer account</h2><p id="authStatus" role="status">Connecting…</p><form id="authForm"><label>Email<input id="authEmail" type="email" required autocomplete="email"></label><label>Password<input id="authPassword" type="password" required minlength="6" autocomplete="current-password"></label><button type="submit">Sign in</button> <button type="button" id="authRegister">Register</button></form><button type="button" id="authReset">Reset password</button><button id="authLogout" hidden>Sign out</button><p>Manage your SarniGo account. Delivery services are not yet open.</p>';
document.querySelector("main").prepend(panel);
const el=id=>document.getElementById(id);
let busy=false, retryAt=0;
const errors={"auth/too-many-requests":"Too many attempts. Wait before trying again.","auth/invalid-credential":"Email or password is incorrect.","auth/email-already-in-use":"Account already exists. Sign in or reset your password.","auth/network-request-failed":"Check your internet connection.","auth/operation-not-allowed":"Email sign-in is not enabled in Firebase."};
function lock(v){busy=v;for(const b of panel.querySelectorAll("button"))b.disabled=v;}
function fail(e){if(e.code==="auth/too-many-requests")retryAt=Date.now()+60000;el("authStatus").textContent=errors[e.code]||"Account operation failed: "+e.code;}
async function login(register){if(busy||Date.now()<retryAt)return;lock(true);try{const email=el("authEmail").value.trim(),password=el("authPassword").value;if(!el("authForm").reportValidity())return;await (register?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,email,password);el("authPassword").value="";}catch(e){fail(e);}finally{lock(false);}}
el("authForm").onsubmit=e=>{e.preventDefault();login(false)};
el("authRegister").onclick=()=>login(true);
el("authReset").onclick=async()=>{if(busy||Date.now()<retryAt)return;const email=el("authEmail");if(!email.reportValidity())return;lock(true);try{await sendPasswordResetEmail(auth,email.value.trim());el("authStatus").textContent="If an account exists, check your email for reset instructions.";}catch(e){fail(e)}finally{lock(false)}};
el("authLogout").onclick=()=>signOut(auth).catch(()=>el("authStatus").textContent="Sign out failed");
onAuthStateChanged(auth,user=>{el("authStatus").textContent=user?"Signed in as "+user.email:"Not signed in";el("authForm").hidden=!!user;el("authLogout").hidden=!user;},()=>el("authStatus").textContent="Authentication unavailable");

import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const cloudStatus=document.createElement("p");panel.append(cloudStatus);
onAuthStateChanged(auth,async user=>{cloudStatus.textContent="";if(!user)return;try{await getDoc(doc(getFirestore(auth.app),"users",user.uid));if(auth.currentUser?.uid===user.uid)cloudStatus.textContent="Cloud database reachable.";}catch(e){if(auth.currentUser?.uid===user.uid)cloudStatus.textContent="Cloud database check: "+e.code;}});


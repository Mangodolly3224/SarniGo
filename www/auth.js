import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";
const auth=getAuth(initializeApp(firebaseConfig));
const panel=document.createElement("section");
panel.innerHTML='<h2>Customer account</h2><p id="authStatus" role="status">Connecting…</p><form id="authForm"><label>Email<input id="authEmail" type="email" required autocomplete="email"></label><label>Password<input id="authPassword" type="password" required minlength="6" autocomplete="current-password"></label><button type="submit">Sign in</button> <button type="button" id="authRegister">Register</button></form><button id="authLogout" hidden>Sign out</button><p>Accounts are live; delivery orders below remain a local demo.</p>';
document.querySelector("main").prepend(panel);
const el=id=>document.getElementById(id);
async function login(register){try{const email=el("authEmail").value.trim(),password=el("authPassword").value;if(!el("authForm").reportValidity())return;await (register?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,email,password);el("authPassword").value="";}catch(e){el("authStatus").textContent="Account operation failed: "+e.code;}}
el("authForm").onsubmit=e=>{e.preventDefault();login(false)};
el("authRegister").onclick=()=>login(true);
el("authLogout").onclick=()=>signOut(auth).catch(()=>el("authStatus").textContent="Sign out failed");
onAuthStateChanged(auth,user=>{el("authStatus").textContent=user?"Signed in as "+user.email:"Not signed in";el("authForm").hidden=!!user;el("authLogout").hidden=!user;},()=>el("authStatus").textContent="Authentication unavailable");

import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const cloudStatus=document.createElement("p");panel.append(cloudStatus);
onAuthStateChanged(auth,async user=>{cloudStatus.textContent="";if(!user)return;try{await getDoc(doc(getFirestore(auth.app),"users",user.uid));if(auth.currentUser?.uid===user.uid)cloudStatus.textContent="Cloud database reachable.";}catch(e){if(auth.currentUser?.uid===user.uid)cloudStatus.textContent="Cloud database check: "+e.code;}});

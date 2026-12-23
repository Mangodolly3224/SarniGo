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

import { collection, addDoc, serverTimestamp, onSnapshot, query, orderBy, limit, deleteDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const testPanel=document.createElement("section");testPanel.hidden=true;testPanel.innerHTML='<h2>Cloud test orders</h2><p>Use fictional details only. No payment or dispatch.</p><form id="cloudTestForm"><input id="cloudTestDescription" maxlength="200" required placeholder="Example: Test grocery order"><button>Save cloud test order</button></form><p id="cloudTestStatus" role="status"></p><div id="cloudTestList"></div>';panel.after(testPanel);
let unsubscribe=()=>{};
onAuthStateChanged(auth,user=>{unsubscribe();testPanel.hidden=!user;el("cloudTestList").replaceChildren();el("cloudTestStatus").textContent="";if(!user)return;const ref=collection(getFirestore(auth.app),"users",user.uid,"testOrders");unsubscribe=onSnapshot(query(ref,orderBy("createdAt","desc"),limit(20)),snap=>{const list=el("cloudTestList");list.replaceChildren();for(const item of snap.docs){const row=document.createElement("p");row.textContent=item.data().description+" · Test only ";const b=document.createElement("button");b.textContent="Delete";b.onclick=async()=>{try{await deleteDoc(item.ref)}catch(e){el("cloudTestStatus").textContent=e.code}};row.append(b);list.append(row)}},e=>el("cloudTestStatus").textContent="Cloud orders: "+e.code);});
el("cloudTestForm").onsubmit=async e=>{e.preventDefault();const user=auth.currentUser;if(!user)return;const description=el("cloudTestDescription").value.trim();if(!description)return;try{await addDoc(collection(getFirestore(auth.app),"users",user.uid,"testOrders"),{description,createdAt:serverTimestamp(),status:"Test only"});el("cloudTestDescription").value="";el("cloudTestStatus").textContent="Saved to cloud";}catch(e){el("cloudTestStatus").textContent="Save failed: "+e.code;}};

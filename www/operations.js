import {getApps,initializeApp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {getFirestore,collection,addDoc,getDocs,query,where,doc,updateDoc,serverTimestamp,onSnapshot} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
const app=getApps().length?getApps()[0]:initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const $=id=>document.getElementById(id);
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
let me=null,admin=false,unsub=[];
function panel(id,title,description){let p=$(id);if(!p){p=el("section",undefined,"card role-section");p.id=id;$("main").insertBefore(p,$("adminPanel"));}p.classList.add("role-section");p.dataset.role=id==="shopDashboard"?"shop":id==="riderDashboard"?"rider":id==="dispatchAdmin"?"admin":"customer";p.replaceChildren(el("h2",title),el("p",description,"muted"));return p;}
function input(form,label,id,type){const l=el("label",label),i=document.createElement("input");i.id=id;i.required=true;i.type=type||"text";l.append(i);form.append(l);return i;}
function stopAll(){unsub.forEach(f=>f());unsub=[];}
let activeRole="customer",refreshing=false;
function selectRole(role){activeRole=role;document.querySelectorAll("[data-role-tab]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.roleTab===role)));document.querySelectorAll(".role-section").forEach(s=>{s.hidden=s.dataset.role!==role||(s.id==="adminPanel"&&!admin);});}
document.querySelectorAll("[data-role-tab]").forEach(b=>b.addEventListener("click",()=>selectRole(b.dataset.roleTab)));
$("refreshApp").addEventListener("click",async()=>{if(refreshing)return;refreshing=true;const b=$("refreshApp");b.disabled=true;b.textContent="Refreshing…";try{window.dispatchEvent(new Event("sarnigo:refresh"));}catch(e){console.error("Refresh failed",e);}finally{refreshing=false;b.disabled=false;b.textContent="↻ Refresh";}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)window.dispatchEvent(new Event("sarnigo:refresh"));});
function watchOrders(host,field,uid,role){const q=query(collection(db,"orders"),where(field,"==",uid));unsub.push(onSnapshot(q,s=>{host.replaceChildren(el("h3",role==="shop"?"Incoming orders":"Your deliveries"));if(s.empty)host.append(el("p","No orders yet.","muted"));s.forEach(d=>{const x=d.data(),c=el("article",undefined,"application");c.append(el("strong","Order "+d.id.slice(0,8)+" · "+x.status),el("p",(x.items||[]).map(i=>i.name+" × "+i.quantity).join(", ")),el("p","Deliver to: "+(x.deliveryAddress||"—")+" · Total ₹"+x.total),el("p",x.etaMinutes?"Estimated arrival: "+x.etaMinutes+" min (indicative)":"ETA pending rider assignment","muted"));const act=(label,status)=>{const b=el("button",label);b.onclick=async()=>{b.disabled=true;try{await updateDoc(doc(db,"orders",d.id),{status,updatedAt:serverTimestamp()});}catch(e){alert("Update failed: "+e.code);}finally{b.disabled=false;}};c.append(b);};if(role==="shop"&&x.status==="placed"){act("Accept order","accepted");act("Reject order","rejected");}if(role==="shop"&&x.status==="accepted")act("Mark ready","ready");if(role==="rider"&&x.status==="assigned")act("Confirm pickup","picked_up");if(role==="rider"&&x.status==="picked_up")act("Confirm delivered","delivered");host.append(c);});},e=>host.append(el("p","Order access error: "+e.code,"muted"))));}
async function applyRider(box){const f=el("form");f.className="grid";input(f,"Full name","riderName");input(f,"Phone","riderPhone","tel");input(f,"Service area","riderArea");const consent=document.createElement("input");consent.type="checkbox";consent.required=true;const label=el("label","I agree to share delivery status with the customer during an active delivery.");label.prepend(consent);f.append(label);const b=el("button","Submit rider application");b.type="submit";f.append(b);const status=el("p");box.append(f,status);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await addDoc(collection(db,"riderApplications"),{ownerUid:me.uid,fullName:$("riderName").value.trim(),phone:$("riderPhone").value.trim(),serviceArea:$("riderArea").value.trim(),status:"pending",createdAt:serverTimestamp()});status.textContent="Application submitted. Vision Developers approval is required before you can receive deliveries.";f.reset();}catch(err){status.textContent="Could not submit: "+err.code;}finally{b.disabled=false;}};}
async function renderShop(box){const s=await getDocs(query(collection(db,"shops"),where("ownerUid","==",me.uid),where("active","==",true)));if(s.empty){box.append(el("p","No approved shop is linked to this account. Use the shop application form above; approval is required.","muted"));return;}watchOrders(box,"merchantUid",me.uid,"shop");}
async function renderRider(box){const r=await getDocs(query(collection(db,"riders"),where("uid","==",me.uid),where("active","==",true)));if(r.empty){await applyRider(box);return;}watchOrders(box,"riderUid",me.uid,"rider");}
async function customerOrder(box){const shops=await getDocs(query(collection(db,"shops"),where("active","==",true)));const f=el("form");f.className="grid";const shop=document.createElement("select");shop.required=true;shop.append(new Option("Choose verified shop",""));shops.forEach(d=>shop.append(new Option(d.data().shopName,d.id)));const shopLabel=el("label","Shop");shopLabel.append(shop);f.append(shopLabel);const productsHost=el("div"),cartHost=el("div");f.append(productsHost,cartHost);const address=input(f,"Delivery address","deliveryAddress"),name=input(f,"Your name","customerName");const submit=el("button","Place order");submit.type="submit";f.append(submit);const status=el("p");box.append(f,status);let items=[];
function showCart(){cartHost.replaceChildren(el("h3","Basket"));items.forEach(i=>cartHost.append(el("p",i.name+" × "+i.quantity+" = ₹"+i.price*i.quantity)));cartHost.append(el("p","Subtotal ₹"+items.reduce((a,i)=>a+i.price*i.quantity,0)));}
shop.onchange=async()=>{items=[];showCart();productsHost.replaceChildren();if(!shop.value)return;try{const p=await getDocs(query(collection(db,"products"),where("shopId","==",shop.value),where("active","==",true)));p.forEach(d=>{const x=d.data(),row=el("div",x.name+" — ₹"+x.price,"item"),b=el("button","Add");b.type="button";b.onclick=()=>{const found=items.find(i=>i.id===d.id);if(found)found.quantity++;else items.push({id:d.id,name:x.name,price:Number(x.price),quantity:1});showCart();};row.append(b);productsHost.append(row);});}catch(e){status.textContent="Could not load products: "+e.code;}};
f.onsubmit=async e=>{e.preventDefault();if(!items.length){status.textContent="Add at least one item.";return;}const chosen=shops.docs.find(d=>d.id===shop.value);if(!chosen)return;submit.disabled=true;try{const sub=items.reduce((a,i)=>a+i.price*i.quantity,0);await addDoc(collection(db,"orders"),{customerUid:me.uid,customerName:name.value.trim(),deliveryAddress:address.value.trim(),shopId:chosen.id,shopName:chosen.data().shopName,merchantUid:chosen.data().ownerUid,items,subtotal:sub,deliveryFee:30,total:sub+30,status:"placed",etaMinutes:null,createdAt:serverTimestamp()});status.textContent="Order sent. Waiting for the shop owner to accept it.";f.reset();items=[];showCart();}catch(err){status.textContent="Order failed: "+err.code;}finally{submit.disabled=false;}};}
async function adminDispatch(box){
  const tabs=el("div",undefined,"actions");
  const views={};
  const makeView=(key,title)=>{const section=el("section",undefined,"admin-view");section.dataset.adminView=key;section.append(el("h3",title));views[key]=section;box.append(section);return section;};
  const overview=makeView("overview","Overview");
  const ordersView=makeView("orders","Order control");
  const ridersView=makeView("riders","Rider control");
  const shopsView=makeView("shops","Restaurant control");
  const applicationsView=makeView("applications","Rider applications");
  const show=(key)=>{Object.entries(views).forEach(([name,view])=>view.hidden=name!==key);tabs.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.adminTab===key)));};
  [["overview","Overview"],["orders","Orders"],["riders","Riders"],["shops","Restaurants"],["applications","Rider applications"]].forEach(([key,label])=>{const b=el("button",label,"secondary");b.type="button";b.dataset.adminTab=key;b.onclick=()=>show(key);tabs.append(b);});
  box.insertBefore(tabs,overview);
  show("overview");
  const [orderSnap,riderSnap,shopSnap,appSnap,riderAppSnap]=await Promise.all([
    getDocs(collection(db,"orders")),getDocs(collection(db,"riders")),getDocs(collection(db,"shops")),
    getDocs(query(collection(db,"shopApplications"),where("status","==","pending"))),
    getDocs(query(collection(db,"riderApplications"),where("status","==","pending")))
  ]);
  const counts=el("div",undefined,"grid");
  const metric=(label,value)=>{const c=el("article",undefined,"application");c.append(el("p",label,"muted"),el("h2",String(value)));counts.append(c);};
  metric("Total orders",orderSnap.size);
  metric("Active riders",riderSnap.docs.filter(d=>d.data().active===true).length);
  metric("Verified restaurants",shopSnap.docs.filter(d=>d.data().active===true).length);
  metric("Pending shop reviews",appSnap.size);
  metric("Pending rider applications",riderAppSnap.size);
  overview.append(counts,el("p","Use the tabs above to review every order, activate or pause riders, and control restaurant visibility.","muted"));
  const statusCounts={};
  orderSnap.forEach(d=>{const s=d.data().status||"unknown";statusCounts[s]=(statusCounts[s]||0)+1;});
  const statusSummary=el("div",undefined,"grid");
  Object.entries(statusCounts).forEach(([s,n])=>{const c=el("article",undefined,"application");c.append(el("strong",s.replaceAll("_"," ").toUpperCase()),el("p",String(n)+" order(s)"));statusSummary.append(c);});
  overview.append(statusSummary);

  const activeRiders=riderSnap.docs.filter(d=>d.data().active===true);
  const renderOrders=()=>{
    ordersView.replaceChildren(el("h3","Order control"));
    if(orderSnap.empty){ordersView.append(el("p","No orders have been placed yet.","muted"));return;}
    const sorted=orderSnap.docs.slice().sort((a,b)=>{const ta=a.data().createdAt?.toMillis?.()||0,tb=b.data().createdAt?.toMillis?.()||0;return tb-ta;});
    sorted.forEach(d=>{
      const x=d.data(),card=el("article",undefined,"application");
      card.append(el("strong","Order "+d.id.slice(0,8)+" · "+String(x.status||"unknown").toUpperCase()));
      card.append(el("p",(x.shopName||"Restaurant")+" · "+(x.customerName||"Customer")+" · "+(x.deliveryAddress||"No address")));
      card.append(el("p",(x.items||[]).map(i=>i.name+" × "+i.quantity).join(", ")+" · Total ₹"+(x.total??"—")));
      card.append(el("p","Customer: "+(x.customerUid||"—")+" · Shop owner: "+(x.merchantUid||"—")+" · Rider: "+(x.riderUid||"Unassigned"),"muted"));
      const controls=el("div",undefined,"actions");
      const riderSelect=document.createElement("select");riderSelect.append(new Option("Assign / change rider",""));
      activeRiders.forEach(r=>riderSelect.append(new Option((r.data().name||r.data().uid||r.id),r.data().uid||r.id)));
      if(x.riderUid)riderSelect.value=x.riderUid;
      const assign=el("button","Save rider");assign.type="button";assign.onclick=async()=>{if(!riderSelect.value){alert("Choose an active rider.");return;}assign.disabled=true;try{await updateDoc(doc(db,"orders",d.id),{riderUid:riderSelect.value, status:x.status==="ready"?"assigned":x.status,assignedAt:serverTimestamp(),etaMinutes:30,updatedAt:serverTimestamp()});x.riderUid=riderSelect.value;x.status=x.status==="ready"?"assigned":x.status;card.querySelector("p:nth-of-type(3)").textContent="Customer: "+(x.customerUid||"—")+" · Shop owner: "+(x.merchantUid||"—")+" · Rider: "+x.riderUid;}catch(e){alert("Rider assignment failed: "+e.code);}finally{assign.disabled=false;}};
      controls.append(riderSelect,assign);
      const statusSelect=document.createElement("select");
      ["placed","accepted","rejected","ready","assigned","picked_up","delivered","cancelled"].forEach(s=>statusSelect.append(new Option(s.replaceAll("_"," "),s)));
      statusSelect.value=x.status||"placed";
      const save=el("button","Update status","secondary");save.type="button";save.onclick=async()=>{save.disabled=true;try{await updateDoc(doc(db,"orders",d.id),{status:statusSelect.value,updatedAt:serverTimestamp()});x.status=statusSelect.value;card.querySelector("strong").textContent="Order "+d.id.slice(0,8)+" · "+x.status.toUpperCase();}catch(e){alert("Status update failed: "+e.code);}finally{save.disabled=false;}};
      controls.append(statusSelect,save);card.append(controls);ordersView.append(card);
    });
  };
  renderOrders();

  ridersView.append(el("p","Activate or pause approved riders. Paused riders cannot be selected for new assignments.","muted"));
  if(riderSnap.empty)ridersView.append(el("p","No approved riders yet.","muted"));
  riderSnap.forEach(d=>{
    const x=d.data(),card=el("article",undefined,"application");
    card.append(el("strong",x.name||x.fullName||"Rider"),el("p",(x.phone||"No phone")+" · "+(x.serviceArea||"Service area not set")));
    card.append(el("p","Account: "+(x.uid||d.id)+" · "+(x.active?"ACTIVE":"PAUSED"),"muted"));
    const toggle=el("button",x.active?"Pause rider":"Activate rider",x.active?"danger":"");toggle.type="button";
    toggle.onclick=async()=>{toggle.disabled=true;try{await updateDoc(doc(db,"riders",d.id),{active:!x.active,updatedAt:serverTimestamp()});x.active=!x.active;toggle.textContent=x.active?"Pause rider":"Activate rider";toggle.className=x.active?"danger":"";card.querySelector("p:nth-of-type(2)").textContent="Account: "+(x.uid||d.id)+" · "+(x.active?"ACTIVE":"PAUSED");}catch(e){alert("Rider update failed: "+e.code);}finally{toggle.disabled=false;}};
    card.append(toggle);ridersView.append(card);
  });

  shopsView.append(el("p","Pause a restaurant to hide it from customers, or reactivate it. Product visibility is changed with the restaurant.","muted"));
  if(shopSnap.empty)shopsView.append(el("p","No verified restaurants yet.","muted"));
  shopSnap.forEach(d=>{
    const x=d.data(),card=el("article",undefined,"application");
    card.append(el("strong",x.shopName||"Restaurant"),el("p",(x.category||"—")+" · "+(x.address||"—")));
    card.append(el("p","Owner: "+(x.ownerName||"—")+" · "+(x.phone||"—")+" · "+(x.active?"LIVE":"PAUSED"),"muted"));
    const toggle=el("button",x.active?"Pause restaurant":"Publish restaurant",x.active?"danger":"");toggle.type="button";
    toggle.onclick=async()=>{toggle.disabled=true;try{const next=!x.active;await updateDoc(doc(db,"shops",d.id),{active:next,updatedAt:serverTimestamp()});const products=await getDocs(query(collection(db,"products"),where("shopId","==",d.id)));await Promise.all(products.docs.map(p=>updateDoc(doc(db,"products",p.id),{active:next,updatedAt:serverTimestamp()})));x.active=next;toggle.textContent=next?"Pause restaurant":"Publish restaurant";toggle.className=next?"danger":"";card.querySelector("p:nth-of-type(2)").textContent="Owner: "+(x.ownerName||"—")+" · "+(x.phone||"—")+" · "+(next?"LIVE":"PAUSED");}catch(e){alert("Restaurant update failed: "+e.code);}finally{toggle.disabled=false;}};
    card.append(toggle);shopsView.append(card);
  });

  const renderRiderApps=()=>{
    applicationsView.replaceChildren(el("h3","Rider applications"));
    if(riderAppSnap.empty){applicationsView.append(el("p","No pending rider applications.","muted"));return;}
    riderAppSnap.forEach(d=>{
      const x=d.data(),card=el("article",undefined,"application");
      card.append(el("strong",x.fullName||"Rider applicant"),el("p",(x.phone||"—")+" · "+(x.serviceArea||"—")));
      const approve=el("button","Approve rider"),reject=el("button","Reject application","danger");
      approve.onclick=async()=>{approve.disabled=true;try{await addDoc(collection(db,"riders"),{uid:x.ownerUid,name:x.fullName,phone:x.phone,serviceArea:x.serviceArea,active:true,createdAt:serverTimestamp()});await updateDoc(doc(db,"riderApplications",d.id),{status:"approved",reviewedAt:serverTimestamp()});card.remove();}catch(e){alert("Approval failed: "+e.code);approve.disabled=false;}};
      reject.onclick=async()=>{reject.disabled=true;try{await updateDoc(doc(db,"riderApplications",d.id),{status:"rejected",reviewedAt:serverTimestamp()});card.remove();}catch(e){alert("Rejection failed: "+e.code);reject.disabled=false;}};
      card.append(approve,reject);applicationsView.append(card);
    });
  };
  renderRiderApps();
}
function watchCustomerOrders(host){const q=query(collection(db,"orders"),where("customerUid","==",me.uid));unsub.push(onSnapshot(q,s=>{let old=$("myOrderList");if(!old){old=el("div");old.id="myOrderList";host.append(old);}old.replaceChildren(el("h3","Your orders"));if(s.empty)old.append(el("p","No orders placed yet.","muted"));s.forEach(d=>{const x=d.data(),card=el("article",undefined,"application");card.append(el("strong","Order "+d.id.slice(0,8)+" · "+x.status),el("p",x.shopName+" · "+x.deliveryAddress),el("p","Total ₹"+x.total),el("p",x.status==="placed"?"Waiting for shop confirmation":x.status==="accepted"?"Shop accepted your order; preparation is underway":x.status==="ready"?"Food is ready; waiting for rider assignment":x.status==="assigned"?"Rider assigned; delivery estimate is about 30 minutes":x.status==="picked_up"?"Rider has picked up your order":x.status==="delivered"?"Delivered":x.status==="rejected"?"Shop declined this order":"Status updated","muted"));host.append(card);});},e=>host.append(el("p","Order tracking error: "+e.code,"muted"))));}
async function init(user){stopAll();const shop=panel("shopDashboard","Shop owner","Incoming orders and preparation status."),rider=panel("riderDashboard","Rider","Apply to deliver or manage assigned deliveries."),customer=panel("customerOrders","Order food","Place an order from a verified local shop.");if(!user){shop.append(el("p","Sign in to manage your shop.","muted"));rider.append(el("p","Sign in to apply as a rider.","muted"));customer.append(el("p","Sign in to place an order.","muted"));return;}await Promise.all([renderShop(shop),renderRider(rider),customerOrder(customer)]);watchCustomerOrders(customer);const token=await user.getIdTokenResult(true);admin=token.claims.admin===true;if(admin){const box=panel("dispatchAdmin","Vision Developers — Dispatch","Approve riders and assign ready orders.");await adminDispatch(box);}}
onAuthStateChanged(auth,u=>{me=u;init(u).then(()=>selectRole(activeRole)).catch(e=>console.error("SarniGo operations:",e));});
window.addEventListener("sarnigo:refresh",()=>{if(me&&!refreshing)init(me).then(()=>selectRole(activeRole)).catch(e=>console.error("SarniGo refresh:",e));});

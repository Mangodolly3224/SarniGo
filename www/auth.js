import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, orderBy, doc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
let currentUser = null;
let isAdmin = false;
let draftItems = [];
let busy = false;

const errorText = {
  "auth/invalid-credential":"Email or password is incorrect.",
  "auth/email-already-in-use":"This account already exists. Please sign in.",
  "auth/weak-password":"Use a stronger password (at least 6 characters).",
  "auth/too-many-requests":"Too many attempts. Please wait and try again.",
  "auth/network-request-failed":"Network error. Check your connection.",
  "permission-denied":"Permission denied. The database security rules may not be published yet."
};
function message(id, text) { $(id).textContent = text; }
function setBusy(value) {
  busy = value;
  document.querySelectorAll("button").forEach(button => button.disabled = value);
}
function showError(id, error) {
  message(id, errorText[error.code] || "Something went wrong: " + (error.code || error.message || "unknown error"));
}
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

$("authForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  setBusy(true);
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
    $("password").value = "";
  } catch (error) { showError("authStatus", error); }
  finally { setBusy(false); }
});
$("register").addEventListener("click", async () => {
  if (busy || !$("authForm").reportValidity()) return;
  setBusy(true);
  try {
    await createUserWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
    $("password").value = "";
  } catch (error) { showError("authStatus", error); }
  finally { setBusy(false); }
});
$("reset").addEventListener("click", async () => {
  if (busy || !$("email").reportValidity()) return;
  setBusy(true);
  try {
    await sendPasswordResetEmail(auth, $("email").value.trim());
    message("authStatus", "If the account exists, password-reset instructions have been sent.");
  } catch (error) { showError("authStatus", error); }
  finally { setBusy(false); }
});
$("logout").addEventListener("click", () => signOut(auth));

function renderDraftItems() {
  const host = $("draftItems");
  host.replaceChildren();
  if (!draftItems.length) { host.append(node("p", "No items added yet.", "muted")); return; }
  draftItems.forEach((item, index) => {
    const row = node("div", undefined, "item");
    row.append(node("strong", item.name + " — ₹" + item.price));
    row.append(node("span", " · " + (item.category || "Uncategorised") + (item.description ? " · " + item.description : ""), "muted"));
    const remove = node("button", "Remove", "secondary");
    remove.type = "button";
    remove.addEventListener("click", () => { draftItems.splice(index, 1); renderDraftItems(); });
    row.append(remove);
    host.append(row);
  });
}
$("addItem").addEventListener("click", () => {
  const name = $("itemName").value.trim();
  const price = Number($("itemPrice").value);
  if (!name || $("itemPrice").value === "" || !Number.isFinite(price) || price < 0 || price > 1000000) {
    message("submitStatus", "Enter an item name and a valid price before adding it.");
    return;
  }
  if (draftItems.length >= 30) { message("submitStatus", "You can add up to 30 items per submission."); return; }
  draftItems.push({ name, price, category: $("itemCategory").value.trim(), description: $("itemDescription").value.trim() });
  ["itemName","itemPrice","itemCategory","itemDescription"].forEach(id => $(id).value = "");
  message("submitStatus", "");
  renderDraftItems();
});
$("shopForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  if (!currentUser) { message("submitStatus", "Please create an account or sign in first."); return; }
  if (!$("shopForm").reportValidity()) return;
  setBusy(true);
  try {
    const payload = {
      ownerUid: currentUser.uid,
      shopName: $("shopName").value.trim(),
      ownerName: $("ownerName").value.trim(),
      phone: $("shopPhone").value.trim(),
      email: currentUser.email || "",
      category: $("category").value,
      address: $("address").value.trim(),
      description: $("description").value.trim(),
      items: draftItems,
      status: "pending",
      createdAt: serverTimestamp()
    };
    await addDoc(collection(db, "shopApplications"), payload);
    $("shopForm").reset();
    draftItems = [];
    renderDraftItems();
    message("submitStatus", "Application submitted. It is private until Vision Developers reviews it.");
  } catch (error) { showError("submitStatus", error); }
  finally { setBusy(false); }
});

async function loadDirectory() {
  const host = $("directory");
  try {
    const snap = await getDocs(query(collection(db, "shops"), where("active", "==", true)));
    const productSnap = await getDocs(query(collection(db, "products"), where("active", "==", true)));
    const productsByShop = new Map();
    productSnap.forEach(productDoc => {
      const product = productDoc.data();
      const list = productsByShop.get(product.shopId) || [];
      list.push(product);
      productsByShop.set(product.shopId, list);
    });
    host.replaceChildren();
    if (snap.empty) {
      host.append(node("p", "No verified shops listed yet. Be the first to list your shop.", "muted"));
      message("directoryStatus", "0 verified shops");
      return;
    }
    const shops = snap.docs.slice().sort((a, b) => String(a.data().shopName || "").localeCompare(String(b.data().shopName || "")));
    shops.forEach(shopDoc => {
      const shop = shopDoc.data();
      const card = node("article", undefined, "shop");
      card.append(node("h3", shop.shopName));
      card.append(node("p", shop.category + " · " + shop.address, "muted"));
      if (shop.description) card.append(node("p", shop.description));
      const contact = node("p", "Contact: " + shop.phone);
      card.append(contact);
      const products = productsByShop.get(shopDoc.id) || [];
      if (products.length) {
        card.append(node("h4", "Verified items"));
        products.forEach(product => card.append(node("p", product.name + " — ₹" + product.price, "item")));
      } else {
        card.append(node("p", "Shop verified · Items awaiting listing", "muted"));
      }
      if (isAdmin) {
        const remove = node("button", "Delete duplicate listing", "danger");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          if (busy) return;
          if (!confirm("Permanently delete this shop listing and its products? This cannot be undone.")) return;
          setBusy(true);
          try {
            const linked = await getDocs(query(collection(db, "products"), where("shopId", "==", shopDoc.id)));
            const batch = writeBatch(db);
            linked.forEach(productDoc => batch.delete(productDoc.ref));
            batch.delete(doc(db, "shops", shopDoc.id));
            await batch.commit();
            message("directoryStatus", "Shop listing and " + linked.size + " linked product(s) deleted.");
            await loadDirectory();
          } catch (error) { showError("directoryStatus", error); }
          finally { setBusy(false); }
        });
        card.append(remove);
      }
      host.append(card);
    });
    message("directoryStatus", snap.size + " verified shop(s)");
  } catch (error) {
    host.replaceChildren(node("p", "Shop directory is temporarily unavailable.", "muted"));
    showError("directoryStatus", error);
  }
}

function renderApplication(appDoc) {
  const data = appDoc.data();
  const card = node("article", undefined, "application");
  card.append(node("h3", data.shopName || "Shop application"));
  card.append(node("p", "Owner: " + (data.ownerName || "—") + " · Phone: " + (data.phone || "—")));
  card.append(node("p", (data.category || "—") + " · " + (data.address || "—")));
  if (data.description) card.append(node("p", data.description));
  card.append(node("p", "Status: " + (data.status || "pending"), "pill"));
  card.append(node("h4", "Submitted items — select only the items you have verified"));
  const selected = [];
  (Array.isArray(data.items) ? data.items : []).forEach((item, index) => {
    const label = node("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = true;
    checkbox.style.width = "auto";
    checkbox.style.minHeight = "auto";
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selected[index] = item;
      else selected[index] = null;
    });
    selected[index] = item;
    label.append(checkbox, document.createTextNode(" " + item.name + " — ₹" + item.price + " (" + (item.category || "uncategorised") + ")"));
    card.append(label);
  });
  if (!data.items?.length) card.append(node("p", "No items were submitted. You can verify the shop now and approve items later by asking the owner to submit an updated listing.", "muted"));
  const actions = node("div", undefined, "actions");
  const approve = node("button", "Verify shop & publish selected items");
  approve.type = "button";
  approve.addEventListener("click", async () => {
    if (busy) return;
    const verifiedItems = selected.filter(Boolean);
    if (data.items?.length && !verifiedItems.length) {
      message("adminStatus", "Select at least one item, or ask the owner to submit a shop-only application.");
      return;
    }
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const shopRef = doc(db, "shops", appDoc.id);
      batch.set(shopRef, {
        shopName: data.shopName, ownerName: data.ownerName, phone: data.phone,
        email: data.email || "", category: data.category, address: data.address,
        description: data.description || "", ownerUid: data.ownerUid,
        active: true, verifiedAt: serverTimestamp()
      });
      verifiedItems.forEach((item, index) => {
        const productRef = doc(db, "products", appDoc.id + "_" + index);
        batch.set(productRef, {
          shopId: appDoc.id, shopName: data.shopName, name: item.name,
          price: item.price, category: item.category || "", description: item.description || "",
          active: true, verifiedAt: serverTimestamp()
        });
      });
      batch.update(doc(db, "shopApplications", appDoc.id), {
        status: "approved", reviewedAt: serverTimestamp(),
        approvedItemCount: verifiedItems.length
      });
      await batch.commit();
      message("adminStatus", "Shop approved and published. " + verifiedItems.length + " item(s) published.");
      await loadApplications();
      await loadDirectory();
    } catch (error) { showError("adminStatus", error); }
    finally { setBusy(false); }
  });
  const reject = node("button", "Reject application", "danger");
  reject.type = "button";
  reject.addEventListener("click", async () => {
    if (busy) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "shopApplications", appDoc.id), { status: "rejected", reviewedAt: serverTimestamp() });
      await batch.commit();
      message("adminStatus", "Application rejected.");
      await loadApplications();
    } catch (error) { showError("adminStatus", error); }
    finally { setBusy(false); }
  });
  actions.append(approve, reject);
  card.append(actions);
  return card;
}

async function loadApplications() {
  const host = $("applications");
  try {
    const snap = await getDocs(query(collection(db, "shopApplications"), orderBy("createdAt", "desc")));
    host.replaceChildren();
    if (snap.empty) { host.append(node("p", "No shop applications yet.", "muted")); return; }
    snap.forEach(appDoc => host.append(renderApplication(appDoc)));
  } catch (error) { showError("adminStatus", error); }
}

async function refreshAccess(user) {
  isAdmin = false;
  $("adminPanel").hidden = true;
  if (!user) return;
  try {
    const token = await user.getIdTokenResult(true);
    isAdmin = token.claims.admin === true;
    if (isAdmin) {
      $("adminPanel").hidden = false;
      message("adminStatus", "Administrator access verified.");
      await loadApplications();
    }
  } catch (error) { showError("authStatus", error); }
}

onAuthStateChanged(auth, async user => {
  currentUser = user;
  $("authForm").hidden = !!user;
  $("logout").hidden = !user;
  message("authStatus", user ? "Signed in as " + (user.email || "account") : "Sign in to submit a shop listing.");
  await refreshAccess(user);
});
await loadDirectory();

window.addEventListener("sarnigo:refresh", async () => { await loadDirectory(); if (isAdmin) await loadApplications(); });

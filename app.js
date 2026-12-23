// 1) Create a Firebase project, enable Email/Password Authentication and Firestore.
// 2) Paste your Firebase web app config below.
// 3) Put the admin account's Firebase Auth UID in firestore.rules (ADMIN_UID_HERE).
// Firebase web app configuration
const firebaseConfig = {
  apiKey: "AIzaSyCYdtu1CLH7MU6Z81NQVVbqVPl6bGVQEMI",
  authDomain: "koolath-family-pravasi-kuri.firebaseapp.com",
  projectId: "koolath-family-pravasi-kuri",
  storageBucket: "koolath-family-pravasi-kuri.firebasestorage.app",
  messagingSenderId: "439357379022",
  appId: "1:439357379022:web:6befc6e11025fb46471b9f",
  measurementId: "G-PXW4ZSMPBF"
};
const configured = !Object.values(firebaseConfig).some(v => String(v).includes("YOUR_"));
const $ = id => document.getElementById(id);
const today = new Date().toISOString().slice(0,10);
$("month").value = new Date().toISOString().slice(0,7);
$("payDate").value = today;
let auth, db, currentUser, isAdmin=false, myMemberId=null, members=[], payments=[], settings={}, loans=[], userProfile={};
const money = n => `${$("currency").value} ${Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:2})}`;
function animateMetric(el,target,format){
 if(!el)return;const end=Number(target)||0,start=Number(el.dataset.metricValue||0),begin=performance.now(),duration=1050;
 el.dataset.metricValue=String(end);el.classList.remove("metric-pop");void el.offsetWidth;el.classList.add("metric-pop");
 const tick=now=>{const t=Math.min(1,(now-begin)/duration),ease=1-Math.pow(1-t,3),value=start+(end-start)*ease;el.textContent=format(value);if(t<1)requestAnimationFrame(tick);};
 requestAnimationFrame(tick);
}
function enterPage(el){
 el.classList.remove("page-enter");void el.offsetWidth;el.classList.add("page-enter");
}
function msg(t){$("authMsg").textContent=t}
if(configured){
 firebase.initializeApp(firebaseConfig); auth=firebase.auth(); db=firebase.firestore();
 auth.onAuthStateChanged(async user=>{
  currentUser=user;
  if(!user){$("app").classList.add("hidden");$("login").classList.remove("hidden");$("logoutBtn").style.display="none";return;}
  $("logoutBtn").style.display="inline-block";$("login").classList.add("hidden");
  try{
   if(!user.emailVerified && user.uid!=="hiEotJCCBCNAS8rKuMLKS0AnMwF3"){await auth.signOut();msg("Please verify your email using the link sent to your inbox, then sign in again.");return;}
   let u=await db.collection("users").doc(user.uid).get();
   if(!u.exists){
    const matches=await db.collection("members").where("email","==",user.email.toLowerCase()).where("active","==",true).get();
    if(matches.size!==1){await auth.signOut();msg(matches.empty?"This email is not registered by the admin. Ask the admin to add your email first.":"More than one member uses this email. Ask the admin to correct the member records.");return;}
    const memberDoc=matches.docs[0];
    await db.collection("users").doc(user.uid).set({role:"member",active:true,memberId:memberDoc.id,email:user.email.toLowerCase(),createdAt:firebase.firestore.FieldValue.serverTimestamp()});
    u=await db.collection("users").doc(user.uid).get();
   }
   if(!u.exists || !u.data().active){await auth.signOut();msg("This account is not activated. Ask the administrator.");return;}
   userProfile=u.data(); isAdmin=u.data().role==="admin"; myMemberId=u.data().memberId||null;
   $("memberArea").classList.toggle("hidden",isAdmin);document.querySelectorAll(".bottom-nav [data-jump=loanTable],.bottom-nav [data-jump=historyTable]").forEach(btn=>btn.classList.toggle("hidden",!isAdmin));
   $("adminArea").classList.toggle("hidden",!isAdmin);
   $("adminTab").classList.toggle("hidden",!isAdmin);$("historyTab").classList.toggle("hidden",!isAdmin);
   $("app").classList.remove("hidden");$("login").classList.add("hidden");$("setupNotice").classList.add("hidden");
   subscribe();
  }catch(e){$("login").classList.remove("hidden");msg(e.message);}
 });
}else{msg("Firebase setup is not complete. See README.txt.");}
$("loginBtn").onclick=async()=>{if(!configured)return msg("Configure Firebase first.");try{await auth.signInWithEmailAndPassword($("email").value.trim(),$("password").value);msg("Signing in...");}catch(e){msg(e.message);}};
$("registerBtn").onclick=async()=>{
 if(!configured)return msg("Configure Firebase first.");
 const email=$("email").value.trim().toLowerCase(), password=$("password").value;
 if(!email||!password)return msg("Enter your registered email and choose a password.");
 if(password.length<6)return msg("Password must be at least 6 characters.");
 try{const cred=await auth.createUserWithEmailAndPassword(email,password);await cred.user.sendEmailVerification();await auth.signOut();msg("Account created. Check your email and verify it, then sign in. Your email must already be added by the admin.");}
 catch(e){msg(e.message);}
};
$("logoutBtn").onclick=()=>auth.signOut();
function subscribe(){
 db.collection("members").where("active","==",true).onSnapshot(s=>{members=s.docs.map(d=>({id:d.id,...d.data()}));render();});
 db.collection("payments").onSnapshot(s=>{payments=s.docs.map(d=>({id:d.id,...d.data()}));render();});
 db.collection("monthlySettings").onSnapshot(s=>{settings={};s.docs.forEach(d=>settings[d.id]=d.data());render();});
 db.collection("loans").onSnapshot(s=>{loans=s.docs.map(d=>({id:d.id,...d.data()}));render();});
 db.collection("users").doc(currentUser.uid).onSnapshot(s=>{if(s.exists){userProfile=s.data();myMemberId=userProfile.memberId||null;renderExpectedDate();}});
}
function monthPayments(){return payments.filter(p=>p.month===$("month").value);}
function allMonths(){return [...new Set([...Object.keys(settings),...payments.map(p=>p.month).filter(Boolean)])].sort();}
function paidFor(memberId, month){return payments.filter(p=>p.memberId===memberId&&p.month===month).reduce((a,p)=>a+Number(p.amount||0),0);}
function render(){
 const month=$("month").value, mps=monthPayments(), setting=settings[month]||{}, amount=Number(setting.amount||0);
 const total=mps.reduce((a,p)=>a+Number(p.amount||0),0), expected=members.length*amount;
 animateMetric($("memberCount"),members.length,v=>Math.round(v).toLocaleString("en-IN"));animateMetric($("expected"),allMonths().reduce((sum,mo)=>sum+Number(settings[mo]?.amount||0)*members.length,0),money);
 animateMetric($("received"),payments.reduce((a,p)=>a+Number(p.amount||0),0),money);animateMetric($("outstanding"),Math.max(0,allMonths().reduce((sum,mo)=>sum+Number(settings[mo]?.amount||0)*members.length,0)-payments.reduce((a,p)=>a+Number(p.amount||0),0)),money);
 animateMetric($("monthExpected"),expected,money);animateMetric($("monthReceived"),total,money);animateMetric($("monthOutstanding"),Math.max(0,expected-total),money);animateMetric($("monthMemberCount"),members.length,v=>Math.round(v).toLocaleString("en-IN"));
 $("monthlyAmount").value=amount||"";renderExpectedDate();
 $("members").innerHTML=members.length?`<div class="table-scroll"><table><thead><tr><th>Member</th><th>Contact</th><th>Email</th><th></th></tr></thead><tbody>${members.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.contact||"—")}</td><td>${esc(m.email||"—")}</td><td>${isAdmin?`<button class="danger" onclick="removeMember('${m.id}')">Deactivate</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:"<p class='muted'>No active members yet.</p>";
 const options=members.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join("");$("payMember").innerHTML=options;$("loanMember").innerHTML=options;const payMonth=$("payMonth"),payYear=$("payYear"),availableMonths=allMonths(),currentMonth=$("month").value||new Date().toISOString().slice(0,7),currentYear=currentMonth.slice(0,4),currentMonthNumber=currentMonth.slice(5,7),existingYears=availableMonths.map(mo=>Number(mo.slice(0,4))).filter(Number.isFinite),yearStart=Math.min(2000,...existingYears,Number(currentYear)),yearEnd=Math.max(new Date().getFullYear()+50,...existingYears,Number(currentYear)),yearOptions=Array.from({length:yearEnd-yearStart+1},(_,i)=>String(yearStart+i));payYear.innerHTML=yearOptions.map(y=>`<option value="${y}">${y}</option>`).join("");payYear.value=yearOptions.includes(currentYear)?currentYear:String(new Date().getFullYear());const monthNames=["January","February","March","April","May","June","July","August","September","October","November","December"];payMonth.innerHTML=monthNames.map((name,i)=>`<option value="${String(i+1).padStart(2,"0")}">${name}</option>`).join("");payMonth.value=currentMonthNumber||String(new Date().getMonth()+1).padStart(2,"0");
 const holder=$("cashHolderMember");if(holder){const selected=setting.cashHolderMemberId||"";holder.innerHTML=`<option value="">Select cash holder account</option>`+members.map(m=>`<option value="${m.id}" ${m.id===selected?"selected":""}>${esc(m.name)}</option>`).join("");}
 $("statusTable").innerHTML=members.length?`<div class="member-card-list">${members.map((m,i)=>{let paid=paidFor(m.id,month),due=Math.max(0,amount-paid),d=(m.expectedPaymentDates||{})[month]||"—",pct=amount>0?Math.min(100,paid/amount*100):0,initials=String(m.name||"M").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase();return `<article class="member-card member-tone-${i%4}"><div class="member-avatar">${esc(initials)}</div><div class="member-details"><strong>${esc(m.name)}</strong><span>Paid: <b>${money(paid)}</b></span><span>Pending: <b>${money(due)}</b></span><small>Expected: ${esc(d)}</small></div><div class="member-ring" style="--pct:${pct*3.6}deg"><div><b>${Math.round(pct)}%</b></div></div></article>`}).join("")}</div>`:"<div class='empty-state'>No active members yet.</div>";
 $("historyTable").innerHTML=payments.length?`<div class="table-scroll"><table><thead><tr><th>Date</th><th>Member</th><th>Month</th><th>Amount</th><th>Note</th>${isAdmin?"<th>Actions</th>":""}</tr></thead><tbody>${payments.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(p=>`<tr><td>${esc(p.date||"")}</td><td>${esc(members.find(m=>m.id===p.memberId)?.name||p.memberName||"Former member")}</td><td>${esc(p.month||"")}</td><td>${money(p.amount)}</td><td>${esc(p.note||"")}</td>${isAdmin?`<td><button class="secondary" onclick="editPayment('${p.id}')">Edit</button> <button class="danger" onclick="deletePayment('${p.id}')">Delete</button></td>`:""}</tr>`).join("")}</tbody></table></div>`:"<p class='muted'>No payments recorded yet.</p>";
 renderLifetimeDashboard();renderLoans();
}
function renderLifetimeDashboard(){
 const months=allMonths(), totalExpected=months.reduce((sum,mo)=>sum+Number(settings[mo]?.amount||0)*members.length,0), totalReceived=payments.reduce((sum,p)=>sum+Number(p.amount||0),0), totalLoans=loans.reduce((sum,l)=>sum+Number(l.amount||0),0), totalRepaid=loans.reduce((sum,l)=>sum+Number(l.repaidAmount||0),0), totalLoanBalance=Math.max(0,totalLoans-totalRepaid), cashOnHand=totalReceived-totalLoans+totalRepaid;
 const holderId=(settings[$("month").value]||{}).cashHolderMemberId||"",holder=members.find(m=>m.id===holderId),status=$("cashHolderStatus");
 status.innerHTML=holder?`<div><span class="dot"></span> CURRENT CASH HOLDER<br><strong>${esc(holder.name)}</strong></div><strong>${money(cashOnHand)}</strong>`:`<div><span class="dot"></span> CASH HOLDER NOT SELECTED</div><strong>${money(cashOnHand)}</strong>`;
 const el=$("lifetimeDashboard");el.innerHTML=`<div class="grid lifetime-grid"><div class="stat"><small>Total Loans Given</small><strong>${money(totalLoans)}</strong></div><div class="stat"><small>Loan Repayment Pending</small><strong>${money(totalLoanBalance)}</strong></div><div class="stat"><small>Estimated Cash Balance</small><strong>${money(cashOnHand)}</strong></div></div><h3>Member-wise lifetime contribution</h3><div class="table-scroll"><table><thead><tr><th>Member</th><th>Total paid</th><th>Expected*</th><th>Balance*</th></tr></thead><tbody>${members.map(m=>{let paid=payments.filter(p=>p.memberId===m.id).reduce((a,p)=>a+Number(p.amount||0),0),exp=months.reduce((a,mo)=>a+Number(settings[mo]?.amount||0),0);return `<tr><td>${esc(m.name)}</td><td>${money(paid)}</td><td>${money(exp)}</td><td>${money(Math.max(0,exp-paid))}</td></tr>`}).join("")}</tbody></table></div><h3>Monthly collection history</h3><div class="month-list" id="monthlyLedger">${months.map(mo=>{let got=payments.filter(p=>p.month===mo).reduce((a,p)=>a+Number(p.amount||0),0),ex=Number(settings[mo]?.amount||0)*members.length;const pct=ex>0?Math.min(100,got/ex*100):0;return `<div class="month-row"><strong>${esc(mo)}</strong><span>${got>=ex&&ex>0?'✓ Collected':'◷ Collection'}</span><span class="month-total"><b>${money(got)}</b><br><small class="muted">Expected ${money(ex)} · Pending ${money(Math.max(0,ex-got))}</small></span><div class="month-progress"><span style="--progress:${pct}%"></span></div></div>`}).join("")||"<p class='muted'>No monthly data yet.</p>"}</div><p class="section-note">*Expected and pending totals are estimates based on the currently active member count and saved monthly contribution amounts.</p>`;
}
$("downloadReport").onclick=()=>{
 if(!isAdmin)return alert("Admin access required.");
 const rows=[["Date","Member","Month","Amount (INR)","Note"]];
 payments.slice().sort((x,y)=>(x.date||"").localeCompare(y.date||"")).forEach(p=>{
  const name=members.find(m=>m.id===p.memberId)?.name||p.memberName||"Former member";
  rows.push([p.date||"",name,p.month||"",Number(p.amount||0),p.note||""]);
 });
 const csv=rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download="koolath-pravasi-kuri-payment-report.csv";
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function renderLoans(){
 const area=$("loanTable");if(!area)return;
 area.innerHTML=loans.length?`<div class="table-scroll"><table><thead><tr><th>Member</th><th>Loan</th><th>Given date</th><th>Repayment due</th><th>Repaid</th><th>Balance</th><th>Status</th><th></th></tr></thead><tbody>${loans.slice().sort((a,b)=>(a.dueDate||"").localeCompare(b.dueDate||"")).map(l=>`<tr><td>${esc(members.find(m=>m.id===l.memberId)?.name||l.memberName||"Former member")}</td><td>${money(l.amount)}</td><td>${esc(l.givenDate||"—")}</td><td>${esc(l.dueDate||"—")}</td><td>${money(l.repaidAmount||0)}</td><td>${money(loanOutstanding(l))}</td><td>${loanOutstanding(l)>0?"Pending":"Repaid"}</td><td>${isAdmin&&loanOutstanding(l)>0?`<button class="secondary" onclick="repayLoan('${l.id}')">Record repayment</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:"<p class='muted'>No loans recorded yet.</p>";
}
window.repayLoan=async id=>{if(!isAdmin)return;const l=loans.find(x=>x.id===id);if(!l)return;const raw=prompt("Repayment amount:");if(raw===null)return;const n=Number(raw);if(!(n>0)||n>loanOutstanding(l))return alert("Enter an amount up to the outstanding loan balance.");await db.collection("loans").doc(id).update({repaidAmount:Number(l.repaidAmount||0)+n,lastRepaymentDate:new Date().toISOString().slice(0,10)});};
function renderExpectedDate(){
 const member=members.find(m=>m.id===myMemberId);
 const value=member?(member.expectedPaymentDates||{})[$("month").value]||"": "";
 $("expectedPaymentDate").value=value;
 $("expectedDateMsg").textContent=member?"You can update your expected date for the selected month.":"Your member account is not linked to a member record yet. Ask the admin to link your account.";
 $("saveExpectedDate").disabled=!member;
}
$("saveExpectedDate").onclick=async()=>{
 const member=members.find(m=>m.id===myMemberId), value=$("expectedPaymentDate").value, month=$("month").value;
 if(!member)return alert("Ask the admin to link your login to your member record.");
 if(value && (!value.startsWith(month+"-") || Number(value.slice(-2))<5 || Number(value.slice(-2))>15))return alert("Choose a date from the 5th to the 15th of the selected month.");
 await db.collection("members").doc(member.id).update({["expectedPaymentDates."+month]:value||firebase.firestore.FieldValue.delete()});
 $("expectedDateMsg").textContent=value?"Expected payment date saved.":"Expected date cleared; two-day reminders will apply.";
};
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("shareGroupReminder").onclick=()=>{
 if(!isAdmin)return alert("Admin access required.");
 const month=$("month").value, setting=settings[month]||{}, amount=Number(setting.amount||0), mps=monthPayments();
 if(!members.length)return alert("No active members found.");
 const rows=members.map(m=>{const paid=mps.filter(p=>p.memberId===m.id).reduce((a,p)=>a+Number(p.amount||0),0);const due=Math.max(0,amount-paid);return {name:m.name,paid,due};});
 const pending=rows.filter(r=>r.due>0);
 const totalDue=pending.reduce((a,r)=>a+r.due,0);
 const lines=["📢 *KOOLATH FAMILY PRAVASI KURI – PAYMENT REMINDER*","",`Month: ${month}`,`Monthly contribution: ${money(amount)}`,"","*Pending payments:*",...(pending.length?pending.map(r=>`• ${r.name}: Paid ${money(r.paid)} | Balance ${money(r.due)}`):["All active members are fully paid. 🎉"]),"",`Total outstanding: ${money(totalDue)}`,"", "പണമടച്ചവർ ഈ സന്ദേശം അവഗണിക്കുക.","— Kuri Admin"];
 const url="https://wa.me/?text="+encodeURIComponent(lines.join("\n"));
 window.open(url,"_blank","noopener");
 $("groupReminderMsg").textContent="WhatsApp തുറന്നു. Share/recipient list-ൽ FAMILY MEMBERS PRAVACY ഗ്രൂപ്പ് തിരഞ്ഞെടുക്കുക; സന്ദേശം പരിശോധിച്ച് Send അമർത്തുക.";
};
$("saveAmount").onclick=async()=>{if(!isAdmin)return;let v=Number($("monthlyAmount").value);if(v<0||!Number.isFinite(v))return alert("Enter a valid amount.");await db.collection("monthlySettings").doc($("month").value).set({amount:v,updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:currentUser.uid},{merge:true});};
$("saveCashHolder").onclick=async()=>{if(!isAdmin)return;const memberId=$("cashHolderMember").value;if(!memberId)return alert("Select the member account currently holding the cash.");await db.collection("monthlySettings").doc($("month").value).set({cashHolderMemberId:memberId,cashHolderUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),cashHolderUpdatedBy:currentUser.uid},{merge:true});alert("Cash holding account saved.");};
$("addMember").onclick=async()=>{if(!isAdmin)return;let name=$("memberName").value.trim(),email=$("memberEmail").value.trim().toLowerCase();if(!name)return alert("Enter a member name.");if(!email||!email.includes("@"))return alert("Enter the member's email address. They will use this email to create their own account.");const duplicate=members.some(m=>(m.email||"").toLowerCase()===email);if(duplicate)return alert("This email is already assigned to an active member.");await db.collection("members").add({name,email,contact:$("memberContact").value.trim(),whatsappOptIn:$("whatsappOptIn").checked,active:true,createdAt:firebase.firestore.FieldValue.serverTimestamp()});$("memberName").value="";$("memberEmail").value="";$("memberContact").value="";$("whatsappOptIn").checked=false;};
window.removeMember=async id=>{if(!isAdmin||!confirm("Deactivate this member? Historical payments will be kept."))return;await db.collection("members").doc(id).update({active:false,removedAt:firebase.firestore.FieldValue.serverTimestamp()});};
window.editPayment=async id=>{if(!isAdmin)return;const p=payments.find(x=>x.id===id);if(!p)return;const amountRaw=prompt("Edit payment amount:",String(p.amount));if(amountRaw===null)return;const amount=Number(amountRaw);if(!(amount>0))return alert("Enter a valid amount.");const date=prompt("Edit payment date (YYYY-MM-DD):",p.date||"");if(date===null)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return alert("Use YYYY-MM-DD for the date.");const note=prompt("Edit note:",p.note||"");if(note===null)return;await db.collection("payments").doc(id).update({amount,date,note,updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:currentUser.uid});};
window.deletePayment=async id=>{if(!isAdmin)return;const p=payments.find(x=>x.id===id);if(!p)return;if(!confirm(`Delete payment ${money(p.amount)} for ${p.memberName||"this member"}? This will change totals.`))return;await db.collection("payments").doc(id).delete();};
$("addPayment").onclick=async()=>{if(!isAdmin)return;let member=members.find(m=>m.id===$("payMember").value),amount=Number($("payAmount").value),paymentYear=$("payYear").value,paymentMonth=$("payMonth").value;if(!member||amount<=0||!$("payDate").value||!paymentYear||!paymentMonth)return alert("Select member, payment year, month, amount and date.");const paymentPeriod=`${paymentYear}-${paymentMonth}`;await db.collection("payments").add({memberId:member.id,memberName:member.name,amount,date:$("payDate").value,month:paymentPeriod,note:$("payNote").value.trim(),createdAt:firebase.firestore.FieldValue.serverTimestamp(),createdBy:currentUser.uid});$("payAmount").value="";$("payNote").value="";};
$("addLoan").onclick=async()=>{if(!isAdmin)return;const m=members.find(x=>x.id===$("loanMember").value),amount=Number($("loanAmount").value),givenDate=$("loanGivenDate").value,dueDate=$("loanDueDate").value;if(!m||!(amount>0)||!givenDate||!dueDate)return alert("Select member, loan amount, given date and repayment due date.");if(dueDate<givenDate)return alert("Repayment date cannot be before loan date.");await db.collection("loans").add({memberId:m.id,memberName:m.name,amount,repaidAmount:0,givenDate,dueDate,note:$("loanNote").value.trim(),createdAt:firebase.firestore.FieldValue.serverTimestamp(),createdBy:currentUser.uid});$("loanAmount").value="";$("loanNote").value="";};
$("month").onchange=render;$("currency").onchange=render;
$("adminTab").onclick=()=>{$("statisticsPage").classList.remove("hidden");$("managementPage").classList.add("hidden");$("adminTab").classList.add("active");$("historyTab").classList.remove("active");enterPage($("statisticsPage"));};
$("historyTab").onclick=()=>{if(!isAdmin)return alert("Admin access required.");$("statisticsPage").classList.add("hidden");$("managementPage").classList.remove("hidden");$("adminTab").classList.remove("active");$("historyTab").classList.add("active");enterPage($("managementPage"));};
window.addEventListener("load",()=>{const splash=$("kuriSplash");if(splash){setTimeout(()=>{splash.classList.add("splash-hide");setTimeout(()=>splash.remove(),700);},1250);}});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));


function navigateBottomNav(key){
 const management=key==="loanTable"||key==="historyTable";
 if(management&&!isAdmin){alert("Please sign in with the administrator account to view this section.");return;}
 const page=management?$("managementPage"):$("statisticsPage");
 const other=management?$("statisticsPage"):$("managementPage");
 page.classList.remove("hidden");
 other.classList.add("hidden");
 $("adminTab").classList.toggle("active",!management);
 $("historyTab").classList.toggle("active",management);
 enterPage(page);
 const target=$(key==="lifetimeDashboard"?"monthlyLedger":key);
 if(!target){alert("Section could not be found. Please reload the app.");return;}
 setTimeout(()=>{
  const top=target.getBoundingClientRect().top+window.scrollY-18;
  window.scrollTo({top:Math.max(0,top),behavior:"smooth"});
 },180);
 document.querySelectorAll(".bottom-nav button[data-jump]").forEach(b=>b.classList.toggle("nav-selected",b.dataset.jump===key));
}
document.querySelectorAll(".bottom-nav button[data-jump]").forEach(button=>{
 button.addEventListener("click",event=>{
  event.preventDefault();
  event.stopPropagation();
  navigateBottomNav(button.dataset.jump);
 });
});

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const crypto = require("crypto");
initializeApp();
const db = getFirestore();
const REWARD_FC = 500; // Example only: choose a sustainable amount before launch.
const MIN_WITHDRAWAL_FC = 5000; // Example only: set the programme's published minimum.
const METHODS = ["Orange Money", "Airtel Money", "M-Pesa"];
const code = () => crypto.randomBytes(5).toString("hex").toUpperCase();

exports.createProfile = onCall(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Please log in.");
  const uid=req.auth.uid, displayName=String(req.data.displayName||"").trim().slice(0,80);
  if (!displayName) throw new HttpsError("invalid-argument","Enter your full name.");
  const userRef=db.doc(`users/${uid}`);
  if ((await userRef.get()).exists) return {ok:true};
  let referralCode=code(), referredBy=null;
  const entered=String(req.data.referralCode||"").trim().toUpperCase();
  if (entered) {
    const found=await db.collection("users").where("referralCode","==",entered).limit(1).get();
    if (found.empty) throw new HttpsError("invalid-argument","Referral code not found.");
    if(found.docs[0].id===uid) throw new HttpsError("failed-precondition","You cannot refer yourself.");
    referredBy=found.docs[0].id;
  }
  await userRef.create({uid,email:req.auth.token.email||"",displayName,referralCode,referredBy,balanceFc:0,createdAt:FieldValue.serverTimestamp()});
  if(referredBy) await db.collection("referrals").add({inviterUid:referredBy,invitedUid:uid,status:"pending",createdAt:FieldValue.serverTimestamp()});
  return {ok:true,referralCode};
});

exports.requestWithdrawal = onCall(async(req)=>{
  if(!req.auth) throw new HttpsError("unauthenticated","Please log in.");
  const amount=Math.floor(Number(req.data.amountFc)), method=String(req.data.method||"");
  const recipientName=String(req.data.recipientName||"").trim().slice(0,80);
  const recipientPhone=String(req.data.recipientPhone||"").trim().slice(0,24);
  if(!Number.isFinite(amount)||amount<MIN_WITHDRAWAL_FC) throw new HttpsError("invalid-argument",`Minimum withdrawal is ${MIN_WITHDRAWAL_FC} FC.`);
  if(!METHODS.includes(method)||!recipientName||!/^\+?[0-9 ]{8,20}$/.test(recipientPhone)) throw new HttpsError("invalid-argument","Check your payment details.");
  const userRef=db.doc(`users/${req.auth.uid}`);
  const withdrawalRef=db.collection("withdrawals").doc();
  await db.runTransaction(async tx=>{
    const u=await tx.get(userRef);
    if(!u.exists||Number(u.data().balanceFc||0)<amount) throw new HttpsError("failed-precondition","Insufficient available balance.");
    // Reserve the requested amount immediately so users cannot submit overlapping requests.
    tx.update(userRef,{balanceFc:FieldValue.increment(-amount)});
    tx.set(withdrawalRef,{uid:req.auth.uid,amountFc:amount,method,recipientName,recipientPhone,status:"pending",createdAt:FieldValue.serverTimestamp()});
  });
  return {ok:true,id:withdrawalRef.id};
});

exports.adminListWithdrawals = onCall(async(req)=>{
  if(!req.auth||req.auth.token.admin!==true) throw new HttpsError("permission-denied","Admin only.");
  const s=await db.collection("withdrawals").where("status","==","pending").orderBy("createdAt","asc").limit(100).get();
  return {requests:s.docs.map(d=>({id:d.id,...d.data(),createdAt:null}))};
});

exports.adminReviewWithdrawal = onCall(async(req)=>{
  if(!req.auth||req.auth.token.admin!==true) throw new HttpsError("permission-denied","Admin only.");
  const id=String(req.data.withdrawalId||""), decision=String(req.data.decision||"");
  if(!id||!["approve","reject"].includes(decision)) throw new HttpsError("invalid-argument","Invalid review action.");
  const ref=db.doc(`withdrawals/${id}`);
  await db.runTransaction(async tx=>{const s=await tx.get(ref);if(!s.exists||s.data().status!=="pending")throw new HttpsError("failed-precondition","Request is no longer pending.");
    tx.update(ref,{status:decision==="approve"?"reviewed":"rejected",reviewedBy:req.auth.uid,reviewedAt:FieldValue.serverTimestamp()});
    if(decision==="reject"){
      const userRef=db.doc(`users/${s.data().uid}`);
      tx.update(userRef,{balanceFc:FieldValue.increment(Number(s.data().amountFc||0))});
      const ledgerRef=db.collection("ledger").doc();
      tx.set(ledgerRef,{uid:s.data().uid,type:"withdrawal_refund",amountFc:Number(s.data().amountFc||0),description:"Rejected withdrawal returned to balance",createdAt:FieldValue.serverTimestamp()});
    }
  });
  return {ok:true};
});

// Admin verifies a referral and credits the inviter exactly once.
exports.adminVerifyReferral = onCall(async(req)=>{
  if(!req.auth||req.auth.token.admin!==true) throw new HttpsError("permission-denied","Admin only.");
  const id=String(req.data.referralId||""), ref=db.doc(`referrals/${id}`);
  await db.runTransaction(async tx=>{
    const s=await tx.get(ref);if(!s.exists||s.data().status!=="pending")throw new HttpsError("failed-precondition","Referral is not pending.");
    const inviter=s.data().inviterUid, userRef=db.doc(`users/${inviter}`), us=await tx.get(userRef);
    if(!us.exists)throw new HttpsError("not-found","Inviter account missing.");
    tx.update(ref,{status:"verified",verifiedAt:FieldValue.serverTimestamp(),rewardFc:REWARD_FC});
    tx.update(userRef,{balanceFc:FieldValue.increment(REWARD_FC)});
    const ledgerRef=db.collection("ledger").doc();
    tx.set(ledgerRef,{uid:inviter,type:"referral_reward",amountFc:REWARD_FC,description:"Verified referral reward",createdAt:FieldValue.serverTimestamp()});
  });
  return {ok:true,rewardFc:REWARD_FC};
});

const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
initializeApp({credential: applicationDefault()});
(async()=>{
  const email=process.argv[2];
  if(!email){console.error("Usage: npm run set-admin -- user@example.com");process.exit(1);}
  const user=await getAuth().getUserByEmail(email);
  await getAuth().setCustomUserClaims(user.uid,{...(user.customClaims||{}),admin:true});
  console.log(`Admin claim set for ${email}. User must sign out and back in.`);
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});

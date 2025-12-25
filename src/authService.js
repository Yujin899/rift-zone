import { auth, db } from "./firebase";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

// وظيفة لتنظيف الاسم العربي واستخدامه كمعرف
const createRiftEmail = (username) => {
  // بنشيل المسافات عشان الإيميل يكون صالح تقنياً
  const cleanName = username.trim().replace(/\s+/g, '_');
  return `${cleanName}@riftzone.ka`;
};

export const registerPlayer = async (username, password) => {
  const email = createRiftEmail(username);
  
  // 1. إنشاء الحساب في Firebase Auth
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  // 2. إنشاء ملف اللاعب في Firestore
  await setDoc(doc(db, "players", user.uid), {
    username: username, // الاسم بالعربي زي ما هو للملف الشخصي
    email: email,
    score: 0,
    level: 1,
    rank: "مبتدئ البعد",
    isTrapped: true,
    joinedAt: new Date()
  });

  return user;
};

export const loginPlayer = async (username, password) => {
  const email = createRiftEmail(username);
  return await signInWithEmailAndPassword(auth, email, password);
};
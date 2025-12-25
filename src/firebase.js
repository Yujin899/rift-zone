import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getDatabase } from "firebase/database"; // ضيف دي


const firebaseConfig = {
  apiKey: "AIzaSyB_js3WVq60KaJZb4QjyxHoCC6kf99eJXs",
  authDomain: "riftzone-53658.firebaseapp.com",
  databaseURL: "https://riftzone-53658-default-rtdb.firebaseio.com",
  projectId: "riftzone-53658",
  storageBucket: "riftzone-53658.firebasestorage.app",
  messagingSenderId: "347457067230",
  appId: "1:347457067230:web:0069d88f969ec06b20ca4f"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app); // للبيانات الدائمة (البروفايل)
export const rtdb = getDatabase(app); // للبيانات اللحظية (الغرف واللعب)
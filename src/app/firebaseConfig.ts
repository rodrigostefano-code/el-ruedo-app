import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth"; 
import { getStorage } from "firebase/storage"; 

const firebaseConfig = {
  apiKey: "AIzaSyDoUj4FDobLHaTTRg_xP4AcuvlbHe62qAI",
  authDomain: "elruedoapp.firebaseapp.com",
  projectId: "elruedoapp",
  storageBucket: "elruedoapp.appspot.com",
  messagingSenderId: "249865026342",
  appId: "1:249865026342:web:c59145cb027790b683dfe7"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app); 
export const storage = getStorage(app);
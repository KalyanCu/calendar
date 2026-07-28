import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCa1qo4WvrCXOwiHM4VIvLKS5mErmr5ATw",
  authDomain: "calendar-a4020.firebaseapp.com",
  projectId: "calendar-a4020",
  storageBucket: "calendar-a4020.firebasestorage.app",
  messagingSenderId: "985054353505",
  appId: "1:985054353505:web:e263922d36094cb866b220",
  measurementId: "G-DYPRTHPZGC"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
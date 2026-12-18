import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAIfhDRbixWCmqUHq2zdm4G-m-jp87v_UE",
  authDomain: "needs-lab-research-hub.firebaseapp.com",
  projectId: "needs-lab-research-hub",
  storageBucket: "needs-lab-research-hub.firebasestorage.app",
  messagingSenderId: "336056386344",
  appId: "1:336056386344:web:2bb7615e190926a327461d",
  measurementId: "G-5LZWHDZ3DM",
};

export const ADMIN_EMAIL = 'dkimkimm@gmail.com';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);

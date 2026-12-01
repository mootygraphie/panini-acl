/* Notifications push en arrière-plan (Firebase Cloud Messaging) */
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js", "https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");
firebase.initializeApp({
  apiKey: "AIzaSyAXsNxsRb8BWbEJ52exEPXke3vD_gqWvV4",
  authDomain: "panini-acl.firebaseapp.com",
  databaseURL: "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "panini-acl",
  storageBucket: "panini-acl.firebasestorage.app",
  messagingSenderId: "812661188927",
  appId: "1:812661188927:web:7624d5ae18d3752bfc4b8a",
});
firebase.messaging(); // affiche automatiquement les messages « notification » quand l'appli est fermée

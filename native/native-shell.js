// Only bundled into the Windows/Android apps. The site files are already inside the app,
// so the offline service worker is not needed there, and it could serve stale files after an app update.
(()=>{if(!("serviceWorker" in navigator))return;
 try{navigator.serviceWorker.register=()=>Promise.resolve()}catch(e){}
 navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister())).catch(()=>{});
 if(window.caches)caches.keys().then(ks=>ks.forEach(k=>caches.delete(k))).catch(()=>{});
})();

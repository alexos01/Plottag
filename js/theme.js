/* set the theme before anything is drawn, so there is no white flash */
try{var t=JSON.parse(localStorage.getItem("plottag.theme"))||{};document.documentElement.dataset.mode=t.mode==="dark"||(t.mode!=="light"&&matchMedia("(prefers-color-scheme:dark)").matches)?"dark":"light"}catch(e){}
/* Nobody signed in on this device: show the sign-in page at once instead of the logo. The button works when the code has loaded. */
try{if(!location.search&&!location.hash&&!Object.keys(localStorage).some(function(k){return/^sb-.*-auth-token$/.test(k)}))document.documentElement.classList.add("nosplash")}catch(e){}

// Runs in <head> before first paint (see app/layout.tsx and lib/i18n.tsx). A server-safe module: the layout
// imports the string, the client provider imports the key.

export const LANG_KEY = "wicket-lang";

// ?lang= wins and is remembered; then the saved choice; then the browser language. A Chinese page is hidden
// until the provider switches it, with a 2 s safety net so a failed hydration can never leave it blank.
export const LANG_INIT = `(function(){var d=document.documentElement,l="en",k="${LANG_KEY}";try{var q=new URLSearchParams(location.search).get("lang");if(q==="zh"||q==="en"){l=q;try{localStorage.setItem(k,q)}catch(e){}}else{var s=null;try{s=localStorage.getItem(k)}catch(e){}l=s==="zh"||s==="en"?s:/^zh/i.test(navigator.language||"")?"zh":"en"}}catch(e){}d.dataset.lang=l;if(l==="zh"){d.lang="zh-CN";d.dataset.langPending="";setTimeout(function(){delete d.dataset.langPending},2000)}})()`;

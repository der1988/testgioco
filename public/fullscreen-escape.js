const doc=()=>{
  try{return window.top.document;}catch{return document;}
};
export function exitActiveFullscreen(event){
  if(event.code!=="Escape"||event.altKey||event.metaKey||event.ctrlKey)return false;
  const page=doc();
  if(!page.fullscreenElement&&!page.webkitFullscreenElement)return false;
  event.preventDefault();
  event.stopImmediatePropagation();
  try{Promise.resolve((page.exitFullscreen??page.webkitExitFullscreen).call(page)).catch(()=>{});}catch{}
  return true;
}
export function lockFullscreenEscape(){
  window.addEventListener("keydown",exitActiveFullscreen,true);
}

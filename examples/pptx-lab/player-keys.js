export function presentationAction(event, enabled) {
  if(!enabled||event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey)return null;
  if(event.target.closest('input,textarea,select,audio,video,[contenteditable]:not([contenteditable="false"])'))return null;
  // Space/Enter retain native button activation; arrows can continue a lecture.
  if(event.key===' '&&event.target.closest('button,[role="button"],a[href]'))return null;
  if(['ArrowRight','PageDown',' '].includes(event.key))return 'next';
  if(['ArrowLeft','PageUp'].includes(event.key))return 'previous';
  if(event.key==='Home')return 'first';
  if(event.key==='End')return 'last';
  if(event.key.toLowerCase()==='g')return 'navigation';
  return null;
}

export function restoreNavigationFocus(doc, root, navigation) {
  if(!navigation.classList.contains('open')&&navigation.contains(doc.activeElement))root.focus({preventScroll:true});
}

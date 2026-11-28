// A PPTX content adapter. Navigation, viewport and classroom UI belong to the host.
export function sanitizeSlide(doc, html) {
  const template = doc.createElement('template'); template.innerHTML = html;
  template.content.querySelectorAll('script,iframe,object,embed,link,meta,base,form,style,foreignObject,animate,set,animateTransform').forEach(n => n.remove());
  const allowed = value => /^(data:(image|audio|video)\/|blob:)/i.test(value);
  template.content.querySelectorAll('*').forEach(el => {
    for (const a of [...el.attributes]) {
      const name = a.name.toLowerCase(), value = a.value.trim();
      if (name.startsWith('on') || ['srcdoc','srcset','action','formaction','ping','target','download'].includes(name)) el.removeAttribute(a.name);
      if (['src','poster','background'].includes(name) && !allowed(value)) el.removeAttribute(a.name);
      if (['href','xlink:href'].includes(name) && (el.localName === 'a' || (!value.startsWith('#') && !allowed(value)))) el.removeAttribute(a.name);
    }
    if (['audio','video'].includes(el.localName)) { el.removeAttribute('autoplay'); el.controls = true; el.preload = 'metadata'; }
  });
  return template.content;
}

export class PptxAdapter {
  constructor({deck, AnimationPlayer, SlideMedia, onState = () => {}, onWarning = () => {}, onKey = () => {}, onClick = () => {}, onZoom = () => {}}) {
    Object.assign(this, {deck, AnimationPlayer, SlideMedia, onState, onWarning, onKey, onClick, onZoom});
    this.serial = 0;
  }
  unmount() {
    this.serial++;
    this.media?.destroy(); this.animation?.destroy();
    this.media = this.animation = null;
    if (this.frame) { this.frame.onload = null; this.frame.remove(); this.frame = null; }
  }
  mount(container, index) {
    this.unmount();
    const serial = this.serial, slide = this.deck.slides[index];
    if (!slide) return;
    this.onState({total:slide.animation.steps.length,completed:0,triggers:slide.animation.triggers.length,busy:true,all:false});
    const frame = document.createElement('iframe'); this.frame = frame;
    frame.className = 'pptx-surface'; frame.title = slide.title;
    frame.setAttribute('sandbox', 'allow-same-origin'); frame.referrerPolicy = 'no-referrer';
    frame.style.width = this.deck.width + 'px'; frame.style.height = this.deck.height + 'px';
    frame.onload = () => {
      if (serial !== this.serial) return;
      const doc = frame.contentDocument, style = doc.createElement('style');
      style.textContent = this.deck.baseCss + '\n' + this.deck.css + '\nhtml,body{margin:0;overflow:hidden;background:white}.pptxjs .slide{margin:0!important}';
      doc.head.append(style);
      const board = doc.createElement('div'); board.className = 'pptxjs'; board.id = 'board';
      board.style.width = this.deck.width + 'px'; board.style.height = this.deck.height + 'px';
      board.append(sanitizeSlide(doc, slide.html)); doc.body.append(board);
      this.animation = new this.AnimationPlayer(board, slide.animation, this.onState, this.onWarning);
      this.media = new this.SlideMedia([...board.querySelectorAll('audio,video')], () => {}, this.onWarning);
      doc.addEventListener('keydown', this.onKey);
      let suppressClick = 0;
      doc.addEventListener('mousedown', event => {
        if (!event.altKey || event.button !== 0) return;
        event.preventDefault(); event.stopImmediatePropagation(); suppressClick = Date.now() + 400;
        const rect = frame.getBoundingClientRect();
        this.onZoom(rect.left + event.clientX * rect.width / this.deck.width, rect.top + event.clientY * rect.height / this.deck.height);
      }, true);
      doc.addEventListener('click', event => {
        if (event.altKey || Date.now() < suppressClick) { event.preventDefault(); event.stopImmediatePropagation(); return; }
        if (event.target.closest('a')) { event.preventDefault(); return; }
        if (!event.target.closest('audio,video,input,button,[role="button"]') && !doc.getSelection()?.toString()) this.onClick(event);
      }, true);
    };
    frame.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src \'none\'; frame-src \'none\'; object-src \'none\'; form-action \'none\'; base-uri \'none\'"></head><body></body></html>';
    container.append(frame);
  }
  next() { return this.frame && !this.animation ? true : this.animation?.next() || false; }
  previous() { return this.frame && !this.animation ? true : this.animation?.previous() || false; }
  replay() { this.media?.reset(); this.animation?.reset(); }
  showAll() { if (this.animation?.all) this.animation.reset(); else this.animation?.showAll(); }
  destroy() { this.unmount(); this.deck = null; }
}

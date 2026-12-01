(() => {
  const wraps = Array.from(document.querySelectorAll('[data-scroll]'));

  wraps.forEach((wrap) => {
    const content = wrap.querySelector('.scroll-content');
    const track = wrap.querySelector('.scroll-track');
    const thumb = wrap.querySelector('.scroll-thumb');
    if (!content || !track || !thumb) return;

    const update = () => {
      const { scrollHeight, clientHeight, scrollTop } = content;
      const isScrollable = scrollHeight > clientHeight + 1;
      track.classList.toggle('is-visible', isScrollable);
      if (!isScrollable) return;

      const trackHeight = track.clientHeight;
      const thumbHeight = (clientHeight / scrollHeight) * trackHeight;
      const maxThumbTop = trackHeight - thumbHeight;
      const scrollRatio = scrollTop / (scrollHeight - clientHeight);

      thumb.style.height = `${thumbHeight}px`;
      thumb.style.top = `${scrollRatio * maxThumbTop}px`;
    };

    content.addEventListener('scroll', update);
    new MutationObserver(update).observe(content, { childList: true, subtree: true });
    new ResizeObserver(update).observe(content);

    let drag = null;

    const onPointerMove = (event) => {
      if (!drag) return;
      const trackHeight = track.clientHeight;
      const maxThumbTop = trackHeight - thumb.offsetHeight;
      const maxScrollTop = content.scrollHeight - content.clientHeight;
      if (maxThumbTop <= 0) return;
      const deltaY = event.clientY - drag.startY;
      content.scrollTop = drag.startScrollTop + (deltaY / maxThumbTop) * maxScrollTop;
    };

    const stopDrag = () => {
      drag = null;
      thumb.classList.remove('is-dragging');
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', stopDrag);
    };

    thumb.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      drag = { startY: event.clientY, startScrollTop: content.scrollTop };
      thumb.classList.add('is-dragging');
      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', stopDrag);
    });

    update();
  });
})();

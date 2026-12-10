(() => {
  const viewer = document.createElement('dialog');
  if (typeof viewer.showModal !== 'function') return;

  const links = [...document.querySelectorAll('figure a[href]')].filter(link =>
    !link.classList.contains('userflow-preview') &&
    /\.(?:png|jpe?g|webp|avif)$/i.test(link.pathname) &&
    link.querySelector('img')
  );
  if (!links.length) return;

  viewer.className = 'screenshot-viewer';
  viewer.setAttribute('aria-labelledby', 'screenshot-viewer-title');
  viewer.innerHTML = `
    <form method="dialog" class="screenshot-toolbar">
      <strong id="screenshot-viewer-title"></strong>
      <button type="button" class="screenshot-size" aria-pressed="false">100%</button>
      <button type="submit" autofocus>Закрыть</button>
    </form>
    <div class="screenshot-scroll" tabindex="0" role="region" aria-label="Область просмотра изображения">
      <img alt="">
    </div>
  `;
  document.body.append(viewer);

  const title = viewer.querySelector('strong');
  const image = viewer.querySelector('img');
  const scrollArea = viewer.querySelector('.screenshot-scroll');
  const sizeButton = viewer.querySelector('.screenshot-size');

  function setOriginalSize(enabled) {
    viewer.classList.toggle('is-original', enabled);
    sizeButton.setAttribute('aria-pressed', String(enabled));
    scrollArea.scrollTo(0, 0);
  }

  sizeButton.addEventListener('click', () => {
    setOriginalSize(!viewer.classList.contains('is-original'));
  });

  links.forEach(link => {
    link.classList.add('screenshot-link');
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const thumbnail = link.querySelector('img');
      const caption = link.closest('figure').querySelector('figcaption');
      title.textContent = caption?.querySelector('strong')?.textContent ||
        thumbnail.alt || caption?.textContent?.trim() || 'Скриншот';
      image.alt = thumbnail.alt;
      image.src = link.href;
      viewer.classList.toggle('is-fit-width', link.hasAttribute('data-screenshot-fit-width'));
      viewer.showModal();
      setOriginalSize(false);
    });
  });

  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });
})();

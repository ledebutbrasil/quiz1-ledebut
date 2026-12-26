// Share the same width candidates between the initial preload and the React image.
(() => {
  function quizPhotoSources(src, layout) {
    const stem = src.replace(/\.webp$/, '');
    const full = stem + '-480.webp 480w, ' + stem + '-800.webp 800w, ' + src + ' 1120w';
    return {
      srcSet: full,
      sizes: layout === 'sales'
        ? '(min-width: 1120px) 472px, (min-width: 760px) 43vw, 39vw'
        : '(min-width: 1136px) 480px, 44vw',
      mobileSrcSet: layout === 'sales' ? null : stem + '-mobile-480.webp 480w, ' + stem + '-mobile-800.webp 800w',
      mobileSizes: '92vw',
    };
  }
  window.quizPhotoSources = quizPhotoSources;

  const images = {
    '/pergunta-1': 'photo4', '/pergunta-2': 'photo2',
    '/pergunta-3': 'photo3', '/pergunta-4': 'photo7', '/resultado': 'photo5', '/comprar': 'photo5',
  };
  function preload(srcSet, sizes, media) {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.type = 'image/webp';
    link.imageSrcset = srcSet;
    link.imageSizes = sizes;
    link.fetchPriority = 'high';
    if (media) link.media = media;
    document.head.appendChild(link);
  }
  const prepared = new Set();
  function preloadQuizPhoto(path) {
    if (path === '/' && !prepared.has(path)) {
      prepared.add(path);
      const hero = document.createElement('link');
      hero.rel = 'preload';
      hero.as = 'image';
      hero.type = 'image/webp';
      hero.fetchPriority = 'high';
      hero.href = 'public/verao-cachos.webp';
      document.head.appendChild(hero);
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(images, path) || prepared.has(path)) return;
    prepared.add(path);
    const candidates = quizPhotoSources('public/' + images[path] + '.webp', path === '/comprar' ? 'sales' : 'funnel');
    if (candidates.mobileSrcSet) preload(candidates.mobileSrcSet, candidates.mobileSizes, '(max-width: 719px)');
    preload(candidates.srcSet, candidates.sizes, candidates.mobileSrcSet ? '(min-width: 720px)' : '');
  }
  window.preloadQuizPhoto = preloadQuizPhoto;
  preloadQuizPhoto(location.pathname);
})();

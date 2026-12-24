(() => {
  'use strict';
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const en = document.documentElement.lang === 'en';
  const msg = (cn, us) => en ? us : cn;
  const menu = one('#hamburger');
  const nav = one('nav');
  const links = all('nav a');
  const language = one('#language');
  const alternate = language.getAttribute('href');
  const dialog = one('dialog');
  const input = one('#query');
  const list = one('#results');
  const closeMenu = () => menu.setAttribute('aria-expanded', 'false');
  const filters = all('[data-filter]');
  const sections = links.map(a => document.getElementById(a.hash.slice(1)));
  const currentTarget = () => document.getElementById(location.hash.slice(1));
  const baseTitle = el => el?.firstChild?.textContent?.trim() || '';
  const navHeight = () => one('.bar').offsetHeight;
  document.documentElement.classList.add('js');

  menu.addEventListener('click', () => {
    menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) closeMenu();
  });
  document.addEventListener('focusin', event => {
    if (!nav.contains(event.target) && !menu.contains(event.target)) closeMenu();
  });
  window.matchMedia('(min-width:801px)').addEventListener('change', closeMenu);

  function showGroup(id) {
    for (const button of filters) {
      const selected = id === button.dataset.filter;
      button.setAttribute('aria-pressed',String(selected));
      document.getElementById(button.dataset.filter).hidden = !selected;
    }
  }
  function reveal(target) {
    if (!target) return;
    if (target.closest('#manuscripts')) showGroup('manuscripts');
    if (target.closest('#articles') || target.id === 'publications') showGroup('articles');
    const fold = target.closest('.fold');
    if (fold) fold.open = true;
  }
  function pointTo(target) {
    const pos = target.matches('#articles,#manuscripts') ? one('#publications') : target;
    pos.scrollIntoView({block:'start'});
  }
  function reflectLocation() {
    const target = currentTarget();
    reveal(target);
    if (target?.matches('#articles,#manuscripts,#docking,#hcunet')) pointTo(target);
    language.setAttribute('href', alternate + (target ? location.hash : ''));
    markPosition();
  }
  filters.forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.filter;
    showGroup(id);
    history.replaceState(null, '', '#' + id);
    language.setAttribute('href',alternate + '#' + id);
    if (one('#publications').getBoundingClientRect().top < navHeight()) pointTo(one('#publications'));
  }));
  for (const anchor of all('a[href^="#"]')) {
    anchor.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      const target = document.getElementById(anchor.hash.slice(1));
      if (!target) return;
      reveal(target);
      if (anchor.hash === location.hash || target.id === 'manuscripts') {
        event.preventDefault();
        if (anchor.hash !== location.hash) history.pushState(null,'',anchor.hash);
        pointTo(target);
        language.setAttribute('href',alternate + anchor.hash);
      }
    });
  }
  function markPosition() {
    let selected = 0;
    const mark = navHeight() + 54;
    for (let i = 1; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top <= mark) selected = i;
    }
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      selected = sections.length - 1;
    }
    for (const [i,link] of links.entries()) {
      if (i === selected) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  let pending = false;
  function onScroll() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {markPosition(); pending = false;});
  }
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);
  window.addEventListener('hashchange', reflectLocation);
  showGroup('articles');
  reflectLocation();

  for (const button of all('button.copy')) {
    const label = one('span',button);
    const original = label.textContent;
    button.addEventListener('click', async () => {
      const pre = button.previousElementSibling;
      label.setAttribute('aria-live','polite');
      try {
        await navigator.clipboard.writeText(pre.textContent);
        label.textContent = msg('已复制','Copied');
      } catch {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        label.textContent = msg('已选中，请手动复制','Selected — copy manually');
      }
      setTimeout(() => { label.textContent = original; },2400);
    });
  }

  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s‐‑–—-]/g,'');
  const entries = all('[data-search], .who').map(el => {
    const section = el.closest('section,aside');
    const group = baseTitle(one('h2',section)) || msg('个人信息','Profile');
    const text = el.textContent.replace(/\s+/g,' ').trim();
    const title = one('h3',el)?.textContent || one('h1',el)?.textContent || one('a',el)?.textContent ||
      one('p',el)?.textContent || one('div',el)?.innerText || text;
    return {el, group, title, words:normalize(group + text + (one('a',el)?.href || ''))};
  });
  function find() {
    const q = normalize(input.value);
    list.replaceChildren();
    const matches = q ? entries.filter(entry => entry.words.includes(q)) : [];
    one('#count').textContent = !q ? msg('输入关键词查找内容','Enter a keyword to search')
      : matches.length ? msg('找到 ' + matches.length + ' 项', matches.length + ' results')
      : msg('没有匹配的条目，请尝试其他关键词。','No results. Try a different keyword.');
    for (const {el, group, title} of matches) {
      const row = document.createElement('li');
      const button = document.createElement('button');
      const label = document.createElement('small');
      label.textContent = group;
      button.append(label, title.length > 115 ? title.slice(0,114) + '…' : title);
      button.addEventListener('click', () => {
        dialog.close();
        reveal(el);
        const ref = el.closest('[id]');
        if (ref) {
          history.replaceState(null,'','#' + ref.id);
          language.setAttribute('href',alternate + '#' + ref.id);
        }
        el.setAttribute('tabindex','-1');
        el.focus({preventScroll:true});
        el.scrollIntoView({block:'center'});
        el.classList.add('hit');
        setTimeout(() => el.classList.remove('hit'),2100);
      });
      row.append(button);
      list.append(row);
    }
  }
  function openSearch() {
    closeMenu();
    input.value = '';
    find();
    dialog.showModal();
    input.focus();
  }
  one('#find').addEventListener('click',openSearch);
  one('#dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  input.addEventListener('input',find);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      dialog.close();
    }
    if (event.key === 'Enter' && !event.isComposing) one('button',list)?.click();
  });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menu.focus();
    }
    if (event.key === '/' && !dialog.open && !(event.ctrlKey || event.altKey || event.metaKey)) {
      event.preventDefault();
      openSearch();
    }
  });
})();

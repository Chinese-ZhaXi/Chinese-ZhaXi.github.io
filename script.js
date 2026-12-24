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
  const mirror = one('#mirror-switch');
  const syncMirror = () => { if (mirror) mirror.hash = currentTarget() ? location.hash : ''; };
  const dialog = one('dialog');
  const input = one('#query');
  const list = one('#results');
  const closeMenu = () => menu.setAttribute('aria-expanded', 'false');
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

  function reflectLocation() {
    const target = currentTarget();
    syncMirror();
    language.setAttribute('href', alternate + (target ? location.hash : ''));
    markPosition();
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
  reflectLocation();

  for (const button of all('button.copy')) {
    const label = one('span',button);
    const original = label.textContent;
    button.addEventListener('click', async () => {
      const citation = button.dataset.citation;
      label.setAttribute('aria-live','polite');
      try {
        await navigator.clipboard.writeText(citation);
        label.textContent = msg('已复制','Copied');
      } catch {
        window.prompt(msg('请复制以下 BibTeX 引用','Copy the BibTeX citation below'),citation);
      }
      setTimeout(() => { label.textContent = original; },2400);
    });
  }

  const normalize = s => s.normalize('NFKC').replace(/[–—−]/g,'-').toLowerCase().replace(/[\s‐‑–—-]/g,'');
  const entries = all('[data-search], .who').map(el => {
    const section = el.closest('section,aside');
    const group = baseTitle(one('.subhead',el.closest('.group') || el) || one('h2',section)) || msg('个人信息','Profile');
    const text = el.textContent.replace(/\s+/g,' ').trim();
    const award = el.closest('.honors') && one('b',el);
    const title = award ? one('div',el).textContent + ' · ' + award.textContent :
      one('h3',el)?.textContent || one('h1',el)?.textContent || one('a',el)?.textContent ||
      one('p',el)?.textContent || one('div',el)?.innerText || text;
    return {el, group, title, words:normalize(group + text + (one('a',el)?.href || ''))};
  });

// Move original nodes so search, links and assistive reading order stay in sync.
  for (const section of all('.dated')) {
    const toggle = one('.change-order',section);
    const entries = one('.entries',section);
    const byTopic = document.createDocumentFragment();
    const rows = all('[data-search]',entries).map(node => ({
      node,
      category: one('.subhead',node.closest('.group')).textContent,
      date: one('time',node).dateTime,
      parent: node.parentElement,
      placeholder: document.createComment(''),
    })).sort((a,b) => b.date.localeCompare(a.date));
    function setOrder(together) {
      if (together) {
        byTopic.append(...entries.childNodes);
        for (const {node,category,parent,placeholder} of rows) {
          node.replaceWith(placeholder);
          const label = document.createElement('div');
          label.className = 'category-label';
          label.textContent = category;
          node.children[1].prepend(label);
          if (node.tagName === 'LI') {
            const list = document.createElement('ul');
            list.className = parent.className;
            list.append(node);
            entries.append(list);
          } else {
            entries.append(node);
          }
        }
      } else {
        for (const {node,placeholder} of rows) {
          one('.category-label',node).remove();
          placeholder.replaceWith(node);
        }
        entries.replaceChildren(byTopic);
      }
      entries.classList.toggle('chronological',together);
      one('span',toggle).textContent = together ? msg('按类别查看','View by category') : msg('按时间合排','View by date');
    }
    toggle.hidden = false;
    toggle.addEventListener('click',() => setOrder(!entries.classList.contains('chronological')));
    window.addEventListener('hashchange',() => {
      const id = location.hash.slice(1);
      if (id && byTopic.getElementById(id)) {
        setOrder(false);
        document.getElementById(id).scrollIntoView();
        reflectLocation();
      }
    });
  }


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
        const ref = el.closest('[id]');
        if (ref) {
          history.replaceState(null,'','#' + ref.id);
          language.setAttribute('href',alternate + '#' + ref.id);
          syncMirror();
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

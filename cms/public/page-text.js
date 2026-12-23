/**
 * “page-text” field for Sveltia CMS.
 *
 * Some content (provider bios, clinic hours, policies…) is stored as HTML that carries the site’s
 * layout classes and icons. The built-in rich text editor would remove those, so this field shows
 * each piece of text as its own box and changes only the words. Nothing is rewritten until someone
 * types. Option `add: true` lets people add paragraphs to an empty or finished text.
 */
(() => {
  const BLOCKS = 'address,article,aside,blockquote,dd,details,div,dl,dt,figcaption,figure,h1,h2,h3,h4,h5,h6,li,ol,p,section,summary,table,tbody,td,th,tr,ul';
  const SKIP = 'iframe,script,style,img,picture,svg,video';
  const ICON = '.material-symbols-rounded,[aria-hidden="true"]';
  // Pieces that are repeated as a whole, for example one degree with its icon and label.
  const UNITS = '.credential,.specialty-tag,details,.sd-stat';

  const isIcon = (node) => node.nodeType === 1 && node.matches(ICON);
  const isBlank = (node) => node.nodeType === 8 || (node.nodeType === 3 && !node.textContent.trim());

  /** Elements whose text is edited in one box, in reading order. */
  function findBlocks(element, found = []) {
    if (element.nodeType !== 1 || element.matches(SKIP) || isIcon(element)) return found;
    const children = [...element.children].filter((child) => !isIcon(child) && child.tagName !== 'BR');
    const hasText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
    const isParagraph = /^(P|H\d|SUMMARY|FIGCAPTION)$/.test(element.tagName);
    const isLayout = !isParagraph && !hasText && children.length > 1;
    const hasBlocks = Boolean(element.querySelector(BLOCKS));
    if (hasBlocks || isLayout) {
      // Text sitting directly beside blocks gets a wrapper-free box of its own.
      let run = [];
      const flush = () => {
        if (run.some((node) => !isBlank(node) && !isIcon(node))) found.push({ element, nodes: run });
        run = [];
      };
      for (const node of [...element.childNodes]) {
        const separate = node.nodeType === 1 && (isLayout || node.matches(BLOCKS) || node.querySelector(BLOCKS));
        if (separate) { flush(); findBlocks(node, found); } else run.push(node);
      }
      flush();
    } else if (element.tagName !== 'BODY' || element.childNodes.length) {
      const content = [...element.childNodes];
      if (!element.querySelector(SKIP) || element.textContent.trim()) found.push({ element, nodes: content });
    }
    return found;
  }

  /** Leave icons and spacing at either end out of the box, so they can’t be deleted by accident. */
  function trimEnds(block) {
    const nodes = [...block.nodes];
    while (nodes.length && (isIcon(nodes[0]) || isBlank(nodes[0]))) nodes.shift();
    while (nodes.length && (isIcon(nodes.at(-1)) || isBlank(nodes.at(-1)))) nodes.pop();
    return nodes;
  }

  function labelFor({ element }) {
    if (element.closest('h1,h2,h3,h4,h5,h6,summary')) return element.closest('summary') ? 'Question' : 'Heading';
    if (element.closest('a')) return 'Link text';
    if (element.closest('li')) return 'List item';
    if (element.closest('figcaption')) return 'Caption';
    return 'Text';
  }

  const parse = (html) => new DOMParser().parseFromString(`<body>${html ?? ''}</body>`, 'text/html');

  function cleanInline(root) {
    for (const node of [...root.querySelectorAll('div,p,font')]) node.replaceWith(...node.childNodes);
    for (const node of [...root.querySelectorAll('script,style,iframe,img')]) node.remove();
    return root;
  }

  function register(CMS) {
    const { createElement: h, useEffect, useRef, useState } = CMS.React;

    function Box({ block, disabled, onEdit, onEnter }) {
      const ref = useRef(null);
      const { lead, trail } = block;
      useEffect(() => {
        const holder = document.createElement('div');
        holder.append(...block.inner.map((node) => node.cloneNode(true)));
        ref.current.innerHTML = holder.innerHTML.trim();
      }, [block]);
      return h('div', {
        ref, className: 'pt-box', contentEditable: !disabled, suppressContentEditableWarning: true,
        role: 'textbox', 'aria-multiline': true, 'aria-label': block.label, spellCheck: true,
        onInput: () => {
          const holder = cleanInline(parse(ref.current.innerHTML).body);
          if (holder.textContent.trim() === '') holder.innerHTML = '';
          onEdit(block, [...holder.childNodes].map((node) => block.element.ownerDocument.importNode(node, true)), lead, trail);
        },
        onPaste: (event) => {
          event.preventDefault();
          document.execCommand('insertText', false, event.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' '));
        },
        onDrop: (event) => event.preventDefault(),
        onClick: (event) => { if (event.target.closest('a')) event.preventDefault(); },
        onKeyDown: (event) => {
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onEnter();
        },
      });
    }

    function Control({ value, onChange, field, forID }) {
      const state = useRef({ doc: null, html: undefined });
      const [, refresh] = useState(0);
      const disabled = field.get('readonly') === true;
      const canAdd = field.get('add') === true;

      const load = () => {
        const doc = parse(value);
        state.current = { doc, html: value, blocks: null };
      };
      const measure = () => {
        state.current.blocks = findBlocks(state.current.doc.body).map((block) => {
          const inner = trimEnds(block);
          const text = inner.map((node) => node.textContent).join('');
          return {
            ...block, inner, label: labelFor(block),
            lead: text.match(/^\s*/)[0], trail: text.trim() ? text.match(/\s*$/)[0] : '',
          };
        });
      };
      // Reload when the value changes somewhere else, for example with Revert Changes.
      if (!state.current.doc || (value ?? '') !== (state.current.html ?? '')) load();
      if (!state.current.blocks) measure();
      const { doc, blocks } = state.current;

      const save = () => {
        state.current.html = doc.body.innerHTML;
        onChange(state.current.html);
      };
      const redraw = () => { state.current.blocks = null; refresh((n) => n + 1); };

      const edit = (block, nodes, lead, trail) => {
        const wrapped = [];
        if (nodes.length && lead) wrapped.push(doc.createTextNode(lead));
        wrapped.push(...nodes);
        if (nodes.length && trail) wrapped.push(doc.createTextNode(trail));
        // An empty text node marks the place while the box is empty.
        if (!wrapped.length) wrapped.push(doc.createTextNode(''));
        if (block.inner.length) {
          block.inner[0].before(...wrapped);
          block.inner.forEach((node) => node.remove());
        } else {
          block.element.append(...wrapped);
        }
        block.inner = wrapped;
        save();
      };

      const unitOf = (block) => block.element.closest(UNITS) || block.element.closest('li,p');
      const isLastOfUnit = (index) => {
        const unit = unitOf(blocks[index]);
        return unit && (!blocks[index + 1] || unitOf(blocks[index + 1]) !== unit);
      };
      const nameOf = (unit) => (unit.matches('.credential') ? 'entry' : unit.matches('details') ? 'question'
        : unit.matches('li,.specialty-tag,.sd-stat') ? 'item' : 'paragraph');
      const emptyCopy = (unit) => {
        const copy = unit.cloneNode(true);
        for (const block of findBlocks(copy)) trimEnds(block).forEach((node) => node.remove());
        copy.removeAttribute('id');
        return copy;
      };
      const addAfter = (unit) => { unit.after(emptyCopy(unit)); save(); redraw(); };
      const remove = (unit) => { unit.remove(); save(); redraw(); };
      const addParagraph = () => {
        const paragraph = doc.createElement('p');
        const sample = doc.body.querySelector('p[class]');
        if (sample && !sample.closest(UNITS)) paragraph.className = sample.className;
        doc.body.append(paragraph);
        save();
        redraw();
      };

      const links = [...doc.body.querySelectorAll('a[href]')];
      return h('div', { className: 'pt', id: forID },
        blocks.map((block, index) => {
          const unit = unitOf(block);
          const showActions = !disabled && isLastOfUnit(index);
          return h('div', { key: `${index}-${blocks.length}`, className: 'pt-block' },
            h('span', { className: 'pt-label' }, block.label),
            h(Box, { block, disabled, onEdit: edit, onEnter: () => { if (unit && !disabled) addAfter(unit); } }),
            showActions && h('div', { className: 'pt-actions' },
              h('button', { type: 'button', onClick: () => addAfter(unit) }, `Add ${nameOf(unit)} below`),
              h('button', { type: 'button', onClick: () => remove(unit) }, `Remove ${nameOf(unit)}`)));
        }),
        canAdd && !disabled && h('button', { type: 'button', className: 'pt-add', onClick: addParagraph }, 'Add a paragraph at the end'),
        links.length > 0 && h('details', { className: 'pt-links' },
          h('summary', null, `Links (${links.length})`),
          links.map((link, index) => h('label', { key: index },
            h('span', { className: 'pt-label' }, [...link.childNodes].filter((node) => !isIcon(node)).map((node) => node.textContent).join('').trim() || 'Link'),
            h('input', {
              type: 'text', disabled, defaultValue: link.getAttribute('href'),
              onChange: (event) => {
                const href = event.target.value.trim();
                if (/^\s*(javascript|data|vbscript):/i.test(href)) return;
                link.setAttribute('href', href);
                save();
              },
            })))));
    }

    CMS.registerFieldType('page-text', Control);
  }

  window.registerPageText = register;
  // For checking in the browser console that every word of a text can be edited.
  window.pageTextInternals = { findBlocks, trimEnds, parse };
})();

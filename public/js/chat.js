(function () {
  const socket = io();
  const messages = document.getElementById('messages');
  const form = document.getElementById('message-form');
  const input = document.getElementById('message-input');
  const toast = document.getElementById('toast');
  const attachmentPreview = document.getElementById('attachment-preview');
  const emojiToggle = document.getElementById('emoji-toggle');
  const gifToggle = document.getElementById('gif-toggle');
  const emojiPanel = document.getElementById('emoji-panel');
  const gifPanel = document.getElementById('gif-panel');
  const emojiSearch = document.getElementById('emoji-search');
  const emojiTabs = document.getElementById('emoji-tabs');
  const emojiGrid = document.getElementById('emoji-grid');
  const gifSearch = document.getElementById('gif-search');
  const gifStatus = document.getElementById('gif-status');
  const gifGrid = document.getElementById('gif-grid');
  const gifUrl = document.getElementById('gif-url');
  const insertGifUrl = document.getElementById('insert-gif-url');
  const imageButton = document.getElementById('image-button');
  const documentButton = document.getElementById('document-button');
  const imageInput = document.getElementById('image-input');
  const documentInput = document.getElementById('document-input');
  const { username, room } = window.chatConfig;
  let pendingAttachments = [];

  const emojiCategories = [
    {
      name: 'Smileys',
      icon: '\u{1F600}',
      keywords: 'face smile happy laugh love sad cry wink angry cool',
      items: ['1F600', '1F603', '1F604', '1F601', '1F606', '1F605', '1F602', '1F923', '1F642', '1F643', '1FAE0', '1F609', '1F60A', '1F607', '1F970', '1F60D', '1F929', '1F618', '1F617', '263A FE0F', '1F61A', '1F619', '1F972', '1F60B', '1F61B', '1F61C', '1F92A', '1F61D', '1F911', '1F917', '1F92D', '1FAE2', '1FAE3', '1F92B', '1F914', '1FAE1', '1F910', '1F928', '1F610', '1F611', '1F636', '1FAE5', '1F60F', '1F612', '1F644', '1F62C', '1F62E 200D 1F4A8', '1F925', '1FAE8', '1F60C', '1F614', '1F62A', '1F924', '1F634', '1F637', '1F912', '1F915', '1F922', '1F92E', '1F927', '1F975', '1F976', '1F974', '1F635', '1F92F', '1F920', '1F973', '1F978', '1F60E', '1F913', '1F9D0', '1F615', '1FAE4', '1F61F', '1F641', '2639 FE0F', '1F62E', '1F62F', '1F632', '1F633', '1F97A', '1F979', '1F626', '1F627', '1F628', '1F630', '1F625', '1F622', '1F62D', '1F631', '1F616', '1F623', '1F61E', '1F613', '1F629', '1F62B', '1F971', '1F624', '1F621', '1F620', '1F92C', '1F608', '1F47F', '1F480', '2620 FE0F']
    },
    {
      name: 'People',
      icon: '\u{1F44B}',
      keywords: 'hands people body person gesture heart clap pray',
      items: ['1F44B', '1F91A', '1F590 FE0F', '270B', '1F596', '1FAF1', '1FAF2', '1FAF3', '1FAF4', '1FAF7', '1FAF8', '1F44C', '1F90C', '1F90F', '270C FE0F', '1F91E', '1FAF0', '1F91F', '1F918', '1F919', '1F448', '1F449', '1F446', '1F595', '1F447', '261D FE0F', '1FAF5', '1F44D', '1F44E', '270A', '1F44A', '1F91B', '1F91C', '1F44F', '1F64C', '1FAF6', '1F450', '1F932', '1F91D', '1F64F', '270D FE0F', '1F485', '1F4AA', '1F9BE', '1F9BF', '1F9B5', '1F9B6', '1F442', '1F9BB', '1F443', '1F9E0', '1FAC0', '1FAC1', '1F9B7', '1F9B4', '1F440', '1F441 FE0F', '1F445', '1F444', '1FAE6', '1F476', '1F9D2', '1F466', '1F467', '1F9D1', '1F468', '1F469', '1F9D3']
    },
    {
      name: 'Nature',
      icon: '\u{1F33F}',
      keywords: 'animal nature plant flower weather star fire',
      items: ['1F436', '1F431', '1F42D', '1F439', '1F430', '1F98A', '1F43B', '1F43C', '1F981', '1F42E', '1F437', '1F438', '1F435', '1F648', '1F649', '1F64A', '1F414', '1F427', '1F426', '1F424', '1F986', '1F985', '1F989', '1F987', '1F43A', '1F417', '1F434', '1F984', '1F41D', '1FAB2', '1F98B', '1F41B', '1F40C', '1FAB1', '1F41E', '1F41C', '1F99F', '1F577 FE0F', '1F578 FE0F', '1F422', '1F40D', '1F98E', '1F419', '1F991', '1F980', '1F99E', '1F990', '1F421', '1F420', '1F42C', '1F433', '1F40B', '1F98D', '1F405', '1F406', '1F992', '1F418', '1F98F', '1F42A', '1F42B', '1F999', '1F98C', '1F403', '1F402', '1F404', '1F40E', '1F416', '1F411', '1F410', '1F43E', '1F490', '1F338', '1F4AE', '1FAB7', '1F339', '1F940', '1F33A', '1F33B', '1F33C', '1F337', '1F331', '1FAB4', '1F332', '1F333', '1F334', '1F335', '1F33E', '1F33F', '2618 FE0F', '1F340', '1F341', '1F342', '1F343', '1FAB9', '1F525', '1F31F', '2B50', '1F4AB', '2728', '26A1', '2600 FE0F', '1F319', '2601 FE0F', '1F308']
    },
    {
      name: 'Food',
      icon: '\u{1F354}',
      keywords: 'food drink fruit pizza cake coffee',
      items: ['1F347', '1F348', '1F349', '1F34A', '1F34B', '1F34C', '1F34D', '1F96D', '1F34E', '1F34F', '1F350', '1F351', '1F352', '1F353', '1FAD0', '1F95D', '1F345', '1FAD2', '1F965', '1F951', '1F346', '1F954', '1F955', '1F33D', '1F336 FE0F', '1FAD1', '1F952', '1F96C', '1F966', '1F9C4', '1F9C5', '1F344', '1F95C', '1F330', '1F35E', '1F950', '1F956', '1FAD3', '1F968', '1F96F', '1F95E', '1F9C7', '1F9C0', '1F356', '1F357', '1F969', '1F953', '1F354', '1F35F', '1F355', '1F32D', '1F96A', '1F32E', '1F32F', '1FAD4', '1F959', '1F9C6', '1F95A', '1F373', '1F958', '1F372', '1F963', '1F957', '1F37F', '1F9C8', '1F9C2', '1F96B', '1F371', '1F358', '1F359', '1F35A', '1F35B', '1F35C', '1F35D', '1F360', '1F362', '1F363', '1F364', '1F365', '1F96E', '1F361', '1F95F', '1F960', '1F961', '1F980', '1F99E', '1F990', '1F366', '1F367', '1F368', '1F369', '1F36A', '1F382', '1F370', '1F9C1', '1F967', '1F36B', '1F36C', '1F36D', '2615', '1F375', '1F9CB', '1F964', '1F37A', '1F37B', '1F942', '1F377']
    },
    {
      name: 'Activity',
      icon: '\u{26BD}',
      keywords: 'sport game music party trophy art',
      items: ['26BD', '1F3C0', '1F3C8', '26BE', '1F94E', '1F3BE', '1F3D0', '1F3C9', '1F94F', '1F3B1', '1FA80', '1F3D3', '1F3F8', '1F945', '1F3D2', '1F3D1', '1F94D', '1F3CF', '1FA83', '1F94C', '1F3BF', '26F7 FE0F', '1F3C2', '1FA82', '1F3CB FE0F', '1F93C', '1F938', '26F9 FE0F', '1F93A', '1F93E', '1F3CC FE0F', '1F3C7', '1F9D8', '1F3C4', '1F3CA', '1F93D', '1F6A3', '1F9D7', '1F6B5', '1F6B4', '1F3C6', '1F947', '1F948', '1F949', '1F3C5', '1F396 FE0F', '1F3F5 FE0F', '1F397 FE0F', '1F3AB', '1F3AD', '1FA70', '1F3A8', '1F3AA', '1F939', '1F3B7', '1FA97', '1F3B8', '1F3B9', '1F3BA', '1F3BB', '1FA95', '1F941', '1FA98', '1F3A4', '1F3A7', '1F3BC', '1F3B5', '1F3B6', '1F389', '1F38A', '1F38E', '1F381', '1F3AE', '1F579 FE0F', '1F3B2', '1F9E9', '1F9F8']
    },
    {
      name: 'Objects',
      icon: '\u{1F4A1}',
      keywords: 'object phone computer light money mail tool',
      items: ['231A', '1F4F1', '1F4F2', '1F4BB', '2328 FE0F', '1F5A5 FE0F', '1F5A8 FE0F', '1F5B1 FE0F', '1F5B2 FE0F', '1F579 FE0F', '1F5DC FE0F', '1F4BD', '1F4BE', '1F4BF', '1F4C0', '1F4FC', '1F4F7', '1F4F8', '1F4F9', '1F3A5', '1F4DE', '260E FE0F', '1F4DF', '1F4E0', '1F50B', '1FAAB', '1F50C', '1F4A1', '1F526', '1F56F FE0F', '1FA94', '1F9EF', '1F6E2 FE0F', '1F4B8', '1F4B5', '1F4B0', '1F4B3', '1F9FE', '1F4E7', '1F4E8', '1F4E9', '1F4E4', '1F4E5', '1F4E6', '1F4EB', '1F4EE', '1F5F3 FE0F', '270F FE0F', '2712 FE0F', '1F58B FE0F', '1F58A FE0F', '1F58C FE0F', '1F58D FE0F', '1F4DD', '1F4BC', '1F4C1', '1F4C2', '1F4C5', '1F4CC', '1F4CE', '1F4CF', '1F4D0', '2702 FE0F', '1F512', '1F513', '1F511', '1F528', '1FA93', '26CF FE0F', '2692 FE0F', '1F6E0 FE0F', '1F5E1 FE0F', '2694 FE0F', '1F52B', '1FA83', '1F6E1 FE0F', '1F527', '1FA9B', '2699 FE0F', '1F9F0', '2696 FE0F', '1F9F2', '1F52C', '1F52D', '1F4A3']
    },
    {
      name: 'Symbols',
      icon: '\u2764\uFE0F',
      keywords: 'heart symbol sign check arrow number',
      items: ['2764 FE0F', '1F9E1', '1F49B', '1F49A', '1F499', '1F49C', '1F90E', '1F5A4', '1FA77', '1FA75', '1FA76', '1F494', '2763 FE0F', '1F495', '1F49E', '1F493', '1F497', '1F496', '1F498', '1F49D', '1F49F', '262E FE0F', '271D FE0F', '262A FE0F', '1F549 FE0F', '2638 FE0F', '2721 FE0F', '1F52F', '2648', '2649', '264A', '264B', '264C', '264D', '264E', '264F', '2650', '2651', '2652', '2653', '26CE', '1F500', '1F501', '1F502', '25B6 FE0F', '23E9', '23ED FE0F', '23EF FE0F', '25C0 FE0F', '23EA', '23EE FE0F', '1F53C', '23EB', '1F53D', '23EC', '23F8 FE0F', '23F9 FE0F', '23FA FE0F', '23CF FE0F', '2640 FE0F', '2642 FE0F', '2716 FE0F', '2795', '2796', '2797', '1F7F0', '267E FE0F', '203C FE0F', '2049 FE0F', '2753', '2754', '2755', '2757', '3030 FE0F', '1F4B1', '1F4B2', '2695 FE0F', '267B FE0F', '2705', '2611 FE0F', '2714 FE0F', '274C', '274E', '27B0', '27BF', '303D FE0F', '2733 FE0F', '2734 FE0F', '2747 FE0F', '00A9 FE0F', '00AE FE0F', '2122 FE0F']
    }
  ];

  let activeEmojiCategory = emojiCategories[0].name;
  let gifSearchTimer;

  function emojiFromCodes(value) {
    return value.split(' ').map((part) => String.fromCodePoint(parseInt(part, 16))).join('');
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.setTimeout(() => toast.classList.remove('is-visible'), 2500);
  }

  function formatTime(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function createIcon(name) {
    const icons = {
      edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
      delete: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>'
    };

    const span = document.createElement('span');
    span.className = 'icon';
    span.innerHTML = icons[name];
    return span;
  }

  function appendMessage(payload) {
    const item = document.createElement('li');
    item.className = payload.username === username ? 'message own-message' : 'message';
    item.dataset.messageId = payload.id;

    const meta = document.createElement('div');
    meta.className = 'message-meta';
    meta.textContent = `${payload.username} ${formatTime(payload.createdAt)}`;

    const body = document.createElement('p');
    body.className = 'message-text';
    renderMessageBody(body, payload.message);

    item.append(meta, body);

    if (payload.username === username) {
      const menuWrap = document.createElement('div');
      menuWrap.className = 'message-menu';

      const menuButton = document.createElement('button');
      menuButton.type = 'button';
      menuButton.className = 'dots-button';
      menuButton.setAttribute('aria-label', 'Message options');
      menuButton.textContent = '\u22EE';

      const actions = document.createElement('div');
      actions.className = 'message-actions';
      actions.hidden = true;

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'message-action';
      editButton.title = 'Edit message';
      editButton.setAttribute('aria-label', 'Edit message');
      editButton.appendChild(createIcon('edit'));
      editButton.addEventListener('click', () => editMessage(payload.id, payload.message));

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'message-action danger-action';
      deleteButton.title = 'Delete message';
      deleteButton.setAttribute('aria-label', 'Delete message');
      deleteButton.appendChild(createIcon('delete'));
      deleteButton.addEventListener('click', () => deleteMessage(payload.id));

      actions.append(editButton, deleteButton);
      menuWrap.append(menuButton, actions);
      item.appendChild(menuWrap);

      menuButton.addEventListener('click', (event) => {
        event.stopPropagation();
        closeMessageMenus(actions);
        actions.hidden = !actions.hidden;
      });
    }

    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
  }

  function renderMessageBody(element, message) {
    const text = String(message || '');
    const gifUrlPattern = /(https?:\/\/\S+?\.gif(?:\?\S*)?)/gi;
    let lastIndex = 0;
    let match;

    element.innerHTML = '';

    if (text.startsWith('::attachment::')) {
      renderAttachment(element, text);
      return;
    }

    while ((match = gifUrlPattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        element.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      const image = document.createElement('img');
      image.className = 'message-gif';
      image.src = match[1];
      image.alt = 'Shared GIF';
      image.loading = 'lazy';
      element.appendChild(image);
      lastIndex = gifUrlPattern.lastIndex;
    }

    if (lastIndex < text.length) {
      element.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderAttachment(element, message) {
    try {
      const attachment = JSON.parse(message.replace('::attachment::', ''));

      if (attachment.kind === 'image') {
        const link = document.createElement('a');
        link.href = attachment.url;
        link.target = '_blank';
        link.rel = 'noopener';

        const image = document.createElement('img');
        image.className = 'message-image';
        image.src = attachment.url;
        image.alt = attachment.name || 'Shared image';
        image.loading = 'lazy';

        link.appendChild(image);
        element.appendChild(link);
        return;
      }

      const link = document.createElement('a');
      link.className = 'document-card';
      link.href = attachment.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = attachment.name || 'Download document';
      element.appendChild(link);
    } catch (error) {
      element.textContent = 'Unable to display attachment.';
    }
  }

  function renderPendingAttachment() {
    attachmentPreview.innerHTML = '';

    if (!pendingAttachments.length) {
      attachmentPreview.hidden = true;
      return;
    }

    attachmentPreview.hidden = false;

    pendingAttachments.forEach((attachment, index) => {
      const preview = document.createElement('div');
      preview.className = 'pending-attachment';

      if (attachment.kind === 'image') {
        const image = document.createElement('img');
        image.src = URL.createObjectURL(attachment.file);
        image.alt = attachment.file.name;
        image.onload = () => URL.revokeObjectURL(image.src);
        preview.appendChild(image);
      } else {
        const name = document.createElement('span');
        name.className = 'pending-document';
        name.textContent = attachment.file.name;
        preview.appendChild(name);
      }

      const closeButton = document.createElement('button');
      closeButton.type = 'button';
      closeButton.className = 'remove-attachment';
      closeButton.setAttribute('aria-label', 'Remove attachment');
      closeButton.textContent = '\u00D7';
      closeButton.addEventListener('click', () => {
        pendingAttachments.splice(index, 1);
        imageInput.value = '';
        documentInput.value = '';
        renderPendingAttachment();
        input.focus();
      });

      preview.appendChild(closeButton);
      attachmentPreview.appendChild(preview);
    });
  }

  function closeMessageMenus(exceptMenu) {
    document.querySelectorAll('.message-actions').forEach((menu) => {
      if (menu !== exceptMenu) {
        menu.hidden = true;
      }
    });
  }

  function findMessageItem(id) {
    return messages.querySelector(`[data-message-id="${id}"]`);
  }

  function editMessage(id, currentMessage) {
    const nextMessage = window.prompt('Edit message', currentMessage);

    if (nextMessage === null) {
      return;
    }

    const cleanMessage = nextMessage.trim();

    if (!cleanMessage) {
      showToast('Edited message cannot be empty.');
      return;
    }

    socket.emit('editMessage', { id, message: cleanMessage });
  }

  function deleteMessage(id) {
    if (!window.confirm('Delete this message?')) {
      return;
    }

    socket.emit('deleteMessage', { id });
  }

  function insertAtCursor(value) {
    const start = input.selectionStart || input.value.length;
    const end = input.selectionEnd || input.value.length;
    input.value = `${input.value.slice(0, start)}${value}${input.value.slice(end)}`;
    input.focus();
    input.setSelectionRange(start + value.length, start + value.length);
  }

  function sendGif(value) {
    const cleanValue = String(value || '').trim();

    if (!/^https?:\/\/\S+\.gif(?:\?\S*)?$/i.test(cleanValue)) {
      showToast('Please choose or paste a direct .gif URL.');
      return;
    }

    socket.emit('chatMessage', { username, room, message: cleanValue });
    gifPanel.hidden = true;
    gifToggle.setAttribute('aria-expanded', 'false');
    input.focus();
  }

  function addPendingAttachments(files, kind) {
    const selectedFiles = Array.from(files || []);

    if (!selectedFiles.length) {
      return;
    }

    pendingAttachments = pendingAttachments.concat(
      selectedFiles.map((file) => ({ file, kind }))
    );
    renderPendingAttachment();
    input.focus();
  }

  async function uploadAttachment(file, kind) {
    if (!file) {
      return null;
    }

    const formData = new FormData();
    formData.append('file', file);
    showToast('Uploading...');

    try {
      const response = await fetch('/api/uploads', {
        method: 'POST',
        body: formData
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Upload failed.');
      }

      const attachment = {
        kind,
        name: data.file.originalName,
        url: data.file.url,
        mimeType: data.file.mimeType,
        size: data.file.size
      };

      return attachment;
    } catch (error) {
      showToast(error.message || 'Unable to upload file.');
      return null;
    }
  }

  function renderGifGrid(gifs) {
    gifGrid.innerHTML = '';

    if (!gifs.length) {
      gifStatus.textContent = 'No GIFs found';
      return;
    }

    gifs.forEach((gif) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'gif-choice';
      button.dataset.gif = gif.originalUrl;
      button.setAttribute('aria-label', `Send ${gif.title || 'GIF'}`);

      const image = document.createElement('img');
      image.src = gif.previewUrl;
      image.alt = gif.title || 'GIF';
      image.loading = 'lazy';

      button.appendChild(image);
      gifGrid.appendChild(button);
    });
  }

  async function loadGifs(query = '') {
    const params = new URLSearchParams();

    if (query) {
      params.set('q', query);
    }

    gifStatus.textContent = query ? `Searching "${query}"...` : 'Loading trending GIFs...';

    try {
      const response = await fetch(`/api/gifs?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load GIFs.');
      }

      gifStatus.textContent = data.source === 'giphy'
        ? (query ? `Results for "${query}"` : 'Trending GIFs')
        : (query ? `Built-in GIF results for "${query}"` : 'Built-in GIFs. Add GIPHY_API_KEY for full GIF search.');
      renderGifGrid(data.gifs || []);
    } catch (error) {
      gifStatus.textContent = 'GIF search is unavailable right now.';
      showToast(error.message || 'Unable to load GIFs.');
    }
  }

  function renderEmojiTabs() {
    emojiTabs.innerHTML = '';

    emojiCategories.forEach((category) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = category.name === activeEmojiCategory ? 'is-active' : '';
      button.textContent = category.icon;
      button.title = category.name;
      button.setAttribute('aria-label', category.name);
      button.addEventListener('click', () => {
        activeEmojiCategory = category.name;
        emojiSearch.value = '';
        renderEmojiTabs();
        renderEmojiGrid();
      });
      emojiTabs.appendChild(button);
    });
  }

  function renderEmojiGrid() {
    const query = emojiSearch.value.trim().toLowerCase();
    const categories = query
      ? emojiCategories.filter((category) => `${category.name} ${category.keywords}`.toLowerCase().includes(query))
      : emojiCategories.filter((category) => category.name === activeEmojiCategory);
    const items = categories.flatMap((category) => category.items);

    emojiGrid.innerHTML = '';

    items.forEach((code) => {
      const emoji = emojiFromCodes(code);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = emoji;
      button.title = code;
      button.addEventListener('click', () => insertAtCursor(emoji));
      emojiGrid.appendChild(button);
    });
  }

  function openPanel(panelName) {
    const showEmoji = panelName === 'emoji' && emojiPanel.hidden;
    const showGif = panelName === 'gif' && gifPanel.hidden;

    emojiPanel.hidden = !showEmoji;
    gifPanel.hidden = !showGif;
    emojiToggle.setAttribute('aria-expanded', String(showEmoji));
    gifToggle.setAttribute('aria-expanded', String(showGif));

    if (showEmoji) {
      emojiSearch.focus();
    }

    if (showGif) {
      gifSearch.focus();
      loadGifs(gifSearch.value.trim());
    }
  }

  socket.emit('joinRoom', { username, room });

  socket.on('messageHistory', (history) => {
    messages.innerHTML = '';
    history.forEach(appendMessage);
  });

  socket.on('message', appendMessage);
  socket.on('messageUpdated', (payload) => {
    const item = findMessageItem(payload.id);

    if (!item) {
      return;
    }

    const body = item.querySelector('.message-text');

    if (body) {
      renderMessageBody(body, payload.message);
    }

    const editButton = item.querySelector('.message-action');

    if (editButton && payload.username === username) {
      editButton.onclick = () => editMessage(payload.id, payload.message);
    }
  });

  socket.on('messageDeleted', ({ id }) => {
    const item = findMessageItem(id);

    if (item) {
      item.remove();
    }
  });

  socket.on('errorMessage', showToast);

  emojiToggle.addEventListener('click', () => openPanel('emoji'));
  gifToggle.addEventListener('click', () => openPanel('gif'));
  emojiSearch.addEventListener('input', renderEmojiGrid);
  gifSearch.addEventListener('input', () => {
    window.clearTimeout(gifSearchTimer);
    gifSearchTimer = window.setTimeout(() => {
      loadGifs(gifSearch.value.trim());
    }, 350);
  });

  gifPanel.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-gif]');

    if (!button) {
      return;
    }

    sendGif(button.dataset.gif);
  });

  insertGifUrl.addEventListener('click', () => {
    const value = gifUrl.value.trim();

    sendGif(value);
    gifUrl.value = '';
  });
  imageButton.addEventListener('click', () => imageInput.click());
  documentButton.addEventListener('click', () => documentInput.click());
  imageInput.addEventListener('change', () => {
    addPendingAttachments(imageInput.files, 'image');
    imageInput.value = '';
  });
  documentInput.addEventListener('change', () => {
    addPendingAttachments(documentInput.files, 'document');
    documentInput.value = '';
  });

  document.addEventListener('click', () => {
    closeMessageMenus();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const message = input.value.trim();

    if (!message && !pendingAttachments.length) {
      showToast('Please type a message first.');
      return;
    }

    if (message) {
      socket.emit('chatMessage', { username, room, message });
    }

    for (const pendingAttachment of pendingAttachments) {
      const attachment = await uploadAttachment(pendingAttachment.file, pendingAttachment.kind);

      if (!attachment) {
        return;
      }

      socket.emit('chatMessage', {
        username,
        room,
        message: `::attachment::${JSON.stringify(attachment)}`
      });
    }

    pendingAttachments = [];
    imageInput.value = '';
    documentInput.value = '';
    renderPendingAttachment();
    input.value = '';
    input.focus();
  });

  renderEmojiTabs();
  renderEmojiGrid();
})();

/**
 * ChatApp Single Page Application (SPA) Client Engine
 * Core vanilla JavaScript manager covering:
 * - State & JWT Token lifecycle
 * - Tab switching, forms authentication, and email OTP verification
 * - Dynamic chat loading, user searches, and attachment file uploads
 * - Socket.IO real-time subscriptions, typing states, and message reactions
 * - Administrative moderation panels, metric tracking, and announcements
 */

(function () {
  // ================= STATE MANAGEMENT =================
  const state = {
    me: null,
    token: null,
    chats: [],
    activeChat: null,
    messages: [],
    onlineUsers: new Set(),
    currentFilter: 'active', // 'active' or 'archived'
    replyTo: null,
    typingTimeout: null,
    isTyping: false,
    bulkSelectMode: false,
    selectedMessages: new Set(),
    nicknames: {}
  };

  let socket = null;
  let tokenRefreshInterval = null;
  let gifSearchTimer = null;
  let pendingAttachments = [];
  let activeEmojiCategory = '';
  let voiceRecorder = null;
  let voiceRecording = false;
  let voiceChunks = [];
  let voiceRecordingTimer = null;
  let voiceRecordingStartedAt = 0;

  // Cache selectors
  const DOM = {
    appContainer: document.querySelector('.app-container'),
    loadingOverlay: document.getElementById('loading-overlay'),
    toastContainer: document.getElementById('toast-container'),
    authSection: document.getElementById('auth-section'),
    appSection: document.getElementById('app-section'),
    adminSection: document.getElementById('admin-section'),
    
    // Auth Forms
    loginForm: document.getElementById('login-form'),
    signupForm: document.getElementById('signup-form'),
    forgotForm: document.getElementById('forgot-form'),
    resetForm: document.getElementById('reset-form'),
    verifyForm: document.getElementById('verify-form'),
    verifyEmailTarget: document.getElementById('verify-email-target'),
    otpCodeInput: document.getElementById('otp-code'),
    otpLocalHint: document.getElementById('otp-local-hint'),
    strengthBar: document.getElementById('strength-bar'),
    strengthText: document.getElementById('strength-text'),
    
    // User Panel
    myAvatar: document.getElementById('my-avatar'),
    myUsername: document.getElementById('my-username'),
    myBio: document.getElementById('my-bio'),
    adminDashboardBtn: document.getElementById('admin-dashboard-btn'),
    userSearchInput: document.getElementById('user-search-input'),
    searchResultsDropdown: document.getElementById('search-results-dropdown'),
    tabChatsActive: document.getElementById('tab-chats-active'),
    tabChatsArchived: document.getElementById('tab-chats-archived'),
    chatListContainer: document.getElementById('chat-list-container'),
    
    // Chat Screen
    chatViewContainer: document.getElementById('chat-view-container'),
    chatPlaceholderView: document.getElementById('chat-placeholder-view'),
    chatActiveView: document.getElementById('chat-active-view'),
    activeChatAvatar: document.getElementById('active-chat-avatar'),
    activeChatTitle: document.getElementById('active-chat-title'),
    activeChatPresence: document.getElementById('active-chat-presence'),
    archiveChatBtn: document.getElementById('archive-chat-btn'),
    pinnedMessageBanner: document.getElementById('pinned-message-banner'),
    pinnedBannerText: document.getElementById('pinned-banner-text'),
    messagesPanelContainer: document.getElementById('messages-panel-container'),
    typingIndicatorBox: document.getElementById('typing-indicator-box'),
    typingIndicatorText: document.getElementById('typing-indicator-text'),
    replyPreviewBanner: document.getElementById('reply-preview-banner'),
    replyPreviewText: document.getElementById('reply-preview-text'),
    bulkActionBanner: document.getElementById('bulk-action-banner'),
    bulkSelectCount: document.getElementById('bulk-select-count'),
    bulkDeleteBtn: document.getElementById('bulk-delete-btn'),
    bulkSelectBtn: document.getElementById('bulk-select-btn'),
    mediaFileInput: document.getElementById('media-file-input'),
    cameraFileInput: document.getElementById('camera-file-input'),
    documentFileInput: document.getElementById('document-file-input'),
    audioFileInput: document.getElementById('audio-file-input'),
    attachMenu: document.getElementById('attach-menu'),
    attachmentPreviewBar: document.getElementById('attachment-preview-bar'),
    voiceRecordingBar: document.getElementById('voice-recording-bar'),
    voiceRecordingTime: document.getElementById('voice-recording-time'),
    composerSendBtn: document.getElementById('composer-send-btn'),
    composerMicBtn: document.getElementById('composer-mic-btn'),
    emojiCategoryTabs: document.getElementById('emoji-category-tabs'),
    gifUrlInput: document.getElementById('gif-url-input'),
    emojiPopover: document.getElementById('emoji-popover'),
    gifPopover: document.getElementById('gif-popover'),
    gifSearchInput: document.getElementById('gif-search-input'),
    gifPickerStatus: document.getElementById('gif-picker-status'),
    gifPickerGrid: document.getElementById('gif-picker-grid'),
    messageInputBox: document.getElementById('message-input-box'),
    
    // Detail Info Sidebar
    detailPanelContainer: document.getElementById('detail-panel-container'),
    detailAvatar: document.getElementById('detail-avatar'),
    detailTitle: document.getElementById('detail-title'),
    detailSub: document.getElementById('detail-sub'),
    groupMembersDetailBox: document.getElementById('group-members-detail-box'),
    groupMembersListBox: document.getElementById('group-members-list-box'),
    userActionsDetailBox: document.getElementById('user-actions-detail-box'),
    blockUserBtn: document.getElementById('block-user-btn'),
    
    // Admin dashboard
    adminMetricsContainer: document.getElementById('admin-metrics-container'),
    annTitleInput: document.getElementById('ann-title'),
    annBodyInput: document.getElementById('ann-body'),
    adminReportsTableBody: document.getElementById('admin-reports-table-body'),
    adminUsersSearch: document.getElementById('admin-users-search'),
    adminUsersTableBody: document.getElementById('admin-users-table-body'),
    
    // Modals
    profileModal: document.getElementById('profile-modal'),
    profileModalAvatarPreview: document.getElementById('profile-modal-avatar-preview'),
    profileAvatarUpload: document.getElementById('profile-avatar-upload'),
    profileUsernameInput: document.getElementById('profile-username-input'),
    profileBioInput: document.getElementById('profile-bio-input'),
    emojiSearchInput: document.getElementById('emoji-search-input'),
    emojiPopoverGrid: document.getElementById('emoji-popover-grid'),
    
    groupCreateModal: document.getElementById('group-create-modal'),
    groupNameInput: document.getElementById('group-name-input'),
    groupDescInput: document.getElementById('group-desc-input'),
    groupCreationMembersList: document.getElementById('group-creation-members-list'),
    
    groupAddMembersModal: document.getElementById('group-add-members-modal'),
    groupAddMembersChecklist: document.getElementById('group-add-members-checklist'),
    
    reportModal: document.getElementById('report-modal'),
    reportReasonInput: document.getElementById('report-reason-input'),
    
    forwardModal: document.getElementById('forward-modal'),
    forwardConversationsList: document.getElementById('forward-conversations-list'),
    pollCreateModal: document.getElementById('poll-create-modal'),
    pollQuestionInput: document.getElementById('poll-question-input'),
    pollOptionsList: document.getElementById('poll-options-list'),
    pollAllowMultiple: document.getElementById('poll-allow-multiple'),
    pollAddOptionBtn: document.getElementById('poll-add-option-btn'),
    contactShareModal: document.getElementById('contact-share-modal'),
    contactShareList: document.getElementById('contact-share-list')
  };

  // Multi-select poll draft selections before submitting vote
  const pollDraftVotes = {};

  // ================= GENERAL HELPERS =================

  function showLoading(show) {
    if (show) DOM.loadingOverlay.classList.remove('hidden');
    else DOM.loadingOverlay.classList.add('hidden');
  }

  function safeParseJSON(val) {
    let result = val;
    while (typeof result === 'string') {
      try {
        const parsed = JSON.parse(result);
        if (parsed === null || parsed === undefined) {
          break;
        }
        if (typeof parsed === 'string' || typeof parsed === 'object') {
          result = parsed;
        } else {
          break;
        }
      } catch (e) {
        break;
      }
    }
    return result;
  }

  function sanitizeMessageData(message) {
    if (message) {
      // Robustly parse metadata
      message.metadata = safeParseJSON(message.metadata);
      if (!message.metadata || typeof message.metadata !== 'object') {
        message.metadata = {};
      }

      // Robustly parse reactions
      message.reactions = safeParseJSON(message.reactions);
      if (!message.reactions || typeof message.reactions !== 'object') {
        message.reactions = {};
      }

      if (message.replyTo) {
        sanitizeMessageData(message.replyTo);
      }
    }
    return message;
  }

  function e2eeAvailable() {
    return Boolean(window.ChatE2EE?.isSupported?.() && window.ChatE2EE.ready);
  }

  function chatIsE2ee(chat = state.activeChat) {
    return e2eeAvailable() && window.ChatE2EE.chatSupportsE2ee(chat);
  }

  function updateE2eeBadge() {
    const badge = document.getElementById('e2ee-lock-badge');
    if (!badge) return;
    const on = chatIsE2ee();
    badge.classList.toggle('hidden', !on);
  }

  async function bootstrapE2ee() {
    if (!window.ChatE2EE?.isSupported?.()) {
      console.warn('E2EE not supported in this browser');
      return;
    }
    try {
      const published = await window.ChatE2EE.init(state.me.id);
      if (!state.me.publicKey || state.me.publicKey !== published.publicKey) {
        const res = await makeRequest('/api/users/e2ee/public-key', 'POST', published);
        if (res.user) {
          state.me = { ...state.me, ...res.user };
        } else {
          state.me.publicKey = published.publicKey;
          state.me.e2eeEnabled = true;
        }
      }
    } catch (err) {
      console.error('E2EE bootstrap failed', err);
      showToast('Could not enable end-to-end encryption on this device.', 'warning');
    }
  }

  async function prepareDecryptedMedia(message) {
    if (!message?._e2eeContentKey || !message.body?.startsWith('::attachment::')) {
      return message;
    }
    try {
      const att = JSON.parse(message.body.replace('::attachment::', ''));
      if (att.encrypted && att.fileIv && att.url) {
        message._attachmentMeta = att;
        message._decryptedMediaUrl = await window.ChatE2EE.decryptToObjectUrl(
          att.url,
          message._e2eeContentKey,
          att.fileIv,
          att.mimeType || att.originalType
        );
      }
    } catch (err) {
      console.warn('Encrypted media decrypt failed', err);
      message._e2eeMediaFailed = true;
    }
    return message;
  }

  async function decryptIncomingMessage(message) {
    if (!message) return message;
    sanitizeMessageData(message);
    if (message.replyTo) {
      message.replyTo = await decryptIncomingMessage(message.replyTo);
    }
    if (!message.metadata?.e2ee || !e2eeAvailable()) {
      return message;
    }
    let decrypted = await window.ChatE2EE.decryptMessage(message);
    decrypted = await prepareDecryptedMedia(decrypted);

    // GIF payload may store URL inside encrypted body JSON
    if (decrypted.type === 'gif' && decrypted._e2eeDecrypted && decrypted.body?.startsWith('{')) {
      try {
        const parsed = JSON.parse(decrypted.body);
        if (parsed.gifUrl) {
          decrypted.mediaUrl = parsed.gifUrl;
          decrypted.body = 'GIF';
        }
      } catch (e) { /* keep body */ }
    }

    // Contact cards stored as encrypted JSON
    if (decrypted.type === 'text' && decrypted._e2eeDecrypted && decrypted.body?.startsWith('{')) {
      try {
        const parsed = JSON.parse(decrypted.body);
        if (parsed.__contact) {
          decrypted.metadata = {
            ...(decrypted.metadata || {}),
            contact: {
              id: parsed.id,
              username: parsed.username,
              avatarUrl: parsed.avatarUrl || null,
              bio: parsed.bio || ''
            }
          };
          decrypted.body = `Contact: ${parsed.username || 'Contact'}`;
        }
      } catch (e) { /* keep body */ }
    }

    return decrypted;
  }

  async function encryptOutgoingPayload(payload) {
    if (!chatIsE2ee() || payload.type === 'poll') {
      return payload;
    }
    const members = state.activeChat.members || [];
    // Ensure current user is included so we can decrypt our own sends
    const withSelf = members.some((m) => Number(m.id) === Number(state.me.id))
      ? members
      : [...members, { id: state.me.id, username: state.me.username, publicKey: state.me.publicKey || window.ChatE2EE.getPublicKeyString() }];

    const missing = withSelf.filter((m) => !m.publicKey);
    if (missing.length) {
      throw new Error('Some chat members have not enabled E2EE yet. Ask them to open the app once.');
    }

    let plaintext = payload.body || '';
    if (payload.type === 'gif' && payload.mediaUrl) {
      plaintext = JSON.stringify({ gifUrl: payload.mediaUrl });
    }

    const encrypted = await window.ChatE2EE.encryptTextForChat(plaintext, withSelf);
    return {
      ...payload,
      body: encrypted.body,
      mediaUrl: payload.type === 'gif' ? null : payload.mediaUrl,
      metadata: {
        ...(payload.metadata || {}),
        ...encrypted.metadata
      }
    };
  }

  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    DOM.toastContainer.appendChild(toast);
    
    // Animate in
    setTimeout(() => toast.classList.add('visible'), 10);
    
    // Remove after 3.5s
    setTimeout(() => {
      toast.classList.remove('visible');
      setTimeout(() => toast.remove(), 400);
    }, 3500);
  }

  function showDesktopNotification(message) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const senderName = message.sender?.username || 'New Message';
    const notificationTitle = `Message from ${senderName}`;
    let bodyText = 'New message';
    if (message.metadata?.e2ee && !message._e2eeDecrypted) {
      bodyText = 'Encrypted message';
    } else if (message.type === 'poll') {
      bodyText = `Poll: ${message.body || 'New poll'}`;
    } else if (message.metadata?.contact) {
      bodyText = `Shared a contact: ${message.metadata.contact.username || 'Contact'}`;
    } else if (message.body?.startsWith('::attachment::')) {
      bodyText = 'Sent an attachment';
    } else {
      bodyText = message.body || 'Sent an attachment';
    }

    const notificationOptions = {
      body: bodyText,
      icon: message.sender?.avatarUrl || '/public/images/default-avatar.png',
      tag: `chat-message-${message.chatId}`,
      renotify: true
    };

    const notification = new Notification(notificationTitle, notificationOptions);

    notification.onclick = () => {
      window.focus();
      selectChat(message.chatId);
      notification.close();
    };
  }

  function formatTime(value) {
    const date = new Date(value);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateTime(value) {
    const date = new Date(value);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleString();
  }

  function sanitize(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  const avatarColors = ['#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b'];

  function avatarName(entity, fallback = 'User') {
    return String(entity?.username || entity?.title || entity?.name || fallback || 'User').trim();
  }

  function avatarInitial(entity, fallback = 'User') {
    const name = avatarName(entity, fallback);
    return (name.match(/[A-Za-z0-9]/)?.[0] || name[0] || '?').toUpperCase();
  }

  function avatarColor(name) {
    const value = String(name || 'User');
    let hash = 0;
    for (let i = 0; i < value.length; i += 1) hash = value.charCodeAt(i) + ((hash << 5) - hash);
    return avatarColors[Math.abs(hash) % avatarColors.length];
  }

  function avatarUrl(entity) {
    return entity?.avatarUrl || entity?.imageUrl || '';
  }

  function avatarMarkup(entity, className = 'avatar', fallback = 'User') {
    const name = avatarName(entity, fallback);
    const url = avatarUrl(entity);
    const style = url
      ? `background-image:url('${sanitize(url)}')`
      : `background:${avatarColor(name)}`;
    return `<div class="${className}" style="${style}" title="${sanitize(name)}">${url ? '' : sanitize(avatarInitial(entity, fallback))}</div>`;
  }

  function setAvatar(el, entity, fallback = 'User') {
    if (!el) return;
    const name = avatarName(entity, fallback);
    const url = avatarUrl(entity);
    el.textContent = url ? '' : avatarInitial(entity, fallback);
    el.style.backgroundImage = url ? `url("${url}")` : '';
    el.style.backgroundColor = url ? '' : avatarColor(name);
    el.title = name;
    el.setAttribute('aria-label', `${name} avatar`);
  }

  // ================= EMOJI & GIF PICKERS (API-backed) =================
  let emojiApiCategories = [];
  let emojiDataLoaded = false;
  let emojiLoadPromise = null;
  let emojiSearchTimer = null;

  async function ensureEmojiData() {
    if (emojiDataLoaded && emojiApiCategories.length) return emojiApiCategories;
    if (emojiLoadPromise) return emojiLoadPromise;

    emojiLoadPromise = (async () => {
      try {
        const data = await makeRequest('/api/emojis');
        emojiApiCategories = data.categories || [];
        emojiDataLoaded = true;
        if (!activeEmojiCategory || !emojiApiCategories.some((c) => c.id === activeEmojiCategory)) {
          activeEmojiCategory = emojiApiCategories[0]?.id || '';
        }
        return emojiApiCategories;
      } catch (err) {
        console.error('Emoji API load failed', err);
        emojiApiCategories = [{
          id: 'people',
          name: 'Smileys',
          icon: '😀',
          emojis: [
            { char: '😀', name: 'grinning', keywords: 'smile' },
            { char: '😂', name: 'joy', keywords: 'laugh' },
            { char: '❤️', name: 'heart', keywords: 'love' },
            { char: '👍', name: 'thumbs up', keywords: 'like' },
            { char: '🔥', name: 'fire', keywords: 'hot' },
            { char: '🎉', name: 'party', keywords: 'celebrate' }
          ]
        }];
        activeEmojiCategory = 'people';
        emojiDataLoaded = true;
        return emojiApiCategories;
      } finally {
        emojiLoadPromise = null;
      }
    })();

    return emojiLoadPromise;
  }

  function renderEmojiCategoryTabs() {
    if (!DOM.emojiCategoryTabs) return;
    // Update in place to avoid detaching the clicked tab (which closed the popover)
    const existing = Array.from(DOM.emojiCategoryTabs.querySelectorAll('.emoji-category-tab'));
    if (existing.length === emojiApiCategories.length && existing.length > 0) {
      existing.forEach((btn, index) => {
        const cat = emojiApiCategories[index];
        btn.classList.toggle('active', cat.id === activeEmojiCategory);
        btn.dataset.categoryId = cat.id;
        btn.title = cat.name;
        btn.textContent = cat.icon;
      });
      return;
    }

    DOM.emojiCategoryTabs.innerHTML = '';
    emojiApiCategories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `emoji-category-tab${cat.id === activeEmojiCategory ? ' active' : ''}`;
      btn.dataset.categoryId = cat.id;
      btn.textContent = cat.icon;
      btn.title = cat.name;
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        activeEmojiCategory = cat.id;
        renderEmojiCategoryTabs();
        renderEmojiPicker(DOM.emojiSearchInput?.value || '');
      });
      DOM.emojiCategoryTabs.appendChild(btn);
    });
  }

  function renderEmojiPicker(query = '') {
    if (!DOM.emojiPopoverGrid) return;
    const q = query.trim().toLowerCase();
    const status = document.getElementById('emoji-picker-status');

    let items = [];
    if (q) {
      items = emojiApiCategories.flatMap((cat) => cat.emojis || []).filter((emojiObj) => {
        const hay = `${emojiObj.name || ''} ${emojiObj.keywords || ''}`.toLowerCase();
        return hay.includes(q) || (emojiObj.char || '').includes(q);
      });
      DOM.emojiCategoryTabs?.classList.add('hidden');
      if (status) status.textContent = items.length ? `${items.length} results` : 'No matches';
    } else {
      const category = emojiApiCategories.find((cat) => cat.id === activeEmojiCategory) || emojiApiCategories[0];
      items = category?.emojis || [];
      DOM.emojiCategoryTabs?.classList.remove('hidden');
      if (status) status.textContent = category?.name || 'Emojis';
    }

    DOM.emojiPopoverGrid.innerHTML = '';
    if (!items.length) {
      DOM.emojiPopoverGrid.innerHTML = '<div class="picker-empty">No emojis found</div>';
      return;
    }

    const frag = document.createDocumentFragment();
    items.forEach((emojiObj) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'emoji-grid-btn';
      button.textContent = emojiObj.char;
      button.title = emojiObj.name || '';
      button.addEventListener('mousedown', (e) => e.preventDefault());
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        insertEmoji(emojiObj.char);
      });
      frag.appendChild(button);
    });
    DOM.emojiPopoverGrid.appendChild(frag);
  }

  async function openEmojiPicker() {
    const status = document.getElementById('emoji-picker-status');
    if (status) status.textContent = 'Loading emojis…';
    if (DOM.emojiPopoverGrid) {
      DOM.emojiPopoverGrid.innerHTML = '<div class="picker-loading">Loading…</div>';
    }
    await ensureEmojiData();
    renderEmojiCategoryTabs();
    renderEmojiPicker(DOM.emojiSearchInput?.value || '');
  }

  function renderGifPicker(gifs = []) {
    if (!DOM.gifPickerGrid) return;
    DOM.gifPickerGrid.innerHTML = '';
    if (!gifs.length) {
      DOM.gifPickerGrid.innerHTML = '<div class="picker-empty">No GIFs found</div>';
      return;
    }

    const frag = document.createDocumentFragment();
    gifs.forEach((gif) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'gif-picker-item';
      button.title = gif.title || 'Send GIF';
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        sendGifMessage(gif.originalUrl);
      });

      const img = document.createElement('img');
      img.src = gif.previewUrl;
      img.alt = gif.title || 'GIF';
      img.loading = 'lazy';
      button.appendChild(img);
      frag.appendChild(button);
    });
    DOM.gifPickerGrid.appendChild(frag);
  }

  async function loadGifPicker(query = '') {
    if (!DOM.gifPickerStatus) return;
    DOM.gifPickerStatus.textContent = query ? `Searching "${query}"…` : 'Trending GIFs';
    if (DOM.gifPickerGrid) {
      DOM.gifPickerGrid.innerHTML = '<div class="picker-loading">Loading GIFs…</div>';
    }

    try {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      const data = await makeRequest(`/api/gifs?${params.toString()}`);
      const sourceLabel = data.source === 'giphy'
        ? 'Powered by GIPHY'
        : data.source === 'tenor'
          ? 'Powered by Tenor'
          : 'Sample GIFs — add GIPHY_API_KEY for full search';
      DOM.gifPickerStatus.textContent = sourceLabel;
      renderGifPicker(data.gifs || []);
    } catch (error) {
      DOM.gifPickerStatus.textContent = 'GIF search unavailable';
      renderGifPicker([]);
    }
  }

  // ================= AUTHENTICATION FLOW =================

  function hideAuthForms() {
    DOM.loginForm?.classList.add('hidden');
    DOM.signupForm?.classList.add('hidden');
    DOM.forgotForm?.classList.add('hidden');
    DOM.resetForm?.classList.add('hidden');
    DOM.verifyForm?.classList.add('hidden');
  }

  function switchAuthTab(tab) {
    const tabLogin = document.getElementById('tab-login');
    const tabSignup = document.getElementById('tab-signup');
    hideAuthForms();
    
    if (tab === 'login') {
      tabLogin.classList.add('active');
      tabSignup.classList.remove('active');
      DOM.loginForm.classList.remove('hidden');
    } else {
      tabLogin.classList.remove('active');
      tabSignup.classList.add('active');
      DOM.signupForm.classList.remove('hidden');
    }
  }

  function togglePasswordVisibility(fieldId) {
    const input = document.getElementById(fieldId);
    if (!input) return;
    const btn = input.parentElement?.querySelector('.toggle-password');
    const showing = input.type === 'password';
    input.type = showing ? 'text' : 'password';
    if (btn && window.ChatIcons) {
      btn.innerHTML = showing ? ChatIcons.eyeOff(18) : ChatIcons.eye(18);
      btn.title = showing ? 'Hide password' : 'Show password';
      btn.setAttribute('aria-label', showing ? 'Hide password' : 'Show password');
    }
  }

  function checkPasswordStrength() {
    const val = document.getElementById('signup-password').value;
    let strength = 0;
    if (val.length >= 6) strength += 1;
    if (/[A-Z]/.test(val)) strength += 1;
    if (/[0-9]/.test(val)) strength += 1;
    if (/[^A-Za-z0-9]/.test(val)) strength += 1;

    DOM.strengthBar.className = 'strength-bar';
    if (val.length === 0) {
      DOM.strengthBar.style.width = '0';
      DOM.strengthText.textContent = '';
    } else if (strength <= 1) {
      DOM.strengthBar.classList.add('weak');
      DOM.strengthBar.style.width = '25%';
      DOM.strengthText.textContent = 'Weak password';
    } else if (strength === 2) {
      DOM.strengthBar.classList.add('medium');
      DOM.strengthBar.style.width = '50%';
      DOM.strengthText.textContent = 'Medium password';
    } else if (strength === 3) {
      DOM.strengthBar.classList.add('medium');
      DOM.strengthBar.style.width = '75%';
      DOM.strengthText.textContent = 'Strong password';
    } else {
      DOM.strengthBar.classList.add('strong');
      DOM.strengthBar.style.width = '100%';
      DOM.strengthText.textContent = 'Excellent strength';
    }
  }

  function showForgotPasswordForm() {
    hideAuthForms();
    DOM.forgotForm.classList.remove('hidden');
    document.getElementById('auth-tabs-container').classList.add('hidden');
  }

  function showResetPasswordForm(token) {
    hideAuthForms();
    DOM.resetForm?.classList.remove('hidden');
    document.getElementById('auth-tabs-container')?.classList.add('hidden');
    const tokenInput = document.getElementById('reset-token');
    if (tokenInput && token) tokenInput.value = token;
  }

  function showVerifyEmailForm(email, otp) {
    hideAuthForms();
    if (email) DOM.verifyEmailTarget.textContent = email;
    DOM.verifyForm.classList.remove('hidden');
    document.getElementById('auth-tabs-container').classList.add('hidden');
    if (DOM.otpLocalHint) {
      if (otp) {
        DOM.otpLocalHint.textContent = `Email sending is off. Your verification code is ${otp}`;
        DOM.otpLocalHint.classList.remove('hidden');
        if (DOM.otpCodeInput) DOM.otpCodeInput.value = otp;
      } else {
        DOM.otpLocalHint.textContent = '';
        DOM.otpLocalHint.classList.add('hidden');
      }
    }
  }

  function showLoginForm() {
    switchAuthTab('login');
    document.getElementById('auth-tabs-container').classList.remove('hidden');
  }

  async function makeRequest(url, method = 'GET', body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) {
      headers['Authorization'] = `Bearer ${state.token}`;
    }
    
    const options = { method, headers, credentials: 'include' };
    if (body !== null && body !== undefined) {
      options.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(url, options);
      if (response.status === 204) return null;

      const text = await response.text();
      let data = {};
      if (text) {
        try {
          data = JSON.parse(text);
        } catch (parseErr) {
          throw new Error(response.ok ? 'Unexpected server response.' : 'API request failed');
        }
      }

      if (!response.ok) {
        const details = Array.isArray(data.details) ? data.details.join(' ') : '';
        throw new Error(details || data.message || 'API request failed');
      }
      return data;
    } catch (err) {
      console.error(`Request to ${url} failed:`, err);
      throw err;
    }
  }

  // Restore session using refresh cookies silently
  async function attemptSilentSessionRestore() {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({})
      });
      if (res.ok) {
        const data = await res.json();
        state.token = data.accessToken;
        
        // Grab own user profile
        const profileData = await makeRequest('/api/users/profile');
        state.me = profileData.user;
        
        showToast(`Welcome back, ${state.me.username}!`, 'success');
        enterAppView();
        return true;
      }
    } catch (e) {
      // Fail silently, require manual sign-in
    }
    return false;
  }

  // Automatic token refreshingloop
  function startTokenRefreshLoop() {
    if (tokenRefreshInterval) clearInterval(tokenRefreshInterval);
    tokenRefreshInterval = setInterval(async () => {
      try {
        const res = await makeRequest('/api/auth/refresh', 'POST', {});
        if (res && res.accessToken) {
          state.token = res.accessToken;
        }
      } catch (err) {
        showToast('Session expired. Please log in again.', 'warning');
        handleLogout();
      }
    }, 14 * 60 * 1000); // 14 mins
  }

  async function handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    showLoading(true);
    try {
      const data = await makeRequest('/api/auth/login', 'POST', { email, password });
      state.token = data.tokens.accessToken;
      state.me = data.user;
      
      showToast('Logged in successfully', 'success');
      enterAppView();
    } catch (err) {
      if (/verify your email/i.test(err.message || '')) {
        try {
          const otpData = await makeRequest('/api/auth/send-otp', 'POST', { email });
          showVerifyEmailForm(email, otpData.devOtp);
          showToast(otpData.devOtp ? `Your verification code is ${otpData.devOtp}` : 'Please verify your account to continue.', 'warning');
        } catch (otpErr) {
          showVerifyEmailForm(email);
          showToast(otpErr.message || 'Please verify your account to continue.', 'warning');
        }
      } else {
        showToast(err.message, 'error');
      }
    } finally {
      showLoading(false);
    }
  }

  async function handleSignup(event) {
    event.preventDefault();
    const username = document.getElementById('signup-username').value;
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;

    showLoading(true);
    try {
      const data = await makeRequest('/api/auth/signup', 'POST', { username, email, password });
      showVerifyEmailForm(email, data.devOtp);
      if (data.devOtp) {
        console.log(`[Local] Verification OTP: ${data.devOtp}`);
        showToast(`Your verification code is ${data.devOtp}`, 'success');
      } else {
        showToast('Verification code has been dispatched. Please check your email.', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    const email = DOM.verifyEmailTarget.textContent;
    const otp = DOM.otpCodeInput.value;

    showLoading(true);
    try {
      const data = await makeRequest('/api/auth/verify-email', 'POST', { email, otp });
      showToast('Email verified successfully! Logging you in...', 'success');
      
      // Auto-login: assign tokens & user profile to local state
      state.token = data.tokens.accessToken;
      state.me = data.user;
      
      // Redirect to main chat room application directly
      enterAppView();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function resendOtp() {
    const email = DOM.verifyEmailTarget.textContent;
    if (!email) {
      showToast('Email address is missing.', 'error');
      return;
    }
    showLoading(true);
    try {
      const data = await makeRequest('/api/auth/send-otp', 'POST', { email });
      if (data.devOtp) {
        showVerifyEmailForm(email, data.devOtp);
        console.log(`[Local] Resent Verification OTP: ${data.devOtp}`);
        showToast(`Your new verification code is ${data.devOtp}`, 'success');
      } else {
        showToast('A new verification code has been dispatched to your email.', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function handleForgotPassword(event) {
    event.preventDefault();
    const email = document.getElementById('forgot-email').value;

    showLoading(true);
    try {
      const data = await makeRequest('/api/auth/forgot-password', 'POST', { email });
      if (data.devResetToken) {
        showResetPasswordForm(data.devResetToken);
        showToast('Email sending is off. Set your new password below.', 'success');
      } else {
        showToast('Password reset instructions were sent if the email exists. Check your email for the reset link.', 'success');
        showLoginForm();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    const token = document.getElementById('reset-token')?.value
      || new URLSearchParams(window.location.search).get('token');
    const password = document.getElementById('reset-password')?.value || '';
    const confirmPassword = document.getElementById('reset-password-confirm')?.value || '';

    if (!token) {
      showToast('This reset link is missing or invalid. Please request a new one.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    showLoading(true);
    try {
      await makeRequest('/api/auth/reset-password', 'POST', { token, password });
      showToast('Password reset complete. Please sign in.', 'success');
      window.history.replaceState({}, document.title, '/');
      showLoginForm();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function handleLogout() {
    showLoading(true);
    try {
      if (socket) socket.disconnect();
      await makeRequest('/api/auth/logout', 'POST');
    } catch (e) {
      // Force logout on error anyway
    } finally {
      state.me = null;
      state.token = null;
      state.chats = [];
      state.activeChat = null;
      state.messages = [];
      if (tokenRefreshInterval) clearInterval(tokenRefreshInterval);
      
      localStorage.removeItem('activeChatId');
      localStorage.removeItem('adminActive');

      DOM.appSection.classList.add('hidden');
      DOM.adminSection.classList.add('hidden');
      DOM.authSection.classList.remove('hidden');
      showLoginForm();
      showLoading(false);
    }
  }

  async function enterAppView() {
    DOM.authSection.classList.add('hidden');
    
    // Bind profile metadata
    DOM.myUsername.textContent = state.me.username;
    DOM.myBio.textContent = state.me.bio || 'Tap to edit bio';
    setAvatar(DOM.myAvatar, state.me, 'Me');
    
    // Toggle admin trigger
    if (state.me.role?.name === 'admin') {
      DOM.adminDashboardBtn.classList.remove('hidden');
    } else {
      DOM.adminDashboardBtn.classList.add('hidden');
    }

    await loadNicknames(); // Load custom contact names!
    await bootstrapE2ee();

    startTokenRefreshLoop();
    connectSocket();
    await loadChats();

    // Restore active session state (Admin dashboard vs main chat dashboard)
    const isAdminActive = localStorage.getItem('adminActive') === 'true' && state.me.role?.name === 'admin';
    if (isAdminActive) {
      DOM.appSection.classList.add('hidden');
      DOM.adminSection.classList.remove('hidden');
      loadAdminMetrics();
      loadAdminReports();
      loadAdminUsers('');
    } else {
      DOM.appSection.classList.remove('hidden');
      DOM.adminSection.classList.add('hidden');
      
      // Auto-restore active chat selection on refresh
      const savedChatId = localStorage.getItem('activeChatId');
      if (savedChatId) {
        selectChat(Number(savedChatId));
      }
    }
  }

  // ================= SOCKET REAL-TIME LISTENERS =================

  function connectSocket() {
    if (socket) socket.disconnect();
    
    // Request permission for Web Notifications
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    
    socket = io({
      auth: { token: state.token }
    });

    socket.on('connect', () => {
      console.log('Socket.IO connection active.');
    });

    socket.on('errorMessage', (msg) => {
      showToast(msg, 'error');
    });

    socket.on('receive_message', async (message) => {
      message = await decryptIncomingMessage(message);

      // Trigger Web Notification under appropriate conditions
      if (message.senderId !== state.me.id) {
        const isNotActiveChat = !state.activeChat || state.activeChat.id !== message.chatId;
        const isPageHidden = document.hidden;
        
        if (isNotActiveChat || isPageHidden) {
          showDesktopNotification(message);
        }
      }

      // Add message if active
      if (state.activeChat && state.activeChat.id === message.chatId) {
        const wasEmpty = state.messages.length === 0;
        state.messages.push(message);
        if (wasEmpty) {
          renderMessagesPanel();
        } else {
          appendMessageBubble(message, { animate: true });
          scrollToBottom();
        }
        
        // Mark as seen
        socket.emit('message_seen', { chatId: message.chatId, messageId: message.id });
      }
      
      // Update sidebar list values
      loadChats();
    });

    socket.on('poll_updated', (message) => {
      sanitizeMessageData(message);
      if (!state.activeChat || state.activeChat.id !== message.chatId) return;

      const idx = state.messages.findIndex((m) => m.id === message.id);
      if (idx >= 0) {
        state.messages[idx] = { ...state.messages[idx], ...message, metadata: message.metadata };
      }

      const poll = message.metadata?.poll;
      if (poll?.allowMultiple) {
        pollDraftVotes[message.id] = (poll.options || [])
          .filter((opt) => (opt.votes || []).some((uid) => Number(uid) === Number(state.me.id)))
          .map((opt) => opt.id);
      }

      const bubble = document.querySelector(`[data-msg-id="${message.id}"]`);
      if (bubble) {
        const body = bubble.querySelector('.bubble-body');
        if (body) body.innerHTML = buildPollCardHtml(message);
      } else {
        renderMessagesPanel();
      }
    });

    socket.on('message_seen', (data) => {
      if (state.activeChat && state.activeChat.id === data.chatId) {
        const msg = state.messages.find(m => m.id === data.messageId);
        if (msg) {
          if (!msg.statusReads) msg.statusReads = [];
          let record = msg.statusReads.find(r => r.userId === data.userId);
          if (!record) {
            record = { userId: data.userId };
            msg.statusReads.push(record);
          }
          record.seenAt = data.seenAt;
          record.deliveredAt = data.seenAt;
        }

        const bubble = document.querySelector(`[data-msg-id="${data.messageId}"]`);
        if (bubble) {
          const ticks = bubble.querySelector('.ticks');
          if (ticks) {
            ticks.className = 'ticks seen';
            const two = ticks.querySelector('.tick-two');
            if (two) two.setAttribute('opacity', '1');
            else ticks.innerHTML = buildTickMarkup(true, true);
          }
        }

        // Animate for both sender and receiver when message is seen
        const isOwnMessage = msg ? msg.senderId === state.me.id : false;
        playMessageSeenAnimation(data.messageId, { isOwnMessage });
      }
    });

    socket.on('message_delivered', (data) => {
      if (state.activeChat && state.activeChat.id === data.chatId) {
        const msg = state.messages.find(m => m.id === data.messageId);
        if (msg) {
          if (!msg.statusReads) msg.statusReads = [];
          let record = msg.statusReads.find(r => r.userId === data.userId);
          if (!record) {
            record = { userId: data.userId };
            msg.statusReads.push(record);
          }
          record.deliveredAt = data.deliveredAt;
        }

        const bubble = document.querySelector(`[data-msg-id="${data.messageId}"]`);
        if (bubble) {
          const ticks = bubble.querySelector('.ticks');
          if (ticks && !ticks.classList.contains('seen')) {
            ticks.className = 'ticks delivered tick-pop';
            const two = ticks.querySelector('.tick-two');
            if (two) two.setAttribute('opacity', '1');
            else ticks.innerHTML = buildTickMarkup(true, false);
          }
        }
      }
    });

    socket.on('message_reaction', (data) => {
      // Find message and update reactions UI
      if (state.activeChat && state.activeChat.id === data.chatId) {
        const messageIndex = state.messages.findIndex(m => m.id === data.messageId);
        if (messageIndex !== -1) {
          let reactions = data.reactions;
          if (typeof reactions === 'string') {
            try {
              reactions = JSON.parse(reactions);
            } catch (e) {
              reactions = {};
            }
          }
          state.messages[messageIndex].reactions = reactions;
          renderMessageReactions(data.messageId, reactions);
        }
      }
    });



    socket.on('message_pinned', (data) => {
      // Handle pinned metadata changes
      if (state.activeChat && state.activeChat.id === data.chatId) {
        const msgId = data.messageId;
        const pinnedMsg = data.pinnedMessage ? sanitizeMessageData(data.pinnedMessage) : null;
        const isPinned = !!(pinnedMsg && pinnedMsg.metadata?.pinned);

        // Update pin state locally in-memory
        state.messages.forEach(m => {
          if (m.id === msgId) {
            m.metadata = pinnedMsg ? pinnedMsg.metadata : null;
          } else {
            if (m.metadata?.pinned) {
              m.metadata.pinned = false;
            }
          }
        });

        loadPinnedBanner(isPinned ? pinnedMsg : null);

        // Update DOM pin icon for the target message
        const bubble = document.querySelector(`[data-msg-id="${msgId}"]`);
        if (bubble) {
          const pinBtn = bubble.querySelector('[title="Pin Message"], [title="Unpin Message"]');
          if (pinBtn) {
            pinBtn.title = isPinned ? 'Unpin Message' : 'Pin Message';
            pinBtn.innerHTML = ChatIcons?.tint(ChatIcons.pin(14, isPinned), '#ec4899') || '';
          }
        }

        // Dynamically toggle the specific bubble's badge
        const indicator = document.getElementById(`pin-indicator-${msgId}`);
        if (indicator) {
          if (isPinned) {
            indicator.innerHTML = `
              <span class="pinned-bubble-badge" title="Pinned Message">
                ${ChatIcons?.tint(ChatIcons.pin(12, true), '#ec4899') || ''}
              </span>
            `;
          } else {
            indicator.innerHTML = '';
          }
        }

        // Reset all other pin icons and indicator badges in the DOM
        document.querySelectorAll('.message-bubble').forEach(el => {
          const elId = Number(el.dataset.msgId);
          if (elId !== msgId) {
            const btn = el.querySelector('[title="Unpin Message"]');
            if (btn) {
              btn.title = 'Pin Message';
              btn.innerHTML = ChatIcons?.tint(ChatIcons.pin(14, false), '#ec4899') || '';
            }
            const ind = document.getElementById(`pin-indicator-${elId}`);
            if (ind) ind.innerHTML = '';
          }
        });
      }
    });

    socket.on('typing', (data) => {
      if (state.activeChat && state.activeChat.id === data.chatId && data.userId !== state.me.id) {
        DOM.typingIndicatorText.textContent = `${data.username} is typing...`;
        DOM.typingIndicatorBox.classList.remove('hidden');
      }
    });

    socket.on('stop_typing', (data) => {
      if (state.activeChat && state.activeChat.id === data.chatId) {
        DOM.typingIndicatorBox.classList.add('hidden');
      }
    });

    socket.on('online', (data) => {
      state.onlineUsers.add(Number(data.userId));
      updateSidebarPresenceDots();
      if (state.activeChat && !state.activeChat.title) { // direct chat user is online
        const otherMember = state.activeChat.members.find(m => m.id !== state.me.id);
        if (otherMember && otherMember.id === Number(data.userId)) {
          DOM.activeChatPresence.textContent = 'Online';
          DOM.activeChatPresence.className = 'presence-online';
        }
      }
    });

    socket.on('offline', (data) => {
      state.onlineUsers.delete(Number(data.userId));
      updateSidebarPresenceDots();
      if (state.activeChat && !state.activeChat.title) {
        const otherMember = state.activeChat.members.find(m => m.id !== state.me.id);
        if (otherMember && otherMember.id === Number(data.userId)) {
          DOM.activeChatPresence.textContent = 'Offline';
          DOM.activeChatPresence.className = 'presence-offline';
        }
      }
    });

    socket.on('new_notification', (data) => {
      let title = 'Notification';
      let body = '';

      if (data) {
        if (data.title && data.body) {
          title = data.title;
          body = data.body;
        } else if (data.notification) {
          title = data.notification.title || title;
          body = data.notification.body || body;
        } else if (data.message) {
          title = data.message.title || title;
          body = data.message.body || body;
        }
      }

      if (body) {
        showToast(`${title}: ${body}`, 'info');
      }
    });

    socket.on('message_deleted', (data) => {
      if (state.activeChat) {
        state.messages = state.messages.filter(m => m.id !== data.id);
        renderMessagesPanel();
      }
    });

    socket.on('message_deleted_local', (data) => {
      if (state.activeChat) {
        state.messages = state.messages.filter(m => m.id !== data.id);
        renderMessagesPanel();
      }
    });
  }

  // ================= SIDEBAR SEARCH & CHAT FILTERING =================

  async function searchUsers(query) {
    const q = query.trim();
    if (!q) {
      DOM.searchResultsDropdown.classList.add('hidden');
      DOM.searchResultsDropdown.innerHTML = '';
      return;
    }

    try {
      const data = await makeRequest(`/api/users/search?q=${encodeURIComponent(q)}`);
      if (data && data.users && data.users.length) {
        DOM.searchResultsDropdown.innerHTML = '';
        data.users.forEach((user) => {
          const displayName = state.nicknames[user.id] || user.username;
          const item = document.createElement('div');
          item.className = 'search-result-item';
          item.innerHTML = `
            ${avatarMarkup(user, 'avatar-small')}
            <div class="meta">
              <strong>${sanitize(displayName)}</strong>
              <span>${sanitize(user.email)}</span>
            </div>
          `;
          item.onclick = () => selectOrCreateDirectChat(user);
          DOM.searchResultsDropdown.appendChild(item);
        });
        DOM.searchResultsDropdown.classList.remove('hidden');
      } else {
        DOM.searchResultsDropdown.innerHTML = '<div class="search-empty">No contacts found</div>';
        DOM.searchResultsDropdown.classList.remove('hidden');
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function selectOrCreateDirectChat(targetUser) {
    DOM.searchResultsDropdown.classList.add('hidden');
    DOM.userSearchInput.value = '';

    showLoading(true);
    try {
      // Find if we already have a direct chat with this member
      let existing = state.chats.find(c => {
        if (c.type !== 'direct') return false;
        return c.members.some(m => m.id === targetUser.id);
      });

      if (existing) {
        selectChat(existing.id);
      } else {
        const result = await makeRequest('/api/chat/create', 'POST', {
          type: 'direct',
          memberIds: [targetUser.id]
        });
        await loadChats();
        selectChat(result.chat.id);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  function switchChatFilter(filter) {
    state.currentFilter = filter;
    if (filter === 'active') {
      DOM.tabChatsActive.classList.add('active');
      DOM.tabChatsArchived.classList.remove('active');
    } else {
      DOM.tabChatsActive.classList.remove('active');
      DOM.tabChatsArchived.classList.add('active');
    }
    renderChatsList();
  }

  async function loadChats() {
    try {
      const data = await makeRequest('/api/chat/list');
      state.chats = data.chats || [];
      renderChatsList();
    } catch (err) {
      console.error('Failed to load active chats', err);
    }
  }

  function renderChatsList() {
    DOM.chatListContainer.innerHTML = '';
    
    // Filter chats based on tab
    const filtered = state.chats.filter(c => {
      // Find the member record for current user
      const member = c.chatMembers?.find(m => m.userId === state.me.id);
      const isArchived = member && member.archivedAt;
      return state.currentFilter === 'active' ? !isArchived : isArchived;
    });

    if (!filtered.length) {
      DOM.chatListContainer.innerHTML = `
        <div class="empty-state">
          <p>No conversations found</p>
          <p class="sub">${state.currentFilter === 'active' ? 'Use the search bar to find users' : 'No archived messages'}</p>
        </div>
      `;
      return;
    }

    filtered.forEach((chat) => {
      const isGroup = chat.type === 'group';
      let title = chat.title || 'Group Chat';
      let avatarEntity = { title, imageUrl: chat.imageUrl };
      let isOnline = false;

      if (!isGroup) {
        const other = chat.members.find(m => m.id !== state.me.id);
        if (other) {
          title = state.nicknames[other.id] || other.username;
          avatarEntity = other;
          isOnline = state.onlineUsers.has(other.id);
        }
      }

      const activeClass = state.activeChat && state.activeChat.id === chat.id ? 'active' : '';

      const card = document.createElement('div');
      card.className = `chat-card ${activeClass}`;
      card.innerHTML = `
        <div class="avatar-wrapper">
          ${avatarMarkup(avatarEntity, 'avatar', title)}
          <span class="online-indicator ${isOnline ? 'online' : 'offline'}"></span>
        </div>
        <div class="chat-card-meta">
          <div class="first-row">
            <h4>${sanitize(title)}</h4>
            <span>${chat.lastMessageAt ? formatTime(chat.lastMessageAt) : ''}</span>
          </div>
          <div class="second-row">
            <p class="preview-text">${isGroup ? 'Group Chat' : 'Direct Message'}</p>
          </div>
        </div>
      `;
      card.onclick = () => selectChat(chat.id);
      DOM.chatListContainer.appendChild(card);
    });
  }

  function updateSidebarPresenceDots() {
    // Re-render sidebar cards slightly to preserve active status but update indicator colors
    const cards = DOM.chatListContainer.querySelectorAll('.chat-card');
    cards.forEach((card, index) => {
      // Find corresponding chat in list
      const chat = state.chats[index];
      if (!chat) return;

      const isGroup = chat.type === 'group';
      if (!isGroup) {
        const other = chat.members.find(m => m.id !== state.me.id);
        if (other) {
          const online = state.onlineUsers.has(other.id);
          const dot = card.querySelector('.online-indicator');
          if (dot) {
            dot.className = `online-indicator ${online ? 'online' : 'offline'}`;
          }
        }
      }
    });
  }

  // ================= DYNAMIC ACTIVE CHAT SCREEN =================

  async function selectChat(chatId) {
    showLoading(true);
    try {
      localStorage.setItem('activeChatId', chatId);
      const data = await makeRequest(`/api/chat/${chatId}`);
      state.activeChat = data.chat;

      // Toggle layout views
      DOM.chatPlaceholderView.classList.add('hidden');
      DOM.chatActiveView.classList.remove('remove', 'hidden');
      DOM.detailPanelContainer.classList.add('hidden'); // Close details on chat switch

      pendingAttachments.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      pendingAttachments = [];
      renderPendingAttachments();
      closeComposerPopovers();
      cancelVoiceRecording();
      updateComposerActionButtons();
      
      // Make chat view active on mobile/tablet screens
      if (DOM.appContainer) {
        DOM.appContainer.classList.add('chat-active-mobile');
      }
      DOM.chatViewContainer.classList.add('active-mobile');

      // Connect rooms
      socket.emit('join_chat', { chatId });

      // Render Header Details
      const isGroup = state.activeChat.type === 'group';
      let title = state.activeChat.title || 'Group';
      let avatarEntity = { title, imageUrl: state.activeChat.imageUrl };
      let presenceText = 'Offline';

      if (!isGroup) {
        const other = state.activeChat.members.find(m => m.id !== state.me.id);
        if (other) {
          title = state.nicknames[other.id] || other.username;
          avatarEntity = other;
          presenceText = state.onlineUsers.has(other.id) ? 'Online' : 'Offline';
        }
      } else {
        presenceText = `${state.activeChat.members.length} participants`;
      }

      DOM.activeChatTitle.textContent = title;
      setAvatar(DOM.activeChatAvatar, avatarEntity, title);
      DOM.activeChatPresence.textContent = presenceText;
      DOM.activeChatPresence.className = presenceText === 'Online' ? 'presence-online' : 'presence-offline';
      updateE2eeBadge();

      // Set archive button icon
      const memberRecord = state.activeChat.chatMembers?.find(m => m.userId === state.me.id);
      if (memberRecord && memberRecord.archivedAt) {
        DOM.archiveChatBtn.innerHTML = ChatIcons?.tint(ChatIcons.unarchive(18), '#10b981') || '';
        DOM.archiveChatBtn.title = 'Unarchive Chat';
      } else {
        DOM.archiveChatBtn.innerHTML = ChatIcons?.archive(18) || '';
        DOM.archiveChatBtn.title = 'Archive Chat';
      }

      // Fetch messages
      const msgData = await makeRequest(`/api/messages/${chatId}`);
      const messages = Array.isArray(msgData) ? msgData : (msgData.messages || []);
      // Reverse array to show chronological order (newest at bottom)
      const ordered = messages.reverse();
      state.messages = await Promise.all(ordered.map((m) => decryptIncomingMessage(m)));
      
      renderMessagesPanel();
      
      // Determine if there is a pinned message in the current list
      const pinned = state.messages.find(m => m.metadata?.pinned);
      loadPinnedBanner(pinned);

      // Render side details panel values
      loadSideDetailsPanel();
      
      // Emit seen alerts for all messages that are unread
      state.messages.forEach((msg) => {
        if (msg.senderId !== state.me.id) {
          socket.emit('message_seen', { chatId: msg.chatId, messageId: msg.id });
        }
      });
      
      renderChatsList(); // Highlight selected chat
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  function renderMessagesPanel() {
    DOM.messagesPanelContainer.innerHTML = '';
    
    if (!state.messages.length) {
      DOM.messagesPanelContainer.innerHTML = `
        <div class="messages-empty">
          <p>No messages yet</p>
          <p class="sub">Send a message to start conversation!</p>
        </div>
      `;
      return;
    }

    let lastDate = '';
    state.messages.forEach((message) => {
      // Date Separator
      const dateStr = new Date(message.createdAt).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
      if (dateStr !== lastDate) {
        const separator = document.createElement('div');
        separator.className = 'date-separator';
        separator.innerHTML = `<span>${dateStr}</span>`;
        DOM.messagesPanelContainer.appendChild(separator);
        lastDate = dateStr;
      }

      appendMessageBubble(message, { animate: false });
    });

    scrollToBottom();
  }

  function isStandaloneEmojiText(text) {
    if (!text || typeof text !== 'string') return { ok: false, count: 0, text: '' };
    const trimmed = text.trim();
    if (!trimmed || trimmed.startsWith('::attachment::') || trimmed.startsWith('{')) {
      return { ok: false, count: 0, text: trimmed };
    }
    try {
      const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
      const graphemes = [...segmenter.segment(trimmed)]
        .map((s) => s.segment)
        .filter((g) => g.trim().length > 0);
      if (graphemes.length < 1 || graphemes.length > 3) {
        return { ok: false, count: graphemes.length, text: trimmed };
      }
      const emojiLike = /^(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u2600-\u27BF])(?:\uFE0F)?(?:\u200D(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u2600-\u27BF])(?:\uFE0F)?)*$/u;
      const ok = graphemes.every((g) => emojiLike.test(g));
      return { ok, count: graphemes.length, text: trimmed };
    } catch (e) {
      const compact = trimmed.replace(/\s/g, '');
      const ok = /^[\p{Extended_Pictographic}\p{Emoji}\uFE0F\u200D]{1,12}$/u.test(compact) && compact.length <= 12;
      return { ok, count: ok ? 1 : 0, text: trimmed };
    }
  }

  function buildTickMarkup(isDelivered, isSeen) {
    const stateClass = isSeen ? 'seen' : (isDelivered ? 'delivered' : 'sent');
    const label = isSeen ? 'Seen' : (isDelivered ? 'Delivered' : 'Sent');
    return `
      <span class="ticks ${stateClass}" title="${label}" aria-label="${label}">
        <svg class="tick-svg" viewBox="0 0 16 11" width="16" height="11" aria-hidden="true">
          <path class="tick-one" d="M1.5 5.8 L4.2 8.5 L9.8 2.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path>
          <path class="tick-two" d="M5.2 5.8 L7.9 8.5 L14.5 2.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity="${isDelivered || isSeen ? '1' : '0'}"></path>
        </svg>
      </span>
    `;
  }

  function playEmojiEnterAnimation(bubble) {
    const emojiEl = bubble?.querySelector('.solo-emoji');
    if (!emojiEl) return;
    emojiEl.classList.remove('emoji-pop', 'emoji-seen-bounce');
    void emojiEl.offsetWidth;
    emojiEl.classList.add('emoji-pop');
  }

  function playMessageSeenAnimation(messageId, { isOwnMessage } = {}) {
    const bubble = document.querySelector(`[data-msg-id="${messageId}"]`);
    if (!bubble) return;

    bubble.classList.remove('seen-flash');
    void bubble.offsetWidth;
    bubble.classList.add('seen-flash');

    const ticks = bubble.querySelector('.ticks');
    if (ticks && isOwnMessage) {
      ticks.classList.remove('tick-pop');
      void ticks.offsetWidth;
      ticks.classList.add('seen', 'tick-pop');
      const two = ticks.querySelector('.tick-two');
      if (two) two.setAttribute('opacity', '1');
    }

    const emojiEl = bubble.querySelector('.solo-emoji');
    if (emojiEl) {
      emojiEl.classList.remove('emoji-seen-bounce', 'emoji-pop');
      void emojiEl.offsetWidth;
      emojiEl.classList.add('emoji-seen-bounce');
    }

    window.setTimeout(() => {
      bubble.classList.remove('seen-flash');
      ticks?.classList.remove('tick-pop');
    }, 1200);
  }

  function appendMessageBubble(message, options = {}) {
    const { animate = true } = options;
    const isOwn = message.senderId === state.me.id;
    const bubble = document.createElement('div');
    bubble.className = `message-bubble ${isOwn ? 'own' : 'incoming'}${animate ? ' msg-enter' : ''}`;
    bubble.dataset.msgId = message.id;

    let headerStr = '';
    if (!isOwn && state.activeChat.type === 'group') {
      const senderName = message.sender?.username || 'Member';
      headerStr = `<strong class="sender-name">${sanitize(senderName)}</strong>`;
    }
    if (message.metadata?.e2ee) {
      headerStr += `<span class="e2ee-msg-badge" title="End-to-end encrypted">${ChatIcons?.lock(12) || ''}</span>`;
    }

    let replyStr = '';
    if (message.replyToMessageId && message.replyTo) {
      const isReplyDeleted = !!message.replyTo.deletedForEveryoneAt;
      let replyBodyText = isReplyDeleted
        ? '<i>This message was deleted</i>'
        : (message.replyTo.body || 'File attachment');
      if (!isReplyDeleted) {
        if (message.replyTo._e2eeFailed) replyBodyText = 'Encrypted message';
        else if (message.replyTo.body?.startsWith('::attachment::')) replyBodyText = 'Attachment';
        else {
          const replyEmoji = isStandaloneEmojiText(message.replyTo.body);
          if (replyEmoji.ok) replyBodyText = replyEmoji.text;
        }
      }

      replyStr = `
        <div class="reply-quote" onclick="${isReplyDeleted ? 'event.stopPropagation()' : `scrollToMessage(${message.replyToMessageId})`}">
          <div class="reply-quote-header">
            ${ChatIcons?.reply(12) || ''}
            <strong>${sanitize(message.replyTo.sender?.username || 'User')}</strong>
          </div>
          <p>${isReplyDeleted ? replyBodyText : sanitize(replyBodyText)}</p>
        </div>
      `;
    }

    let contentStr = '';
    let isSoloEmoji = false;
    const emojiInfo = (message.type === 'text' || message.type === 'emoji') && !message.metadata?.contact
      ? isStandaloneEmojiText(message.body)
      : { ok: false };

    if (message.type === 'poll' || message.metadata?.poll) {
      contentStr = buildPollCardHtml(message);
    } else if (message.metadata?.contact) {
      contentStr = buildContactCardHtml(message.metadata.contact);
    } else {
      contentStr = buildMessageAttachmentHtml(message);
    }

    if (emojiInfo.ok && !contentStr) {
      isSoloEmoji = true;
      bubble.classList.add('solo-emoji-bubble');
      contentStr = `<div class="solo-emoji solo-emoji-count-${emojiInfo.count}" aria-label="emoji">${sanitize(emojiInfo.text)}</div>`;
    } else if (message.body && message.type === 'text' && !message.metadata?.contact) {
      contentStr += `<p class="message-text-content">${sanitize(message.body)}</p>`;
    } else if (message.body && message.type === 'emoji') {
      contentStr += `<p class="message-text-content">${sanitize(message.body)}</p>`;
    } else if (message.body && message.body.startsWith('::attachment::')) {
      try {
        const att = JSON.parse(message.body.replace('::attachment::', ''));
        if (att.caption) {
          contentStr += `<p class="message-text-content">${sanitize(att.caption)}</p>`;
        }
      } catch (e) {
        if (!contentStr) {
          contentStr += `<p class="message-text-content">${sanitize(message.body)}</p>`;
        }
      }
    }

    let forwardStr = '';
    if (message.metadata?.forwarded) {
      forwardStr = `<span class="forward-label">${ChatIcons?.forward(12) || ''} Forwarded</span>`;
    }

    let ticksStr = '';
    let isSeen = false;
    let isDelivered = false;
    if (isOwn) {
      const otherReads = (message.statusReads || []).filter(r => r.userId !== state.me.id);
      if (otherReads.length > 0) {
        isSeen = otherReads.every(r => r.seenAt !== null);
        isDelivered = otherReads.some(r => r.deliveredAt !== null);
      }
      ticksStr = buildTickMarkup(isDelivered, isSeen);
    }

    let pinIndicatorStr = '';
    if (message.metadata?.pinned) {
      pinIndicatorStr = `
        <span class="pinned-bubble-badge" title="Pinned Message">
          ${ChatIcons?.tint(ChatIcons.pin(12, true), '#ec4899') || ''}
        </span>
      `;
    }

    bubble.innerHTML = `
      ${headerStr}
      ${replyStr}
      ${forwardStr}
      <div class="bubble-body">
        ${contentStr}
      </div>
      <div class="bubble-footer">
        <span class="pinned-indicator-container" id="pin-indicator-${message.id}">
          ${pinIndicatorStr}
        </span>
        <span class="timestamp">${formatTime(message.createdAt)}</span>
        ${ticksStr}
      </div>
      <div class="reactions-badge-container" id="reactions-container-${message.id}"></div>
      ${state.bulkSelectMode ? '' : `
      <div class="message-hover-actions">
        <button class="msg-action-item" onclick="initiateMessageReply(${message.id})" title="Reply">
          ${ChatIcons?.tint(ChatIcons.reply(14), '#818cf8') || ''}
        </button>
        <button class="msg-action-item" onclick="toggleReactionPicker(event, ${message.id})" title="React with Emoji">
          ${ChatIcons?.tint(ChatIcons.react(14), '#f59e0b') || ''}
        </button>
        <button class="msg-action-item" onclick="initiateMessageForward(${message.id})" title="Forward Message">
          ${ChatIcons?.tint(ChatIcons.forward(14), '#10b981') || ''}
        </button>
        ${isOwn && message.type !== 'poll' ? `
        <button class="msg-action-item" onclick="initiateMessageEdit(${message.id})" title="Edit Message">
          ${ChatIcons?.tint(ChatIcons.edit(14), '#06b6d4') || ''}
        </button>` : ''}
        ${isOwn || state.me.role?.name === 'admin' ? `
        <button class="msg-action-item danger" onclick="deleteMessage(${message.id})" title="Delete Message">
          ${ChatIcons?.tint(ChatIcons.trash(14), '#ef4444') || ''}
        </button>` : ''}
        <button class="msg-action-item" onclick="toggleMessagePin(${message.id})" title="${message.metadata?.pinned ? 'Unpin Message' : 'Pin Message'}">
          ${ChatIcons?.tint(ChatIcons.pin(14, !!message.metadata?.pinned), '#ec4899') || ''}
        </button>
      </div>`}
    `;

    if (isSoloEmoji) bubble.dataset.soloEmoji = '1';

    const wrapper = document.createElement('div');
    const isSelected = state.bulkSelectMode && state.selectedMessages.has(message.id);
    wrapper.className = `message-wrapper ${isOwn ? 'own' : 'incoming'}${isSoloEmoji ? ' solo-emoji-wrap' : ''}${state.bulkSelectMode ? ' select-mode' : ''}${isSelected ? ' is-selected' : ''}`;

    if (state.bulkSelectMode) {
      const checkboxContainer = document.createElement('div');
      checkboxContainer.className = 'bulk-select-checkbox-container';
      checkboxContainer.innerHTML = `
        <input type="checkbox" ${isSelected ? 'checked' : ''} aria-label="Select message">
      `;
      const checkbox = checkboxContainer.querySelector('input');
      checkbox.addEventListener('click', (e) => e.stopPropagation());
      checkbox.addEventListener('change', () => toggleSelectMessage(message.id));
      checkboxContainer.addEventListener('click', (e) => e.stopPropagation());
      wrapper.appendChild(checkboxContainer);
      wrapper.addEventListener('click', (e) => {
        if (e.target.closest('a, button, input, video, audio, .poll-card, .contact-card')) return;
        toggleSelectMessage(message.id);
      });
    }

    wrapper.appendChild(bubble);
    DOM.messagesPanelContainer.appendChild(wrapper);
    renderMessageReactions(message.id, message.reactions);

    if (animate && isSoloEmoji) {
      requestAnimationFrame(() => playEmojiEnterAnimation(bubble));
    }
  }

  function renderMessageReactions(msgId, reactions = {}) {
    const container = document.getElementById(`reactions-container-${msgId}`);
    if (!container) return;
    container.innerHTML = '';

    reactions = safeParseJSON(reactions);
    if (!reactions || typeof reactions !== 'object') reactions = {};
    
    const entries = Object.entries(reactions);
    if (!entries.length) return;

    // Group reactions by count
    const counts = {};
    entries.forEach(([uid, emoji]) => {
      counts[emoji] = (counts[emoji] || 0) + 1;
    });

    Object.entries(counts).forEach(([emoji, num]) => {
      const badge = document.createElement('span');
      badge.className = 'reaction-badge';
      badge.innerHTML = `${emoji} <sub>${num}</sub>`;
      badge.onclick = (e) => {
        e.stopPropagation();
        submitMessageReaction(msgId, emoji);
      };
      container.appendChild(badge);
    });
  }

  function scrollToBottom() {
    DOM.messagesPanelContainer.scrollTop = DOM.messagesPanelContainer.scrollHeight;
  }

  function scrollToMessage(msgId) {
    const bubble = document.querySelector(`[data-msg-id="${msgId}"]`);
    if (bubble) {
      bubble.scrollIntoView({ behavior: 'smooth', block: 'center' });
      bubble.classList.add('highlight-animation');
      setTimeout(() => bubble.classList.remove('highlight-animation'), 2000);
    }
  }

  // ================= REACTION PICKER & SYSTEM ACTIONS =================

  function toggleReactionPicker(event, msgId) {
    event.stopPropagation();
    
    // Quick picker creation
    const existing = document.getElementById('quick-reaction-picker');
    if (existing) existing.remove();

    const picker = document.createElement('div');
    picker.id = 'quick-reaction-picker';
    picker.className = 'quick-reaction-picker';
    
    const emojis = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '🎉'];
    emojis.forEach((emoji) => {
      const btn = document.createElement('span');
      btn.textContent = emoji;
      btn.onclick = () => {
        submitMessageReaction(msgId, emoji);
        picker.remove();
      };
      picker.appendChild(btn);
    });

    document.body.appendChild(picker);
    
    // Position picker near cursor
    picker.style.top = `${event.clientY - 45}px`;
    picker.style.left = `${event.clientX - 100}px`;

    // Click outside listener
    const closeHandler = () => {
      picker.remove();
      document.removeEventListener('click', closeHandler);
    };
    setTimeout(() => document.addEventListener('click', closeHandler), 10);
  }

  async function submitMessageReaction(messageId, emoji) {
    try {
      // Toggle reaction via POST or emit socket
      socket.emit('react_to_message', { messageId, emoji });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function initiateMessageReply(msgId) {
    const msg = state.messages.find(m => m.id === msgId);
    if (!msg) return;

    state.replyTo = msg;
    const emojiInfo = isStandaloneEmojiText(msg.body);
    DOM.replyPreviewText.textContent = emojiInfo.ok
      ? emojiInfo.text
      : (msg.body?.startsWith('::attachment::') ? 'Attachment' : (msg.body || 'Attachment file'));
    DOM.replyPreviewBanner.classList.remove('hidden');
    DOM.messageInputBox.focus();
  }

  function cancelMessageReply() {
    state.replyTo = null;
    DOM.replyPreviewBanner.classList.add('hidden');
  }

  // Store original message bodies for cancel restore
  const editingMessages = {};

  function initiateMessageEdit(msgId) {
    const msg = state.messages.find(m => m.id === msgId);
    if (!msg) return;

    // Cancel all other open inline editors first to ensure only one edit is active at a time
    Object.keys(editingMessages).forEach((openMsgId) => {
      cancelInlineEdit(Number(openMsgId));
    });

    const bubble = document.querySelector(`[data-msg-id="${msgId}"]`);
    if (!bubble) return;

    const bodyContainer = bubble.querySelector('.bubble-body');
    if (!bodyContainer) return;

    // If already editing, don't nest it
    if (bodyContainer.querySelector('.inline-edit-container')) return;

    // Save original content in case of cancel
    editingMessages[msgId] = bodyContainer.innerHTML;

    // Render the beautiful inline editor (defaulting null bodies to empty strings)
    bodyContainer.innerHTML = `
      <div class="inline-edit-container">
        <textarea class="inline-edit-textarea" id="edit-textarea-${msgId}">${sanitize(msg.body || '')}</textarea>
        <div class="inline-edit-actions">
          <button class="btn btn-tiny btn-primary" onclick="saveInlineEdit(${msgId})">Save</button>
          <button class="btn btn-tiny btn-secondary" onclick="cancelInlineEdit(${msgId})">Cancel</button>
        </div>
      </div>
    `;

    // Focus the textarea and select the text
    const textarea = document.getElementById(`edit-textarea-${msgId}`);
    if (textarea) {
      textarea.focus();
      textarea.select();
      
      // Allow Enter to save, Shift+Enter to newline, Escape to cancel
      textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          saveInlineEdit(msgId);
        } else if (e.key === 'Escape') {
          cancelInlineEdit(msgId);
        }
      });
    }
  }

  async function saveInlineEdit(msgId) {
    const textarea = document.getElementById(`edit-textarea-${msgId}`);
    if (!textarea) return;

    const newBody = textarea.value.trim();
    if (!newBody) {
      showToast('Message content cannot be empty.', 'warning');
      return;
    }

    const originalHtml = editingMessages[msgId];
    delete editingMessages[msgId];

    showLoading(true);
    try {
      await makeRequest(`/api/messages/${msgId}`, 'PUT', { body: newBody });
      showToast('Message updated successfully.', 'success');
      
      // Update state locally
      const idx = state.messages.findIndex(m => m.id === msgId);
      if (idx !== -1) {
        state.messages[idx].body = newBody;
      }
      
      // Re-render complete messages panel to sync views cleanly
      renderMessagesPanel();
    } catch (err) {
      showToast(err.message, 'error');
      // Restore original if failed
      const bubble = document.querySelector(`[data-msg-id="${msgId}"]`);
      if (bubble) {
        const bodyContainer = bubble.querySelector('.bubble-body');
        if (bodyContainer && originalHtml) {
          bodyContainer.innerHTML = originalHtml;
        }
      }
    } finally {
      showLoading(false);
    }
  }

  function cancelInlineEdit(msgId) {
    const originalHtml = editingMessages[msgId];
    if (!originalHtml) return;
    delete editingMessages[msgId];

    const bubble = document.querySelector(`[data-msg-id="${msgId}"]`);
    if (bubble) {
      const bodyContainer = bubble.querySelector('.bubble-body');
      if (bodyContainer) {
        bodyContainer.innerHTML = originalHtml;
      }
    }
  }

  async function deleteMessage(msgId) {
    const msg = state.messages.find(m => m.id === msgId);
    if (!msg) return;

    const isOwn = msg.senderId === state.me.id;
    const isAdmin = state.me.role?.name === 'admin';

    let forEveryone = false;
    if (isOwn || isAdmin) {
      const choice = confirm('Delete this message for everyone? (Click Cancel to delete just for yourself)');
      forEveryone = choice;
    } else {
      if (!confirm('Are you sure you want to delete this message?')) return;
      forEveryone = false;
    }
    
    showLoading(true);
    try {
      await makeRequest(`/api/messages/${msgId}?forEveryone=${forEveryone}`, 'DELETE');
      showToast('Message deleted.', 'success');
      
      // Update state locally
      state.messages = state.messages.filter(m => m.id !== msgId);
      renderMessagesPanel();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function toggleMessagePin(msgId) {
    try {
      // Toggle message pin API
      const res = await makeRequest(`/api/messages/${msgId}/pin`, 'POST');
      showToast('Pinned message status updated.', 'success');
      
      const updatedMessage = res.message ? sanitizeMessageData(res.message) : null;
      const isPinned = !!(updatedMessage && updatedMessage.metadata?.pinned);

      state.messages.forEach(m => {
        if (m.id === msgId) {
          m.metadata = updatedMessage ? updatedMessage.metadata : null;
        } else {
          if (m.metadata?.pinned) {
            m.metadata.pinned = false;
          }
        }
      });
      
      const pinned = state.messages.find(m => m.metadata?.pinned);
      loadPinnedBanner(pinned);

      // Dynamically update the specific bubble's pin icon in the DOM to avoid scrolling the user!
      const bubble = document.querySelector(`[data-msg-id="${msgId}"]`);
      if (bubble) {
        const pinBtn = bubble.querySelector('[title="Pin Message"], [title="Unpin Message"]');
        if (pinBtn) {
          pinBtn.title = isPinned ? 'Unpin Message' : 'Pin Message';
          pinBtn.innerHTML = ChatIcons?.tint(ChatIcons.pin(14, isPinned), '#ec4899') || '';
        }
      }

      // Dynamically toggle the specific bubble's badge
      const indicator = document.getElementById(`pin-indicator-${msgId}`);
      if (indicator) {
        if (isPinned) {
          indicator.innerHTML = `
            <span class="pinned-bubble-badge" title="Pinned Message">
              ${ChatIcons?.tint(ChatIcons.pin(12, true), '#ec4899') || ''}
            </span>
          `;
        } else {
          indicator.innerHTML = '';
        }
      }

      // Also reset other pin buttons and indicator badges in the DOM (since only one message can be pinned at a time)
      document.querySelectorAll('.message-bubble').forEach(el => {
        const elId = Number(el.dataset.msgId);
        if (elId !== msgId) {
          const btn = el.querySelector('[title="Unpin Message"]');
          if (btn) {
            btn.title = 'Pin Message';
            btn.innerHTML = ChatIcons?.tint(ChatIcons.pin(14, false), '#ec4899') || '';
          }
          const ind = document.getElementById(`pin-indicator-${elId}`);
          if (ind) ind.innerHTML = '';
        }
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
  function loadPinnedBanner(pinnedMsg) {
    if (pinnedMsg) {
      sanitizeMessageData(pinnedMsg);
    }
    if (pinnedMsg && pinnedMsg.metadata?.pinned) {
      DOM.pinnedBannerText.textContent = pinnedMsg.body || 'Attachment';
      DOM.pinnedBannerText.onclick = () => scrollToMessage(pinnedMsg.id);
      DOM.pinnedMessageBanner.classList.remove('hidden');
    } else {
      DOM.pinnedMessageBanner.classList.add('hidden');
    }
  }

  async function unpinCurrentPinnedMessage() {
    const pinned = state.messages.find(m => m.metadata?.pinned);
    if (pinned) {
      await toggleMessagePin(pinned.id);
    }
  }

  function initiateMessageForward(msgId) {
    const msg = state.messages.find(m => m.id === msgId);
    if (!msg) return;

    DOM.forwardConversationsList.innerHTML = '';
    DOM.forwardModal.classList.remove('hidden');

    state.chats.forEach((chat) => {
      const isGroup = chat.type === 'group';
      let title = chat.title || 'Group Chat';
      if (!isGroup) {
        const other = chat.members.find(m => m.id !== state.me.id);
        if (other) title = other.username;
      }

      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'forward-target-item';
      item.innerHTML = `
        <div class="forward-target-meta">
          <strong>${sanitize(title)}</strong>
          <span>${isGroup ? 'Group chat' : 'Direct chat'}</span>
        </div>
        <span class="forward-target-cta">Send</span>
      `;
      item.onclick = () => submitForwardMessage(msgId, chat.id);
      DOM.forwardConversationsList.appendChild(item);
    });
  }

  async function submitForwardMessage(messageId, toChatId) {
    DOM.forwardModal.classList.add('hidden');
    showLoading(true);
    try {
      const original = state.messages.find((m) => m.id === messageId);
      if (original?.metadata?.e2ee || original?._e2eeDecrypted) {
        let chat = state.chats.find((c) => c.id === toChatId);
        if (!chat?.members) {
          const data = await makeRequest(`/api/chat/${toChatId}`);
          chat = data.chat;
        }
        if (!window.ChatE2EE.chatSupportsE2ee(chat)) {
          throw new Error('Cannot forward encrypted message: destination chat is not fully E2EE-ready.');
        }
        const plaintext = original.body || '';
        const members = chat.members || [];
        const withSelf = members.some((m) => Number(m.id) === Number(state.me.id))
          ? members
          : [...members, { id: state.me.id, publicKey: window.ChatE2EE.getPublicKeyString() }];
        const encrypted = await window.ChatE2EE.encryptTextForChat(plaintext, withSelf);
        await makeRequest('/api/messages/send', 'POST', {
          chatId: toChatId,
          type: original.type || 'text',
          body: encrypted.body,
          mediaUrl: original.type === 'gif' ? null : (original.mediaUrl || null),
          metadata: {
            ...encrypted.metadata,
            forwarded: true,
            forwardedFrom: original.id
          }
        });
        showToast('Encrypted message forwarded.', 'success');
      } else {
        await makeRequest(`/api/messages/${messageId}/forward`, 'POST', { toChatId });
        showToast('Message forwarded.', 'success');
      }

      await loadChats();

      if (state.activeChat && state.activeChat.id === toChatId) {
        await selectChat(toChatId);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  function closeForwardModal() {
    DOM.forwardModal.classList.add('hidden');
  }

  // ================= MESSAGE COMPOSER & FILE UPLOADS =================

  function closeComposerPopovers(except) {
    const popovers = [DOM.emojiPopover, DOM.gifPopover, DOM.attachMenu];
    popovers.forEach((el) => {
      if (el && el !== except) {
        el.classList.add('hidden');
      }
    });
    document.querySelector('.composer-btn-attach')?.setAttribute('aria-expanded', 'false');
  }

  function toggleAttachMenu(event) {
    event?.stopPropagation();
    const isOpen = !DOM.attachMenu?.classList.contains('hidden');
    closeComposerPopovers();
    if (!isOpen) {
      DOM.attachMenu?.classList.remove('hidden');
      document.querySelector('.composer-btn-attach')?.setAttribute('aria-expanded', 'true');
    }
  }

  function triggerAttachPicker(type) {
    closeComposerPopovers();
    if (!state.activeChat) {
      showToast('Select a chat first.', 'info');
      return;
    }

    if (type === 'document') {
      DOM.documentFileInput?.click();
    } else if (type === 'media') {
      DOM.mediaFileInput?.click();
    } else if (type === 'camera') {
      DOM.cameraFileInput?.click();
    } else if (type === 'audio') {
      DOM.audioFileInput?.click();
    } else if (type === 'contact') {
      openContactShareModal();
    } else if (type === 'poll') {
      openPollCreateModal();
    }
  }

  function openPollCreateModal() {
    if (!DOM.pollCreateModal) return;
    if (DOM.pollQuestionInput) DOM.pollQuestionInput.value = '';
    if (DOM.pollAllowMultiple) DOM.pollAllowMultiple.checked = false;
    if (DOM.pollOptionsList) {
      DOM.pollOptionsList.innerHTML = `
        <input type="text" class="poll-option-input" maxlength="100" placeholder="Option 1">
        <input type="text" class="poll-option-input" maxlength="100" placeholder="Option 2">
      `;
    }
    updatePollAddOptionButton();
    DOM.pollCreateModal.classList.remove('hidden');
    DOM.pollQuestionInput?.focus();
  }

  function closePollCreateModal() {
    DOM.pollCreateModal?.classList.add('hidden');
  }

  function addPollOptionField() {
    if (!DOM.pollOptionsList) return;
    const count = DOM.pollOptionsList.querySelectorAll('.poll-option-input').length;
    if (count >= 12) {
      showToast('Maximum 12 options allowed.', 'info');
      return;
    }
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'poll-option-input';
    input.maxLength = 100;
    input.placeholder = `Option ${count + 1}`;
    DOM.pollOptionsList.appendChild(input);
    input.focus();
    updatePollAddOptionButton();
  }

  function updatePollAddOptionButton() {
    const count = DOM.pollOptionsList?.querySelectorAll('.poll-option-input').length || 0;
    if (DOM.pollAddOptionBtn) {
      DOM.pollAddOptionBtn.classList.toggle('hidden', count >= 12);
    }
  }

  function submitCreatePoll() {
    if (!state.activeChat || !socket) return;
    if (chatIsE2ee()) {
      showToast('Polls are not end-to-end encrypted yet. Votes stay visible on the server.', 'info');
    }
    const question = DOM.pollQuestionInput?.value.trim();
    const options = Array.from(DOM.pollOptionsList?.querySelectorAll('.poll-option-input') || [])
      .map((el) => el.value.trim())
      .filter(Boolean);
    const allowMultiple = Boolean(DOM.pollAllowMultiple?.checked);

    if (!question) {
      showToast('Enter a poll question.', 'info');
      return;
    }
    if (options.length < 2) {
      showToast('Add at least 2 options.', 'info');
      return;
    }

    const payload = {
      chatId: state.activeChat.id,
      question,
      options,
      allowMultiple
    };
    if (state.replyTo) {
      payload.replyToMessageId = state.replyTo.id;
    }

    socket.emit('create_poll', payload);
    closePollCreateModal();
    cancelMessageReply();
    showToast('Poll sent!', 'success');
  }

  function getPollFromMessage(message) {
    const meta = message?.metadata;
    if (meta?.poll) return meta.poll;
    return null;
  }

  function buildPollCardHtml(message) {
    const poll = getPollFromMessage(message);
    if (!poll) {
      return `<p class="message-text-content">${sanitize(message.body || 'Poll')}</p>`;
    }

    const uniqueVoters = new Set();
    (poll.options || []).forEach((opt) => {
      (opt.votes || []).forEach((uid) => uniqueVoters.add(Number(uid)));
    });
    const voterCount = uniqueVoters.size;
    const myVotes = (poll.options || [])
      .filter((opt) => (opt.votes || []).some((uid) => Number(uid) === Number(state.me.id)))
      .map((opt) => opt.id);

    if (poll.allowMultiple && !pollDraftVotes[message.id]) {
      pollDraftVotes[message.id] = [...myVotes];
    }

    const draft = poll.allowMultiple ? (pollDraftVotes[message.id] || []) : myVotes;
    const closed = Boolean(poll.closed);
    const canClose = !closed && (message.senderId === state.me.id || state.me.role?.name === 'admin');

    const optionsHtml = (poll.options || []).map((opt) => {
      const votes = opt.votes || [];
      const count = votes.length;
      const pct = voterCount > 0 ? Math.round((count / voterCount) * 100) : 0;
      const selected = draft.includes(opt.id);
      const votedByMe = myVotes.includes(opt.id);
      const showResults = closed || myVotes.length > 0 || voterCount > 0;

      return `
        <button type="button"
          class="poll-option-btn${selected ? ' selected' : ''}"
          ${closed ? 'disabled' : ''}
          onclick="handlePollOptionClick(${message.id}, '${opt.id}')">
          <span class="poll-option-fill" style="width:${showResults ? pct : 0}%"></span>
          <span class="poll-option-top">
            <span>${sanitize(opt.text)}${votedByMe ? ' ✓' : ''}</span>
            <span class="poll-option-pct">${showResults ? `${pct}%` : ''}</span>
          </span>
          <span class="poll-option-meta">${showResults ? `${count} vote${count === 1 ? '' : 's'}` : 'Tap to vote'}</span>
        </button>
      `;
    }).join('');

    const multiActions = poll.allowMultiple && !closed
      ? `<button type="button" class="btn btn-tiny btn-primary" onclick="submitPollVote(${message.id})">Vote</button>`
      : '';

    return `
      <div class="poll-card" data-poll-id="${message.id}">
        <div class="poll-card-header">
          <span class="poll-card-badge">${closed ? 'Closed poll' : 'Poll'}</span>
          ${poll.allowMultiple ? '<span class="poll-card-badge">Multi</span>' : ''}
        </div>
        <p class="poll-card-question">${sanitize(poll.question || message.body || 'Poll')}</p>
        <div class="poll-options">${optionsHtml}</div>
        <div class="poll-card-footer">
          <span class="poll-vote-count">${voterCount} vote${voterCount === 1 ? '' : 's'}${closed ? ' · Closed' : ''}</span>
          <div class="poll-card-actions">
            ${multiActions}
            ${canClose ? `<button type="button" class="btn btn-tiny btn-secondary" onclick="closePollMessage(${message.id})">End poll</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function handlePollOptionClick(messageId, optionId) {
    const message = state.messages.find((m) => m.id === messageId);
    const poll = getPollFromMessage(message);
    if (!poll || poll.closed) return;

    if (!poll.allowMultiple) {
      socket.emit('vote_poll', { messageId, optionIds: [optionId] });
      return;
    }

    const current = new Set(pollDraftVotes[messageId] || []);
    if (current.has(optionId)) current.delete(optionId);
    else current.add(optionId);
    pollDraftVotes[messageId] = [...current];

    const bubble = document.querySelector(`[data-msg-id="${messageId}"] .bubble-body`);
    if (bubble) bubble.innerHTML = buildPollCardHtml(message);
  }

  function submitPollVote(messageId) {
    const optionIds = pollDraftVotes[messageId] || [];
    if (!optionIds.length) {
      showToast('Select at least one option.', 'info');
      return;
    }
    socket.emit('vote_poll', { messageId, optionIds });
  }

  function closePollMessage(messageId) {
    if (!window.confirm('End this poll for everyone?')) return;
    socket.emit('close_poll', { messageId });
  }

  function buildContactCardHtml(contact) {
    if (!contact) return '';
    const name = contact.username || 'Contact';
    return `
      <div class="contact-card">
        ${avatarMarkup(contact, 'avatar-small', name)}
        <div class="meta">
          <strong>${sanitize(name)}</strong>
          <span>${sanitize(contact.bio || 'Shared contact')}</span>
        </div>
        <span class="contact-card-action">
          ${ChatIcons?.contact(14) || ''}
        </span>
      </div>
    `;
  }

  function openContactShareModal() {
    if (!state.activeChat || !DOM.contactShareModal) return;
    const list = DOM.contactShareList;
    if (!list) return;
    list.innerHTML = '';

    const candidates = [];
    candidates.push({ ...state.me, label: 'You', hint: 'Share your contact card' });
    (state.activeChat.members || []).forEach((member) => {
      if (member.id !== state.me.id) {
        candidates.push({
          ...member,
          label: state.nicknames[member.id] || member.username,
          hint: member.bio || member.email || 'Share this contact'
        });
      }
    });

    candidates.forEach((person) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'contact-share-item';
      btn.innerHTML = `
        ${avatarMarkup(person, 'avatar-small')}
        <div class="meta">
          <strong>${sanitize(person.label || person.username)}</strong>
          <span>${sanitize(person.hint || 'Share this contact')}</span>
        </div>
        <span class="contact-share-cta">Share</span>
      `;
      btn.onclick = () => shareContactCard(person);
      list.appendChild(btn);
    });

    DOM.contactShareModal.classList.remove('hidden');
  }

  function closeContactShareModal() {
    DOM.contactShareModal?.classList.add('hidden');
  }

  async function shareContactCard(person) {
    if (!state.activeChat || !socket || !person) return;
    try {
      let payload = {
        chatId: state.activeChat.id,
        type: 'text',
        body: JSON.stringify({
          __contact: true,
          id: person.id,
          username: person.username,
          avatarUrl: person.avatarUrl || null,
          bio: person.bio || ''
        })
      };
      if (state.replyTo) payload.replyToMessageId = state.replyTo.id;
      payload = await encryptOutgoingPayload(payload);
      socket.emit('send_message', payload);
      closeContactShareModal();
      cancelMessageReply();
      showToast('Contact shared!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to share contact', 'error');
    }
  }

  function inferAttachmentKind(file, forcedKind) {
    if (forcedKind && forcedKind !== 'auto') return forcedKind;
    if (file.type.startsWith('image/')) return 'image';
    if (file.type.startsWith('video/')) return 'video';
    if (file.type.startsWith('audio/')) return 'audio';
    return 'document';
  }

  function getFileIcon(name = '', kind = 'document') {
    const I = window.ChatIcons;
    const ext = String(name).split('.').pop()?.toLowerCase() || '';
    if (!I) return '';
    if (kind === 'video') return I.tint(I.video(22), '#a78bfa');
    if (kind === 'audio') return I.tint(I.audio(22), '#fb923c');
    if (kind === 'image') return I.tint(I.image(22), '#ec4899');
    if (['pdf'].includes(ext)) return I.tint(I.filePdf(22), '#ef4444');
    if (['doc', 'docx'].includes(ext)) return I.tint(I.fileWord(22), '#3b82f6');
    if (['xls', 'xlsx', 'csv'].includes(ext)) return I.tint(I.spreadsheet(22), '#22c55e');
    if (['ppt', 'pptx'].includes(ext)) return I.tint(I.presentation(22), '#f97316');
    if (['zip', 'rar', '7z'].includes(ext)) return I.tint(I.zip(22), '#eab308');
    return I.tint(I.document(22), '#94a3b8');
  }

  function formatFileSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function buildMessageAttachmentHtml(message) {
    let att = message._attachmentMeta || null;
    if (!att && message.body?.startsWith('::attachment::')) {
      try {
        att = JSON.parse(message.body.replace('::attachment::', ''));
      } catch (e) {
        att = null;
      }
    }

    if (message._e2eeMediaFailed) {
      return `<p class="message-text-content e2ee-failed-text">${ChatIcons?.lock(14) || ''} Encrypted attachment (unable to decrypt)</p>`;
    }

    const mediaUrl = message._decryptedMediaUrl || att?.url || message.mediaUrl;
    const kind = att?.kind || message.type;
    const name = att?.name || att?.originalName || message.body || 'Attachment';

    if (!mediaUrl && kind !== 'text') return '';

    if (message.type === 'gif' || kind === 'gif') {
      return `
        <div class="attachment-preview-box">
          <img src="${mediaUrl}" class="attached-img" onclick="openImageFullscreen('${mediaUrl}')" alt="GIF">
        </div>
      `;
    }

    if (kind === 'image' || message.type === 'image') {
      return `
        <div class="attachment-preview-box">
          <img src="${mediaUrl}" class="attached-img" onclick="openImageFullscreen('${mediaUrl}')" alt="image attachment">
        </div>
      `;
    }

    if (kind === 'video' || message.type === 'video') {
      return `
        <div class="attachment-preview-box">
          <video src="${mediaUrl}" class="attached-video" controls playsinline preload="metadata"></video>
        </div>
      `;
    }

    if (kind === 'audio' || message.type === 'audio') {
      return `
        <div class="voice-message-card">
          <span class="voice-icon">🎤</span>
          <audio src="${mediaUrl}" class="attached-audio" controls preload="metadata"></audio>
        </div>
      `;
    }

    if (kind === 'document' || message.type === 'file' || mediaUrl) {
      const sizeLabel = att?.size ? formatFileSize(att.size) : '';
      return `
        <a href="${mediaUrl}" target="_blank" rel="noopener" class="document-card-link" download="${sanitize(name)}">
          <span class="file-icon">${getFileIcon(name, kind)}</span>
          <div class="file-details">
            <span class="file-title">${sanitize(name)}</span>
            <span class="file-action">${sizeLabel ? `${sizeLabel} · ` : ''}${att?.encrypted ? 'Encrypted · ' : ''}Tap to download</span>
          </div>
        </a>
      `;
    }

    return '';
  }

  function handleAttachFiles(event, forcedKind) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;

    files.forEach((file) => {
      pendingAttachments.push({
        file,
        kind: inferAttachmentKind(file, forcedKind),
        previewUrl: URL.createObjectURL(file)
      });
    });

    renderPendingAttachments();
    updateComposerActionButtons();
    DOM.messageInputBox?.focus();
  }

  function renderPendingAttachments() {
    if (!DOM.attachmentPreviewBar) return;
    if (!pendingAttachments.length) {
      DOM.attachmentPreviewBar.classList.add('hidden');
      DOM.attachmentPreviewBar.innerHTML = '';
      return;
    }

    DOM.attachmentPreviewBar.classList.remove('hidden');
    DOM.attachmentPreviewBar.innerHTML = '';

    pendingAttachments.forEach((item, index) => {
      const chip = document.createElement('div');
      chip.className = 'pending-attachment-chip';

      if (item.kind === 'image') {
        const img = document.createElement('img');
        img.src = item.previewUrl;
        img.alt = item.file.name;
        chip.appendChild(img);
      } else if (item.kind === 'video') {
        const video = document.createElement('video');
        video.src = item.previewUrl;
        video.muted = true;
        chip.appendChild(video);
      } else {
        const doc = document.createElement('div');
        doc.className = 'pending-doc';
        doc.innerHTML = `<span>${getFileIcon(item.file.name, item.kind)}</span><span>${sanitize(item.file.name)}</span>`;
        chip.appendChild(doc);
      }

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'remove-pending';
      removeBtn.textContent = '×';
      removeBtn.setAttribute('aria-label', 'Remove attachment');
      removeBtn.onclick = () => {
        URL.revokeObjectURL(item.previewUrl);
        pendingAttachments.splice(index, 1);
        renderPendingAttachments();
        updateComposerActionButtons();
      };
      chip.appendChild(removeBtn);
      DOM.attachmentPreviewBar.appendChild(chip);
    });
  }

  async function uploadFileToServer(file) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/uploads', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${state.token}`
      },
      body: formData
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'File upload failed');
    return data.file;
  }

  function resolveMessageType(kind) {
    if (kind === 'image') return 'image';
    if (kind === 'video') return 'video';
    if (kind === 'audio') return 'audio';
    return 'file';
  }

  async function sendAttachmentMessage(file, kind, caption = '') {
    let uploadFile = file;
    let attExtras = {};
    let contentKey = null;

    if (chatIsE2ee()) {
      const enc = await window.ChatE2EE.encryptFile(file);
      uploadFile = enc.file;
      contentKey = enc.contentKey;
      attExtras = {
        encrypted: true,
        fileIv: enc.fileIv,
        originalName: enc.originalName,
        mimeType: enc.originalType,
        size: enc.originalSize
      };
    }

    const uploaded = await uploadFileToServer(uploadFile);
    const att = {
      kind,
      name: attExtras.originalName || uploaded.originalName,
      url: uploaded.url,
      mimeType: attExtras.mimeType || uploaded.mimeType,
      size: attExtras.size || uploaded.size,
      caption: caption || undefined,
      ...attExtras
    };

    let payload = {
      chatId: state.activeChat.id,
      type: resolveMessageType(kind),
      body: `::attachment::${JSON.stringify(att)}`,
      mediaUrl: uploaded.url
    };

    if (state.replyTo) {
      payload.replyToMessageId = state.replyTo.id;
    }

    if (chatIsE2ee()) {
      const members = state.activeChat.members || [];
      const withSelf = members.some((m) => Number(m.id) === Number(state.me.id))
        ? members
        : [...members, { id: state.me.id, publicKey: state.me.publicKey || window.ChatE2EE.getPublicKeyString() }];
      const encrypted = await window.ChatE2EE.encryptPayloadForChat(payload.body, withSelf, contentKey);
      payload = {
        ...payload,
        body: encrypted.body,
        metadata: encrypted.metadata
      };
    }

    socket.emit('send_message', payload);
  }

  async function uploadPendingAttachments(caption = '') {
    if (!pendingAttachments.length) return;
    showLoading(true);
    showToast('Uploading attachments…', 'info');

    try {
      for (let i = 0; i < pendingAttachments.length; i += 1) {
        const item = pendingAttachments[i];
        await sendAttachmentMessage(item.file, item.kind, i === 0 ? caption : '');
        URL.revokeObjectURL(item.previewUrl);
      }
      pendingAttachments = [];
      renderPendingAttachments();
      showToast('Files shared successfully!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  function updateComposerActionButtons() {
    const hasText = Boolean(DOM.messageInputBox?.value.trim());
    const hasAttachments = pendingAttachments.length > 0;
    const showSend = hasText || hasAttachments;

    DOM.composerSendBtn?.classList.toggle('hidden', !showSend);
    DOM.composerMicBtn?.classList.toggle('hidden', showSend);
  }

  function autoResizeComposer() {
    const el = DOM.messageInputBox;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  function insertAtCursor(value) {
    const input = DOM.messageInputBox;
    if (!input) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = `${input.value.slice(0, start)}${value}${input.value.slice(end)}`;
    input.focus();
    const pos = start + value.length;
    input.setSelectionRange(pos, pos);
    autoResizeComposer();
    updateComposerActionButtons();
  }

  function formatVoiceDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${String(sec).padStart(2, '0')}`;
  }

  function updateVoiceRecordingTimer() {
    if (!voiceRecording || !DOM.voiceRecordingTime) return;
    DOM.voiceRecordingTime.textContent = formatVoiceDuration(Date.now() - voiceRecordingStartedAt);
  }

  async function toggleVoiceRecording() {
    if (voiceRecording) {
      await stopVoiceRecording();
      return;
    }

    if (!state.activeChat) {
      showToast('Select a chat first.', 'info');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('Voice messages are not supported in this browser.', 'error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceChunks = [];
      voiceRecorder = new MediaRecorder(stream);
      voiceRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) voiceChunks.push(e.data);
      };
      voiceRecorder.start();
      voiceRecording = true;
      voiceRecordingStartedAt = Date.now();
      DOM.voiceRecordingBar?.classList.remove('hidden');
      DOM.composerMicBtn?.classList.add('recording');
      voiceRecordingTimer = window.setInterval(updateVoiceRecordingTimer, 500);
      updateVoiceRecordingTimer();
    } catch (err) {
      showToast('Microphone access denied.', 'error');
    }
  }

  function cleanupVoiceRecording() {
    voiceRecording = false;
    window.clearInterval(voiceRecordingTimer);
    voiceRecordingTimer = null;
    DOM.voiceRecordingBar?.classList.add('hidden');
    DOM.composerMicBtn?.classList.remove('recording');
    if (voiceRecorder?.stream) {
      voiceRecorder.stream.getTracks().forEach((track) => track.stop());
    }
    voiceRecorder = null;
    voiceChunks = [];
  }

  function cancelVoiceRecording() {
    if (voiceRecorder && voiceRecorder.state !== 'inactive') {
      voiceRecorder.stop();
    }
    cleanupVoiceRecording();
  }

  async function stopVoiceRecording() {
    if (!voiceRecorder || voiceRecorder.state === 'inactive') {
      cleanupVoiceRecording();
      return;
    }

    await new Promise((resolve) => {
      voiceRecorder.onstop = resolve;
      voiceRecorder.stop();
    });

    const blob = new Blob(voiceChunks, { type: voiceRecorder.mimeType || 'audio/webm' });
    cleanupVoiceRecording();

    if (!blob.size) {
      showToast('Recording too short.', 'info');
      return;
    }

    const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type || 'audio/webm' });
    showLoading(true);
    try {
      await sendAttachmentMessage(file, 'audio');
      showToast('Voice message sent!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  function toggleEmojiMart(event) {
    event?.stopPropagation();
    const isOpen = !DOM.emojiPopover?.classList.contains('hidden');
    closeComposerPopovers();
    if (!isOpen) {
      DOM.emojiPopover?.classList.remove('hidden');
      openEmojiPicker();
      DOM.emojiSearchInput?.focus();
    }
  }

  function toggleGifPanel(event) {
    event?.stopPropagation();
    const isOpen = !DOM.gifPopover?.classList.contains('hidden');
    closeComposerPopovers();
    if (!isOpen) {
      DOM.gifPopover?.classList.remove('hidden');
      DOM.gifSearchInput?.focus();
      loadGifPicker(DOM.gifSearchInput?.value.trim() || '');
    }
  }

  function insertEmoji(char) {
    insertAtCursor(char);
    // Keep picker open so users can add multiple emojis
  }

  function handleComposerInput() {
    autoResizeComposer();
    updateComposerActionButtons();
  }

  function handleComposerKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  }

  function handleComposerKeyup() {
    if (!state.activeChat) return;

    if (!state.isTyping) {
      state.isTyping = true;
      socket.emit('typing', { chatId: state.activeChat.id });
    }

    clearTimeout(state.typingTimeout);
    state.typingTimeout = setTimeout(() => {
      state.isTyping = false;
      socket.emit('stop_typing', { chatId: state.activeChat.id });
    }, 2000);
  }

  async function submitMessage() {
    const text = DOM.messageInputBox.value.trim();

    if (pendingAttachments.length) {
      await uploadPendingAttachments(text);
      DOM.messageInputBox.value = '';
      autoResizeComposer();
      cancelMessageReply();
      updateComposerActionButtons();
      return;
    }

    if (!text) return;

    try {
      let payload = {
        chatId: state.activeChat.id,
        type: 'text',
        body: text
      };

      if (state.replyTo) {
        payload.replyToMessageId = state.replyTo.id;
      }

      payload = await encryptOutgoingPayload(payload);
      socket.emit('send_message', payload);

      DOM.messageInputBox.value = '';
      autoResizeComposer();
      cancelMessageReply();
      updateComposerActionButtons();
    } catch (err) {
      showToast(err.message || 'Failed to send encrypted message', 'error');
    }
  }

  async function sendGifMessage(url) {
    if (!state.activeChat || !url) return;

    try {
      let payload = {
        chatId: state.activeChat.id,
        type: 'gif',
        body: 'GIF',
        mediaUrl: url
      };

      if (state.replyTo) {
        payload.replyToMessageId = state.replyTo.id;
      }

      payload = await encryptOutgoingPayload(payload);
      socket.emit('send_message', payload);
      DOM.gifPopover.classList.add('hidden');
      cancelMessageReply();
    } catch (err) {
      showToast(err.message || 'Failed to send GIF', 'error');
    }
  }

  function sendGifFromUrl() {
    const url = DOM.gifUrlInput?.value.trim();
    if (!url) {
      showToast('Paste a GIF URL first.', 'info');
      return;
    }
    if (!/^https?:\/\/.+\.(gif|webp|mp4)(\?.*)?$/i.test(url) && !url.includes('giphy.com') && !url.includes('tenor.com')) {
      showToast('Please paste a valid GIF or media URL.', 'info');
      return;
    }
    sendGifMessage(url);
    if (DOM.gifUrlInput) DOM.gifUrlInput.value = '';
  }

  // ================= SIDEBAR PROFILE & DETAIL PANEL ACTIONS =================

  function toggleDetailPanel() {
    DOM.detailPanelContainer.classList.toggle('hidden');
  }

  function loadSideDetailsPanel() {
    const isGroup = state.activeChat.type === 'group';
    let title = state.activeChat.title || 'Conversation';
    let sub = 'Direct Chat room';
    let avatarEntity = { title, imageUrl: state.activeChat.imageUrl };

    if (!isGroup) {
      const other = state.activeChat.members.find(m => m.id !== state.me.id);
      if (other) {
        title = state.nicknames[other.id] || other.username;
        sub = other.bio || 'Available';
        avatarEntity = other;

        // Pre-fill custom contact nickname input (WhatsApp style)
        const nickInput = document.getElementById('contact-nickname-input');
        if (nickInput) {
          nickInput.value = state.nicknames[other.id] || '';
        }
      }
      DOM.groupMembersDetailBox.classList.add('hidden');
      DOM.userActionsDetailBox.classList.remove('hidden');
      
      // Block toggle status checks
      checkBlockStatus(other?.id);
    } else {
      sub = state.activeChat.description || 'Group chat room';
      DOM.groupMembersDetailBox.classList.remove('hidden');
      DOM.userActionsDetailBox.classList.add('hidden');

      // Populate group members list
      renderGroupMembersDetailList();
    }

    DOM.detailTitle.textContent = title;
    DOM.detailSub.textContent = sub;
    setAvatar(DOM.detailAvatar, avatarEntity, title);
  }

  async function loadNicknames() {
    try {
      const res = await makeRequest('/api/users/nicknames');
      state.nicknames = res.nicknames || {};
    } catch (e) {
      state.nicknames = {};
    }
  }

  async function submitCustomNickname() {
    if (!state.activeChat) return;
    const other = state.activeChat.members.find(m => m.id !== state.me.id);
    if (!other) return;

    const nickInput = document.getElementById('contact-nickname-input');
    if (!nickInput) return;

    const nickname = nickInput.value.trim();
    showLoading(true);
    try {
      const res = await makeRequest('/api/users/nickname', 'POST', {
        contactId: other.id,
        nickname
      });
      showToast(res.message, 'success');
      
      if (nickname) {
        state.nicknames[other.id] = nickname;
      } else {
        delete state.nicknames[other.id];
      }

      loadSideDetailsPanel();
      renderChatsList();

      // If active, update the active chat header as well
      const isGroup = state.activeChat.type === 'group';
      let headerTitle = state.activeChat.title || 'Group';
      if (!isGroup) {
        headerTitle = state.nicknames[other.id] || other.username;
      }
      DOM.activeChatTitle.textContent = headerTitle;
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function checkBlockStatus(targetUserId) {
    try {
      const data = await makeRequest('/api/users/blocked');
      const isBlocked = (data.blocked || []).some(b => b.id === targetUserId);
      if (isBlocked) {
        DOM.blockUserBtn.textContent = 'Unblock User';
        DOM.blockUserBtn.className = 'btn btn-primary btn-block';
      } else {
        DOM.blockUserBtn.textContent = 'Block User';
        DOM.blockUserBtn.className = 'btn btn-outline btn-block';
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function toggleBlockUser() {
    const other = state.activeChat.members.find(m => m.id !== state.me.id);
    if (!other) return;

    showLoading(true);
    try {
      const isBlocked = DOM.blockUserBtn.textContent === 'Unblock User';
      if (isBlocked) {
        await makeRequest(`/api/users/block/${other.id}`, 'DELETE');
        showToast('User has been unblocked.', 'success');
      } else {
        await makeRequest(`/api/users/block/${other.id}`, 'POST');
        showToast('User has been blocked successfully.', 'success');
      }
      checkBlockStatus(other.id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  function openReportModal() {
    DOM.reportReasonInput.value = '';
    DOM.reportModal.classList.remove('hidden');
  }

  function closeReportModal() {
    DOM.reportModal.classList.add('hidden');
  }

  async function submitReportUser() {
    const reason = DOM.reportReasonInput.value.trim();
    if (!reason) {
      showToast('Please state a reason for reporting.', 'warning');
      return;
    }

    const other = state.activeChat.members.find(m => m.id !== state.me.id);
    if (!other) return;

    showLoading(true);
    try {
      await makeRequest('/api/users/report', 'POST', {
        reportedUserId: other.id,
        chatId: state.activeChat.id,
        reason
      });
      showToast('Conversation reported. Administrators will review the logs.', 'success');
      closeReportModal();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function toggleArchiveActiveChat() {
    if (!state.activeChat) return;
    
    const memberRecord = state.activeChat.chatMembers?.find(m => m.userId === state.me.id);
    const isCurrentlyArchived = !!(memberRecord && memberRecord.archivedAt);
    
    showLoading(true);
    try {
      await makeRequest(`/api/chat/${state.activeChat.id}/archive`, 'POST', { isArchived: !isCurrentlyArchived });
      showToast(isCurrentlyArchived ? 'Conversation unarchived' : 'Conversation archived', 'success');
      
      // Reload chats and re-select active chat to refresh the UI cleanly
      await loadChats();
      await selectChat(state.activeChat.id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  // ================= PROFILE MODAL =================

  function openProfileModal() {
    DOM.profileUsernameInput.value = state.me.username;
    DOM.profileBioInput.value = state.me.bio || '';
    DOM.profileModalAvatarPreview.dataset.avatarUrl = state.me.avatarUrl || '';
    setAvatar(DOM.profileModalAvatarPreview, state.me, 'Me');
    DOM.profileModal.classList.remove('hidden');
  }

  function closeProfileModal() {
    DOM.profileModal.classList.add('hidden');
  }

  async function uploadMyAvatar(event) {
    const file = event.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    showLoading(true);
    try {
      const response = await fetch('/api/uploads', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${state.token}` },
        body: formData
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Avatar upload failed');

      DOM.profileModalAvatarPreview.dataset.avatarUrl = data.file.url;
      setAvatar(DOM.profileModalAvatarPreview, { ...state.me, avatarUrl: data.file.url }, 'Me');
      showToast('Avatar image selected.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function saveUserProfile() {
    const username = DOM.profileUsernameInput.value.trim();
    const bio = DOM.profileBioInput.value.trim();
    const avatarUrl = DOM.profileModalAvatarPreview.dataset.avatarUrl || state.me.avatarUrl || null;

    if (!username) {
      showToast('Username is required.', 'warning');
      return;
    }

    showLoading(true);
    try {
      const data = await makeRequest('/api/users/profile', 'PUT', {
        username,
        bio,
        avatarUrl
      });
      
      state.me = data.user;
      
      // Update DOM
      DOM.myUsername.textContent = state.me.username;
      DOM.myBio.textContent = state.me.bio || 'Tap to edit bio';
      setAvatar(DOM.myAvatar, state.me, 'Me');
      
      showToast('Profile updated successfully!', 'success');
      closeProfileModal();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  // ================= GROUP CHAT LIFECYCLE CONTROLS =================

  async function openCreateGroupModal() {
    DOM.groupNameInput.value = '';
    DOM.groupDescInput.value = '';
    DOM.groupCreationMembersList.innerHTML = 'Loading contacts...';
    DOM.groupCreateModal.classList.remove('hidden');

    try {
      // List active search candidates or all known contacts
      const data = await makeRequest('/api/users/search?q=');
      DOM.groupCreationMembersList.innerHTML = '';
      
      if (data && data.users && data.users.length) {
        data.users.forEach((user) => {
          const item = document.createElement('label');
          item.className = 'member-check-item';
          item.innerHTML = `
            <input type="checkbox" name="group-members" value="${user.id}">
            ${avatarMarkup(user, 'avatar-small')}
            <span>${sanitize(user.username)}</span>
          `;
          DOM.groupCreationMembersList.appendChild(item);
        });
      } else {
        DOM.groupCreationMembersList.innerHTML = '<p class="sub">No contacts available to add.</p>';
      }
    } catch (err) {
      DOM.groupCreationMembersList.innerHTML = '<p class="sub danger">Failed to load contacts.</p>';
    }
  }

  function closeCreateGroupModal() {
    DOM.groupCreateModal.classList.add('hidden');
  }

  async function submitCreateGroup() {
    const name = DOM.groupNameInput.value.trim();
    const description = DOM.groupDescInput.value.trim();
    if (!name) {
      showToast('Group Name is required.', 'warning');
      return;
    }

    const checkboxes = DOM.groupCreationMembersList.querySelectorAll('input[name="group-members"]:checked');
    const memberIds = Array.from(checkboxes).map(c => Number(c.value));

    showLoading(true);
    try {
      const result = await makeRequest('/api/groups/create', 'POST', {
        name,
        description,
        memberIds
      });
      showToast('Group Chat created!', 'success');
      closeCreateGroupModal();
      await loadChats();
      selectChat(result.chat.id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  async function renderGroupMembersDetailList() {
    DOM.groupMembersListBox.innerHTML = '';

    // Check if requester is group owner or admin
    const myMembership = state.activeChat.chatMembers?.find(m => m.userId === state.me.id);
    const isOwner = myMembership && myMembership.role === 'owner';
    const isAdmin = myMembership && ['owner', 'admin'].includes(myMembership.role);

    state.activeChat.members.forEach((member) => {
      // Find role for this member
      const memberRoleRecord = state.activeChat.chatMembers?.find(m => m.userId === member.id);
      const role = memberRoleRecord ? memberRoleRecord.role : 'member';

      const item = document.createElement('div');
      item.className = 'group-member-item';
      
      let actionButtons = '';
      if (member.id !== state.me.id) {
        if (isOwner) {
          if (role === 'admin') {
            actionButtons += `<button class="btn-tiny" onclick="groupDemoteAdmin(${member.id})">Demote</button>`;
          } else {
            actionButtons += `<button class="btn-tiny" onclick="groupPromoteAdmin(${member.id})">Promote</button>`;
          }
          actionButtons += `<button class="btn-tiny danger" onclick="groupKickMember(${member.id})">Kick</button>`;
        } else if (isAdmin && role === 'member') {
          actionButtons += `<button class="btn-tiny danger" onclick="groupKickMember(${member.id})">Kick</button>`;
        }
      }

      item.innerHTML = `
        <div class="user-info-tiny">
          ${avatarMarkup(member, 'avatar-small')}
          <div class="meta">
            <strong>${sanitize(member.username)}</strong>
            <span class="role-tag role-${role}">${role.toUpperCase()}</span>
          </div>
        </div>
        <div class="member-actions">
          ${actionButtons}
        </div>
      `;
      DOM.groupMembersListBox.appendChild(item);
    });
  }

  async function openAddGroupMembersModal() {
    DOM.groupAddMembersChecklist.innerHTML = 'Loading contacts...';
    DOM.groupAddMembersModal.classList.remove('hidden');

    try {
      const data = await makeRequest('/api/users/search?q=');
      DOM.groupAddMembersChecklist.innerHTML = '';
      
      const existingIds = new Set((state.activeChat.members || []).map(m => m.id));
      const candidates = (data.users || []).filter(u => !existingIds.has(u.id));

      if (candidates.length) {
        candidates.forEach((user) => {
          const item = document.createElement('label');
          item.className = 'member-check-item';
          item.innerHTML = `
            <input type="checkbox" name="add-group-members" value="${user.id}">
            ${avatarMarkup(user, 'avatar-small')}
            <span>${sanitize(user.username)}</span>
          `;
          DOM.groupAddMembersChecklist.appendChild(item);
        });
      } else {
        DOM.groupAddMembersChecklist.innerHTML = '<p class="sub">All contacts are already in this group.</p>';
      }
    } catch (err) {
      DOM.groupAddMembersChecklist.innerHTML = '<p class="sub danger">Failed to load contacts.</p>';
    }
  }

  function closeAddGroupMembersModal() {
    DOM.groupAddMembersModal.classList.add('hidden');
  }

  async function submitAddGroupMembers() {
    const checkboxes = DOM.groupAddMembersChecklist.querySelectorAll('input[name="add-group-members"]:checked');
    const memberIds = Array.from(checkboxes).map(c => Number(c.value));

    if (!memberIds.length) {
      showToast('Select at least one member to add.', 'warning');
      return;
    }

    showLoading(true);
    try {
      await makeRequest(`/api/groups/${state.activeChat.id}/members`, 'POST', { memberIds });
      showToast('Members added to group!', 'success');
      closeAddGroupMembersModal();
      
      // Reload chat
      await selectChat(state.activeChat.id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  window.groupPromoteAdmin = async function (userId) {
    showLoading(true);
    try {
      await makeRequest(`/api/groups/${state.activeChat.id}/members/${userId}/promote`, 'PUT');
      showToast('Member promoted to Admin.', 'success');
      await selectChat(state.activeChat.id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  };

  window.groupDemoteAdmin = async function (userId) {
    showLoading(true);
    try {
      await makeRequest(`/api/groups/${state.activeChat.id}/members/${userId}/demote`, 'PUT');
      showToast('Admin demoted to Member.', 'success');
      await selectChat(state.activeChat.id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  };

  window.groupKickMember = async function (userId) {
    if (!confirm('Kick this member from the group?')) return;
    
    showLoading(true);
    try {
      await makeRequest(`/api/groups/${state.activeChat.id}/members/${userId}`, 'DELETE');
      showToast('Member kicked.', 'success');
      await selectChat(state.activeChat.id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  };

  // ================= ADMINISTRATOR CONTROL DASHBOARD =================

  function toggleAdminDashboard() {
    if (state.me.role?.name !== 'admin') {
      showToast('Unauthorized access.', 'error');
      return;
    }

    const show = DOM.adminSection.classList.contains('hidden');
    if (show) {
      DOM.appSection.classList.add('hidden');
      DOM.adminSection.classList.remove('hidden');
      localStorage.setItem('adminActive', 'true');
      
      // Load tables & metrics
      loadAdminMetrics();
      loadAdminReports();
      loadAdminUsers('');
    } else {
      DOM.adminSection.classList.add('hidden');
      DOM.appSection.classList.remove('hidden');
      localStorage.removeItem('adminActive');
    }
  }

  async function loadAdminMetrics() {
    DOM.adminMetricsContainer.innerHTML = 'Loading metrics...';
    try {
      const data = await makeRequest('/api/admin/analytics');
      DOM.adminMetricsContainer.innerHTML = `
        <div class="metric-card">
          <h5>Total Users</h5>
          <p>${data.totalUsers || 0}</p>
        </div>
        <div class="metric-card">
          <h5>Online Sessions</h5>
          <p>${data.activeSessions || 0}</p>
        </div>
        <div class="metric-card">
          <h5>Total Conversations</h5>
          <p>${data.totalChats || 0}</p>
        </div>
        <div class="metric-card">
          <h5>Total Messages</h5>
          <p>${data.totalMessages || 0}</p>
        </div>
        <div class="metric-card danger">
          <h5>Open Reports</h5>
          <p>${data.openReports || 0}</p>
        </div>
      `;
    } catch (err) {
      DOM.adminMetricsContainer.innerHTML = '<span class="text-danger">Failed to load analytics metrics</span>';
    }
  }

  async function loadAdminReports() {
    DOM.adminReportsTableBody.innerHTML = '<tr><td colspan="5" class="table-empty">Loading user reports...</td></tr>';
    try {
      const data = await makeRequest('/api/admin/reports');
      DOM.adminReportsTableBody.innerHTML = '';

      if (data && data.reports && data.reports.length) {
        data.reports.forEach((report) => {
          const row = document.createElement('tr');
          row.innerHTML = `
            <td><strong>${sanitize(report.reporter?.username || 'System')}</strong></td>
            <td><strong>${sanitize(report.reportedUser?.username || 'User')}</strong></td>
            <td>${sanitize(report.reason)}</td>
            <td><span class="report-status-tag status-${report.status}">${report.status}</span></td>
            <td>
              <button class="btn-tiny" onclick="resolveReport(${report.id}, 'closed')">Resolve</button>
              <button class="btn-tiny danger" onclick="suspendUser(${report.reportedUser?.id})">Suspend</button>
            </td>
          `;
          DOM.adminReportsTableBody.appendChild(row);
        });
      } else {
        DOM.adminReportsTableBody.innerHTML = '<tr><td colspan="5" class="table-empty">No reports filed.</td></tr>';
      }
    } catch (err) {
      DOM.adminReportsTableBody.innerHTML = '<tr><td colspan="5" class="table-empty text-danger">Failed to load reports.</td></tr>';
    }
  }

  window.resolveReport = async function (reportId, status) {
    showLoading(true);
    try {
      await makeRequest(`/api/admin/reports/${reportId}`, 'PUT', { status });
      showToast('Report updated successfully.', 'success');
      loadAdminReports();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  };

  window.suspendUser = async function (userId) {
    if (!confirm('Suspend this user account permanently?')) return;
    
    showLoading(true);
    try {
      await makeRequest(`/api/admin/user/${userId}/block`, 'POST');
      showToast('User suspended successfully.', 'success');
      loadAdminReports();
      loadAdminUsers('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  };

  window.unsuspendUser = async function (userId) {
    showLoading(true);
    try {
      await makeRequest(`/api/admin/user/${userId}/unblock`, 'POST');
      showToast('User suspension lifted.', 'success');
      loadAdminUsers('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  };

  async function loadAdminUsers(search) {
    DOM.adminUsersTableBody.innerHTML = '<tr><td colspan="6" class="table-empty">Loading user database...</td></tr>';
    try {
      const data = await makeRequest(`/api/admin/users?search=${encodeURIComponent(search)}`);
      DOM.adminUsersTableBody.innerHTML = '';

      if (data && data.users && data.users.length) {
        data.users.forEach((u) => {
          const isBlocked = u.status === 'blocked';
          const actionBtn = isBlocked
            ? `<button class="btn-tiny" onclick="unsuspendUser(${u.id})">Unban</button>`
            : `<button class="btn-tiny danger" onclick="suspendUser(${u.id})">Ban</button>`;

          const row = document.createElement('tr');
          row.innerHTML = `
            <td>
              <div class="user-info-tiny">
                ${avatarMarkup(u, 'avatar-small')}
                <strong>${sanitize(u.username)}</strong>
              </div>
            </td>
            <td>${sanitize(u.email)}</td>
            <td><span class="role-tag role-${u.role?.name || 'user'}">${(u.role?.name || 'user').toUpperCase()}</span></td>
            <td><span class="status-tag status-${u.status}">${u.status}</span></td>
            <td>${formatDateTime(u.createdAt)}</td>
            <td>
              ${actionBtn}
            </td>
          `;
          DOM.adminUsersTableBody.appendChild(row);
        });
      } else {
        DOM.adminUsersTableBody.innerHTML = '<tr><td colspan="6" class="table-empty">No matching users found.</td></tr>';
      }
    } catch (err) {
      DOM.adminUsersTableBody.innerHTML = '<tr><td colspan="6" class="table-empty text-danger">Failed to load user accounts.</td></tr>';
    }
  }

  async function handleSendAnnouncement(event) {
    event.preventDefault();
    const title = DOM.annTitleInput.value.trim();
    const body = DOM.annBodyInput.value.trim();

    if (!title || !body) return;

    showLoading(true);
    try {
      await makeRequest('/api/admin/announcement', 'POST', { title, body });
      showToast('System announcement broadcasted successfully!', 'success');
      DOM.annTitleInput.value = '';
      DOM.annBodyInput.value = '';
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      showLoading(false);
    }
  }

  // Image Previewer Modal
  window.openImageFullscreen = function (url) {
    const preview = document.createElement('div');
    preview.className = 'image-fullscreen-overlay';
    preview.innerHTML = `
      <div class="content">
        <img src="${url}">
        <button class="close-btn" onclick="this.parentElement.parentElement.remove()">✕ Close</button>
      </div>
    `;
    document.body.appendChild(preview);
  };

  // ================= BULK SELECT FUNCTIONS =================

  function toggleBulkSelectMode(forceActive = null) {
    state.bulkSelectMode = forceActive !== null ? forceActive : !state.bulkSelectMode;
    if (!state.bulkSelectMode) {
      state.selectedMessages.clear();
      DOM.bulkActionBanner?.classList.add('hidden');
      DOM.bulkDeleteBtn?.classList.add('hidden');
      DOM.bulkSelectBtn?.classList.remove('is-active');
      DOM.chatActiveView?.classList.remove('bulk-selecting');
      DOM.messagesPanelContainer?.classList.remove('bulk-selecting');
    } else {
      DOM.bulkActionBanner?.classList.remove('hidden');
      DOM.bulkSelectBtn?.classList.add('is-active');
      DOM.chatActiveView?.classList.add('bulk-selecting');
      DOM.messagesPanelContainer?.classList.add('bulk-selecting');
      updateBulkSelectBannerCount();
    }

    Object.keys(editingMessages).forEach((openMsgId) => {
      cancelInlineEdit(Number(openMsgId));
    });

    renderMessagesPanel();
  }

  function toggleSelectMessage(msgId) {
    if (!state.bulkSelectMode) return;
    if (state.selectedMessages.has(msgId)) {
      state.selectedMessages.delete(msgId);
    } else {
      state.selectedMessages.add(msgId);
    }
    updateBulkSelectBannerCount();

    const wrapper = DOM.messagesPanelContainer?.querySelector(`.message-wrapper .message-bubble[data-msg-id="${msgId}"]`)?.closest('.message-wrapper');
    const checkbox = wrapper?.querySelector('input[type="checkbox"]');
    const selected = state.selectedMessages.has(msgId);
    if (wrapper) wrapper.classList.toggle('is-selected', selected);
    if (checkbox) checkbox.checked = selected;
  }

  function updateBulkSelectBannerCount() {
    const count = state.selectedMessages.size;
    if (DOM.bulkSelectCount) {
      DOM.bulkSelectCount.textContent = count === 0
        ? 'Tap messages to select'
        : `${count} message${count === 1 ? '' : 's'} selected`;
    }
    if (DOM.bulkDeleteBtn) {
      DOM.bulkDeleteBtn.classList.toggle('hidden', count === 0);
      DOM.bulkDeleteBtn.disabled = count === 0;
    }
  }

  async function deleteSelectedMessages() {
    const ids = Array.from(state.selectedMessages);
    if (!ids.length) {
      showToast('Select at least one message to delete.', 'warning');
      return;
    }

    const isOwnAll = ids.every((id) => {
      const msg = state.messages.find((m) => m.id === id);
      return msg && (msg.senderId === state.me.id || state.me.role?.name === 'admin');
    });

    let forEveryone = false;
    if (!window.confirm(`Delete ${ids.length} selected message${ids.length === 1 ? '' : 's'}?`)) {
      return;
    }
    if (isOwnAll) {
      forEveryone = window.confirm('Also remove them for everyone in this chat?');
    }

    const idsToRemove = new Set(ids);
    showLoading(true);
    try {
      await Promise.all(ids.map((id) => makeRequest(`/api/messages/${id}?forEveryone=${forEveryone}`, 'DELETE')));
      state.messages = state.messages.filter((m) => !idsToRemove.has(m.id));
      showToast('Messages deleted.', 'success');
      toggleBulkSelectMode(false);
    } catch (err) {
      showToast(err.message || 'Failed to delete messages', 'error');
    } finally {
      showLoading(false);
    }
  }

  // Bind globals for inline HTML event triggers
  window.switchAuthTab = switchAuthTab;
  window.togglePasswordVisibility = togglePasswordVisibility;
  window.checkPasswordStrength = checkPasswordStrength;
  window.showForgotPasswordForm = showForgotPasswordForm;
  window.showLoginForm = showLoginForm;
  window.handleLogin = handleLogin;
  window.handleSignup = handleSignup;
  window.handleVerifyOtp = handleVerifyOtp;
  window.resendOtp = resendOtp;
  window.handleForgotPassword = handleForgotPassword;
  window.handleResetPassword = handleResetPassword;
  window.showResetPasswordForm = showResetPasswordForm;
  window.handleLogout = handleLogout;
  window.openProfileModal = openProfileModal;
  window.closeProfileModal = closeProfileModal;
  window.uploadMyAvatar = uploadMyAvatar;
  window.saveUserProfile = saveUserProfile;
  window.openCreateGroupModal = openCreateGroupModal;
  window.closeCreateGroupModal = closeCreateGroupModal;
  window.submitCreateGroup = submitCreateGroup;
  window.searchUsers = searchUsers;
  window.switchChatFilter = switchChatFilter;
  window.toggleArchiveActiveChat = toggleArchiveActiveChat;
  window.toggleDetailPanel = toggleDetailPanel;
  window.unpinCurrentPinnedMessage = unpinCurrentPinnedMessage;
  window.cancelMessageReply = cancelMessageReply;
  function exitChatViewMobile() {
    if (DOM.appContainer) {
      DOM.appContainer.classList.remove('chat-active-mobile');
    }
    DOM.chatViewContainer.classList.remove('active-mobile');
    localStorage.removeItem('activeChatId');
  }

  window.exitChatViewMobile = exitChatViewMobile;
  window.toggleAttachMenu = toggleAttachMenu;
  window.triggerAttachPicker = triggerAttachPicker;
  window.handleAttachFiles = handleAttachFiles;
  window.toggleEmojiMart = toggleEmojiMart;
  window.toggleGifPanel = toggleGifPanel;
  window.insertEmoji = insertEmoji;
  window.submitMessage = submitMessage;
  window.handleComposerKeydown = handleComposerKeydown;
  window.handleComposerKeyup = handleComposerKeyup;
  window.handleComposerInput = handleComposerInput;
  window.sendGifFromUrl = sendGifFromUrl;
  window.toggleVoiceRecording = toggleVoiceRecording;
  window.stopVoiceRecording = stopVoiceRecording;
  window.cancelVoiceRecording = cancelVoiceRecording;
  window.openPollCreateModal = openPollCreateModal;
  window.closePollCreateModal = closePollCreateModal;
  window.addPollOptionField = addPollOptionField;
  window.submitCreatePoll = submitCreatePoll;
  window.handlePollOptionClick = handlePollOptionClick;
  window.submitPollVote = submitPollVote;
  window.closePollMessage = closePollMessage;
  window.openContactShareModal = openContactShareModal;
  window.closeContactShareModal = closeContactShareModal;
  window.openAddGroupMembersModal = openAddGroupMembersModal;
  window.closeAddGroupMembersModal = closeAddGroupMembersModal;
  window.submitAddGroupMembers = submitAddGroupMembers;
  window.toggleBlockUser = toggleBlockUser;
  window.submitCustomNickname = submitCustomNickname;
  window.openReportModal = openReportModal;
  window.closeReportModal = closeReportModal;
  window.submitReportUser = submitReportUser;
  window.closeForwardModal = closeForwardModal;
  window.toggleAdminDashboard = toggleAdminDashboard;
  window.handleSendAnnouncement = handleSendAnnouncement;
  window.loadAdminUsers = loadAdminUsers;
  window.toggleMessagePin = toggleMessagePin;
  window.deleteMessage = deleteMessage;
  window.submitForwardMessage = submitForwardMessage;
  window.toggleBulkSelectMode = toggleBulkSelectMode;
  window.toggleSelectMessage = toggleSelectMessage;
  window.deleteSelectedMessages = deleteSelectedMessages;
  window.initiateMessageEdit = initiateMessageEdit;
  window.saveInlineEdit = saveInlineEdit;
  window.cancelInlineEdit = cancelInlineEdit;
  window.initiateMessageForward = initiateMessageForward;
  window.toggleReactionPicker = toggleReactionPicker;
  window.initiateMessageReply = initiateMessageReply;
  window.scrollToMessage = scrollToMessage;

  // Initialize page load restoring checks
  window.addEventListener('DOMContentLoaded', async () => {
    DOM.emojiSearchInput?.addEventListener('input', () => {
      window.clearTimeout(emojiSearchTimer);
      emojiSearchTimer = window.setTimeout(() => {
        renderEmojiPicker(DOM.emojiSearchInput.value);
      }, 180);
    });
    DOM.gifSearchInput?.addEventListener('input', () => {
      window.clearTimeout(gifSearchTimer);
      gifSearchTimer = window.setTimeout(() => loadGifPicker(DOM.gifSearchInput.value.trim()), 300);
    });

    // Close pickers only when clicking truly outside (ignore detached nodes from re-renders)
    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.isConnected) return;
      if (target.closest('.emoji-popover, .gif-popover, .attach-menu, .composer-container')) return;
      closeComposerPopovers();
    });

    // Stop popover clicks from bubbling to document close handler
    [DOM.emojiPopover, DOM.gifPopover, DOM.attachMenu].forEach((el) => {
      el?.addEventListener('click', (e) => e.stopPropagation());
    });

    updateComposerActionButtons();
    showLoading(true);
    const resetToken = new URLSearchParams(window.location.search).get('token');
    const isResetPage = window.location.pathname === '/reset-password' || Boolean(resetToken && window.location.pathname === '/');
    if (resetToken && isResetPage) {
      DOM.authSection.classList.remove('hidden');
      showResetPasswordForm(resetToken);
      showLoading(false);
      return;
    }
    const restored = await attemptSilentSessionRestore();
    if (!restored) {
      DOM.authSection.classList.remove('hidden');
    }
    showLoading(false);
  });
})();

// ===========================
// === Flicker Chats RealTime ===
// ===========================

import { initTabSwitching } from './modules/settings.js';

const API_BASE_URL = window.location.origin;
const WS_PROTOCOL = location.protocol === "https:" ? "wss" : "ws";

const chatListUl = document.getElementById("chatListUl");
// Список результатов поиска пользователей (мгновенный поиск)
const userSearchResultsUl = document.getElementById("userSearchResultsUl");
const chatEmptyState = document.getElementById("chatEmptyState");
const chatWindow = document.getElementById("chatWindow");
const chatMessages = document.getElementById("chatMessages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const currentChatTitle = document.getElementById("currentChatTitle");
const currentChatAvatar = document.getElementById("currentChatAvatar");
const chatListAside = document.querySelector(".chat-list");
const backToChatListBtn = document.getElementById("backToChatListBtn");
const chatSearchBtn = document.getElementById("chatSearchBtn");
// === НОВЫЙ КОД ДЛЯ ПОИСКА ===
const searchInput = document.getElementById("searchInput");
const searchClearBtn = document.getElementById("searchClearBtn");
const chatListContainer = document.getElementById("chatListContainer");
const messageSearchResults = document.getElementById("messageSearchResults");
const messageSearchResultsList = document.getElementById(
  "messageSearchResultsList"
);
const messageSearchResultsEmpty = document.getElementById(
  "messageSearchResultsEmpty"
);
const chatListScroll = document.querySelector(".chat-list-scroll");
const bodyElement = document.body;
const currentUserDisplayName =
  (bodyElement && bodyElement.dataset.userName) || "Вы";
const currentUserAvatarUrl =
  (bodyElement && bodyElement.dataset.userAvatar) || "/images/юзер.svg";
// Слаг чата, который сервер передал из URL (/@username)
const initialChatSlug =
  (bodyElement && bodyElement.dataset.initialChatSlug) || "";

// === ОБНОВЛЕНО: Добавлен элемент статуса в хедере ===
const currentChatStatus = document.getElementById("currentChatStatus");

const attachmentIcon = document.getElementById("attachmentIcon");
const attachmentMenu = document.getElementById("attachmentMenu");
const messageContextMenu = document.getElementById("messageContextMenu");
const contextMenuOverlay = document.getElementById("contextMenuOverlay");
const replyPreview = document.getElementById("replyPreview");
const replyPreviewInfo = document.getElementById("replyPreviewInfo");
const replyPreviewClose = document.getElementById("replyPreviewClose");
const chatSearchWrapper = document.getElementById("chatSearchWrapper");
const chatSearchBar = document.getElementById("chatSearchBar");
const chatSearchInnerIcon = document.getElementById("chatSearchInnerIcon");
const chatSearchInput = document.getElementById("chatSearchInput");
const chatSearchCount = document.getElementById("chatSearchCount");
const chatSearchEmptyLabel = document.getElementById("chatSearchEmptyLabel");
const chatSearchClearBtn = document.getElementById("chatSearchClearBtn");
const chatSearchIcon = document.getElementById("chatSearchIcon");
const chatSearchClearIcon = document.getElementById("chatSearchClearIcon");
const chatSearchPrevBtn = document.getElementById("chatSearchPrevBtn");
const chatSearchNextBtn = document.getElementById("chatSearchNextBtn");
const deleteConfirmOverlay = document.getElementById("deleteConfirmOverlay");
const deleteForAllOption = document.getElementById("deleteForAllOption");
const deleteForSelfOption = document.getElementById("deleteForSelfOption");
// --- Контакты ---
const contactsButton = document.getElementById("contactsButton");
const contactsSection = document.getElementById("contactsSection");
const contactsList = document.getElementById("contactsList");
const contactsEmpty = document.getElementById("contactsEmpty");
const contactsCount = document.getElementById("contactsCount");
const openAddContactBtn = document.getElementById("openAddContactBtn");
const addContactModal = document.getElementById("addContactModal");
const addContactForm = document.getElementById("addContactForm");
const addContactCloseBtn = document.getElementById("addContactCloseBtn");
const cancelAddContact = document.getElementById("cancelAddContact");
const contactFirstNameInput = document.getElementById("contactFirstName");
const contactLastNameInput = document.getElementById("contactLastName");
const contactEmailInput = document.getElementById("contactEmail");
const addContactError = document.getElementById("addContactError");

// === Элементы модального окна профиля ===
const profileSection = document.getElementById("profileSection");
const profileBackBtn = document.getElementById("profileBackBtn");
const profileHeaderBackground = document.getElementById("profileHeaderBackground");
const profileHeaderBgImg = document.getElementById("profileHeaderBgImg");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const profileQuote = document.getElementById("profileQuote");
const profileCallBtn = document.getElementById("profileCallBtn");
const profileVideoCallBtn = document.getElementById("profileVideoCallBtn");
const profileMessageBtn = document.getElementById("profileMessageBtn");
const profileGiftBtn = document.getElementById("profileGiftBtn");
const profileMenuBtn = document.getElementById("profileMenuBtn");
const profileContentArea = document.getElementById("profileContentArea");
const profileMediaTabs = document.querySelectorAll(".profile-media-tab");
const avatarContainer = document.getElementById("avatar-container");


// === Эти переменные передаются из chats.html ===
const currentUserEmail = window.CURRENT_USER_EMAIL;
const currentUserId = window.CURRENT_USER_ID;

let activeChatId = null;
let isChatOpenedFromUrl = false; // Флаг, что чат открыт по URL и не должен закрываться

// Защита от закрытия чата: перехватываем все попытки закрыть чат, если он открыт по URL
let isProtectionActive = false;
let protectionInterval = null;
let protectionObserver = null;

// --------------------------
// Контакты
// --------------------------
const toggleHidden = (el, hidden) => {
  if (!el) return;
  if (hidden) {
    el.classList.add("hidden");
  } else {
    el.classList.remove("hidden");
  }
};

const defaultContactsEmptyText =
  (contactsEmpty && contactsEmpty.textContent) || "Пока нет контактов";

function formatContactStatus(lastSeen, isOnline) {
  if (isOnline) {
    return "В сети";
  }

  // Иногда backend может прислать строку "online"
  if (typeof lastSeen === "string" && lastSeen.toLowerCase() === "online") {
    return "В сети";
  }
  
  if (!lastSeen) {
    return "";
  }
  
  try {
    const d = new Date(lastSeen);
    if (isNaN(d.getTime())) return "";
    
    const now = new Date();
    const diffMs = now - d;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffMs / (1000 * 60));
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);
    const diffWeek = Math.floor(diffDay / 7);
    const diffMonth = Math.floor(diffDay / 30);
    const diffYear = Math.floor(diffDay / 365);
    
    if (diffSec < 60) return "Только что";
    if (diffMin < 60) return `Был(а) ${diffMin} мин. назад`;
    if (diffHour < 24) return `Был(а) ${diffHour} ч. назад`;
    if (diffDay === 1) {
      const timeStr = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
      return `Был(а) вчера в ${timeStr}`;
    }
    if (diffDay < 7) return `Был(а) ${diffDay} дн. назад`;
    if (diffWeek < 4) return `Был(а) ${diffWeek} нед. назад`;
    if (diffMonth < 12) return `Был(а) ${diffMonth} мес. назад`;
    if (diffYear > 0) return `Был(а) ${diffYear} г. назад`;
    return d.toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (e) {
    return typeof lastSeen === "string" ? lastSeen : "";
  }
}

function renderContactsList(contacts = []) {
  if (!contactsList) return;
  contactsList.innerHTML = "";

  if (!contacts || contacts.length === 0) {
    if (contactsEmpty) contactsEmpty.textContent = defaultContactsEmptyText;
    toggleHidden(contactsEmpty, false);
    return;
  }
  toggleHidden(contactsEmpty, true);

  contacts.forEach((c) => {
    const displayName =
      c.display_name || c.full_name || c.username || c.email || "Контакт";
    const metaText = `${displayName} ${c.email || ""} ${
      c.username || ""
    }`.toLowerCase();
    
    const isOnline = c.is_online || false;
    const lastSeen = c.last_seen;
    const status = formatContactStatus(lastSeen, isOnline);
    const statusClass = isOnline ? "online" : "";

    const li = document.createElement("li");
    li.className = "contact-card";
    li.dataset.filterText = metaText;
    li.dataset.email = c.email || "";
    li.dataset.username = c.username || "";
    li.dataset.displayName = displayName;
    li.innerHTML = `
      <div class="contact-avatar">
        <img src="${c.profile_picture || "/images/юзер.svg"}" alt="${displayName}" />
        ${isOnline ? '<div class="contact-online-dot"></div>' : ''}
      </div>
      <div class="contact-info">
        <div class="contact-name">
          ${displayName}
          ${c.is_favorite ? '<span class="contact-name-star">⭐</span>' : ''}
        </div>
        <div class="contact-status ${statusClass}">${status}</div>
      </div>
    `;

    li.addEventListener("click", () => {
      const chatsBtn = document.getElementById("chatsButton");
      if (chatsBtn) {
        chatsBtn.click();
      }
      setTimeout(() => {
        if (typeof startChatWithUser === "function" && c.email) {
          startChatWithUser(c.email, displayName, c.username || "");
        }
      }, 0);
    });

    contactsList.appendChild(li);
  });
}

function filterContactsList(query = "") {
  if (!contactsList) return;
  const q = (query || "").trim().toLowerCase();
  const cards = contactsList.querySelectorAll(".contact-card");

  if (!cards.length) {
    if (contactsEmpty) contactsEmpty.textContent = defaultContactsEmptyText;
    toggleHidden(contactsEmpty, false);
    return;
  }

  let visible = 0;
  cards.forEach((card) => {
    const text = (card.dataset.filterText || "").toLowerCase();
    const match = !q || text.includes(q);
    card.classList.toggle("hidden", !match);
    card.style.display = match ? "flex" : "none";
    if (match) visible += 1;
  });

  if (contactsEmpty) {
    contactsEmpty.textContent =
      visible === 0 && q ? "Нет совпадений" : defaultContactsEmptyText;
  }
  toggleHidden(contactsEmpty, visible !== 0);
}

async function loadContacts() {
  if (!contactsSection) return;
  try {
    const resp = await fetch(`${API_BASE_URL}/api/contacts`);
    if (!resp.ok) throw new Error("Не удалось загрузить контакты");
    const data = await resp.json();
    const contactsCountDisplay = document.getElementById("contactsCountDisplay");
    if (contactsCountDisplay) {
      contactsCountDisplay.textContent = data.count || 0;
    }
    if (contactsCount) {
      contactsCount.textContent = `${data.count || 0} контактов`;
    }
    renderContactsList(data.contacts || []);
  } catch (err) {
    console.error(err);
    const contactsCountDisplay = document.getElementById("contactsCountDisplay");
    if (contactsCountDisplay) {
      contactsCountDisplay.textContent = "0";
    }
    if (contactsCount) contactsCount.textContent = "Контакты недоступны";
    renderContactsList([]);
  }
}

function resetContactsSearch() {
  // Поиск убран из новой структуры
}

function openAddContactModal() {
  if (!addContactModal) return;
  toggleHidden(addContactModal, false);
  if (addContactError) toggleHidden(addContactError, true);
  if (contactFirstNameInput) contactFirstNameInput.focus();
}

function closeAddContactModal() {
  toggleHidden(addContactModal, true);
  if (addContactForm) addContactForm.reset();
  if (addContactError) toggleHidden(addContactError, true);
}

function showAddContactError(message) {
  if (!addContactError) return;
  addContactError.textContent = message;
  toggleHidden(addContactError, false);
}

// Делаем функцию доступной глобально для использования из других скриптов
window.applyContactName = function applyContactName(contactEmail, displayName, profilePicture, username) {
  if (!contactEmail || !displayName) return false;
  
  console.log('[applyContactName] Начинаем обновление для:', contactEmail, displayName);
  
  // Нормализуем email для поиска (нижний регистр, без пробелов)
  const normalizedEmail = contactEmail.toLowerCase().trim();
  
  // Обновляем все чаты с этим контактом (на случай, если их несколько)
  // Пробуем разные варианты селекторов
  let chatButtons = document.querySelectorAll(
    `.chat-list-item-btn[data-interlocutor-email="${normalizedEmail}"]`
  );
  
  // Если не нашли, пробуем без учета регистра через перебор всех элементов
  if (chatButtons.length === 0) {
    const allChatButtons = document.querySelectorAll('.chat-list-item-btn');
    chatButtons = Array.from(allChatButtons).filter(btn => {
      const btnEmail = (btn.dataset.interlocutorEmail || '').toLowerCase().trim();
      return btnEmail === normalizedEmail;
    });
  }
  
  console.log('[applyContactName] Найдено чатов для обновления:', chatButtons.length);
  
  if (chatButtons.length === 0) {
    console.warn('[applyContactName] Не найдено чатов с email:', normalizedEmail);
    return false;
  }
  
  let updated = false;
  chatButtons.forEach((chatButton, index) => {
    // Обновляем все атрибуты данных
    chatButton.dataset.contactDisplayName = displayName;
    chatButton.dataset.chatName = displayName;
    
    // Обновляем отображаемое имя
    const nameEl = chatButton.querySelector(".chat-name");
    if (nameEl) {
      nameEl.textContent = displayName;
      updated = true;
      console.log(`[applyContactName] Обновлено имя чата ${index + 1}:`, displayName);
    } else {
      console.warn(`[applyContactName] Не найден элемент .chat-name в чате ${index + 1}`);
    }
    
    // Обновляем username, если он есть
    if (username) {
      chatButton.dataset.interlocutorUsername = username;
    }
    
    // Обновляем аватар, если он есть
    if (profilePicture) {
      const avatarImg = chatButton.querySelector("img");
      if (avatarImg) {
        avatarImg.src = profilePicture;
        avatarImg.alt = displayName;
        updated = true;
        console.log(`[applyContactName] Обновлен аватар чата ${index + 1}`);
      }
      chatButton.dataset.avatarUrl = profilePicture;
    }
  });

  // Обновляем заголовок активного чата, если он открыт
  if (activeChatId) {
    const activeBtn = document.querySelector(
      `.chat-list-item-btn[data-chat-id="${activeChatId}"]`
    );
    if (
      activeBtn &&
      activeBtn.dataset.interlocutorEmail &&
      activeBtn.dataset.interlocutorEmail.toLowerCase().trim() === normalizedEmail &&
      currentChatTitle
    ) {
      currentChatTitle.textContent = displayName;
      updated = true;
      
      // Обновляем аватар в заголовке чата, если он открыт
      if (profilePicture) {
        const chatHeaderAvatar = document.querySelector(".chat-header-avatar img");
        if (chatHeaderAvatar) {
          chatHeaderAvatar.src = profilePicture;
          chatHeaderAvatar.alt = displayName;
        }
      }
    }
  }
  
  console.log('[applyContactName] Обновление завершено, успешно:', updated);
  return updated;
}

// Поиск контактов убран из новой структуры

// Инициализация обработчиков контактов с делегированием
function initContactsHandlers() {
  // Открытие модального окна добавления контакта
  document.addEventListener("click", (e) => {
    if (e.target.closest("#openAddContactBtn")) {
      e.preventDefault();
      e.stopPropagation();
      openAddContactModal();
    }
    
    // Закрытие модального окна
    if (e.target.closest("#addContactCloseBtn") || e.target.closest("#cancelAddContact")) {
      e.preventDefault();
      e.stopPropagation();
      closeAddContactModal();
    }
  });
  
  // Прямые обработчики для надежности
  const openAddContactBtn = document.getElementById("openAddContactBtn");
  if (openAddContactBtn) {
    openAddContactBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openAddContactModal();
    });
  }

  const addContactCloseBtn = document.getElementById("addContactCloseBtn");
  if (addContactCloseBtn) {
    addContactCloseBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeAddContactModal();
    });
  }

  const cancelAddContact = document.getElementById("cancelAddContact");
  if (cancelAddContact) {
    cancelAddContact.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeAddContactModal();
    });
  }
}

// Инициализируем обработчики контактов при загрузке
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(initContactsHandlers, 50);
  });
} else {
  setTimeout(initContactsHandlers, 50);
}

window.addEventListener("contactsTabOpened", () => {
  resetContactsSearch();
  loadContacts();
  // Инициализируем обработчики при открытии вкладки
  setTimeout(() => {
    initContactsHandlers();
    initContactsButtons();
    initAddContactForm();
  }, 50);
});

// Обработчик события добавления контакта для обновления списка чатов
window.addEventListener("contactAdded", (event) => {
  const contact = event.detail;
  if (contact && contact.email && contact.display_name) {
    applyContactName(
      contact.email,
      contact.display_name,
      contact.profile_picture,
      contact.username
    );
  }
});

// Инициализация обработчиков кнопок контактов
function initContactsButtons() {
  // Обработчик кнопки сортировки (делегирование)
  document.addEventListener("click", (e) => {
    if (e.target.closest("#contactsSortBtn")) {
      e.preventDefault();
      e.stopPropagation();
      // TODO: Реализовать сортировку контактов
      console.log("Сортировка контактов");
    }
    
    // Обработчик кнопки приглашения по ссылке
    if (e.target.closest("#contactsInviteLinkBtn")) {
      e.preventDefault();
      e.stopPropagation();
      // TODO: Реализовать функциональность приглашения по ссылке
      console.log("Приглашение по ссылке");
    }
  });
  
  // Прямые обработчики для надежности
  const contactsSortBtn = document.getElementById("contactsSortBtn");
  if (contactsSortBtn) {
    contactsSortBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      console.log("Сортировка контактов");
    });
  }

  const contactsInviteLinkBtn = document.getElementById("contactsInviteLinkBtn");
  if (contactsInviteLinkBtn) {
    contactsInviteLinkBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      console.log("Приглашение по ссылке");
    });
  }
}

// Инициализируем обработчики кнопок контактов
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(initContactsButtons, 50);
  });
} else {
  setTimeout(initContactsButtons, 50);
}

// Инициализация обработчика формы добавления контакта
function initAddContactForm() {
  const addContactForm = document.getElementById("addContactForm");
  if (addContactForm) {
    // Удаляем старый обработчик, если есть
    const newForm = addContactForm.cloneNode(true);
    addContactForm.parentNode.replaceChild(newForm, addContactForm);
    
    newForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      const contactFirstNameInput = document.getElementById("contactFirstName");
      const contactLastNameInput = document.getElementById("contactLastName");
      const contactEmailInput = document.getElementById("contactEmail");
      
      if (!contactFirstNameInput || !contactEmailInput) {
        console.error("Элементы формы добавления контакта не найдены");
        return;
      }
      
      const firstName = contactFirstNameInput.value.trim();
      const lastName = contactLastNameInput?.value.trim();
      const email = contactEmailInput.value.trim().toLowerCase();

    if (!firstName) {
      showAddContactError("Имя обязательно");
      return;
    }
    if (!email) {
      showAddContactError("Укажите почту");
      return;
    }

    try {
      const resp = await fetch(`${API_BASE_URL}/api/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          first_name: firstName,
          last_name: lastName || null,
        }),
      });

      if (resp.status === 404) {
        showAddContactError("Пользователя нет в Figma");
        return;
      }

      if (!resp.ok) {
        showAddContactError("Не удалось добавить контакт");
        return;
      }

      const data = await resp.json();
      closeAddContactModal();
      await loadContacts();
      if (data.contact) {
        // Пытаемся обновить список чатов без перезагрузки
        const updated = applyContactName(
          data.contact.email, 
          data.contact.display_name,
          data.contact.profile_picture,
          data.contact.username
        );
        
        // Если не удалось обновить, перезагружаем страницу для получения свежих данных с сервера
        if (!updated) {
          console.log('[applyContactName] Перезагружаем страницу для обновления списка чатов');
          window.location.reload();
          return;
        }
        
        // Отправляем событие для синхронизации с другими вкладками/страницами
        window.dispatchEvent(new CustomEvent('contactAdded', {
          detail: data.contact
        }));
      }
    } catch (err) {
      console.error(err);
      showAddContactError("Произошла ошибка, попробуйте еще раз");
    }
  });
  
  console.log("Обработчик формы добавления контакта инициализирован");
  }
}

// Инициализируем обработчик формы при загрузке
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(initAddContactForm, 50);
  });
} else {
  setTimeout(initAddContactForm, 50);
}

// Также инициализируем при открытии вкладки контактов
window.addEventListener("contactsTabOpened", () => {
  setTimeout(initAddContactForm, 50);
});

function protectChatFromClosing() {
  if (!isChatOpenedFromUrl || !activeChatId || !chatWindow) return;
  if (isProtectionActive) return; // Защита уже активна
  
  isProtectionActive = true;
  console.log("[Telegram Logic] Активирована ПОЛНАЯ защита от закрытия чата. activeChatId:", activeChatId);
  
  // Функция для принудительного открытия чата
  const forceOpenChat = () => {
    if (isChatOpenedFromUrl && activeChatId && chatWindow) {
      chatWindow.classList.remove("hidden");
      chatWindow.style.display = "";
      chatWindow.style.visibility = "visible";
      chatWindow.style.opacity = "1";
      chatWindow.style.height = "";
      chatWindow.style.width = "";
    }
    if (isChatOpenedFromUrl && activeChatId && chatEmptyState) {
      chatEmptyState.classList.add("hidden");
      chatEmptyState.style.display = "none";
      chatEmptyState.style.visibility = "hidden";
      chatEmptyState.style.opacity = "0";
    }
  };
  
  // Перехватываем изменения класса hidden у chatWindow
  const originalAdd = chatWindow.classList.add.bind(chatWindow.classList);
  chatWindow.classList.add = function(...args) {
    if (args.includes('hidden') && isChatOpenedFromUrl && activeChatId) {
      console.warn("[Telegram Logic] БЛОКИРОВАНО: попытка закрыть чат через classList.add('hidden')");
      forceOpenChat();
      return; // Блокируем добавление класса hidden
    }
    return originalAdd(...args);
  };
  
  // Перехватываем toggle
  const originalToggle = chatWindow.classList.toggle.bind(chatWindow.classList);
  chatWindow.classList.toggle = function(...args) {
    if (args.includes('hidden') && isChatOpenedFromUrl && activeChatId) {
      console.warn("[Telegram Logic] БЛОКИРОВАНО: попытка закрыть чат через classList.toggle('hidden')");
      forceOpenChat();
      return false; // Возвращаем false (класс не добавлен)
    }
    return originalToggle(...args);
  };
  
  // Перехватываем изменения style.display
  const originalStyleDisplay = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'style')?.get;
  if (chatWindow.style) {
    const styleDescriptor = Object.getOwnPropertyDescriptor(chatWindow.style, 'display');
    if (styleDescriptor && styleDescriptor.set) {
      const originalSet = styleDescriptor.set;
      Object.defineProperty(chatWindow.style, 'display', {
        set: function(value) {
          if ((value === 'none' || value === '') && isChatOpenedFromUrl && activeChatId) {
            console.warn("[Telegram Logic] БЛОКИРОВАНО: попытка закрыть чат через style.display");
            forceOpenChat();
            return; // Блокируем установку display: none
          }
          originalSet.call(this, value);
        },
        get: styleDescriptor.get,
        configurable: true
      });
    }
  }
  
  // Перехватываем изменения класса hidden у chatEmptyState
  if (chatEmptyState) {
    const originalRemove = chatEmptyState.classList.remove.bind(chatEmptyState.classList);
    chatEmptyState.classList.remove = function(...args) {
      if (args.includes('hidden') && isChatOpenedFromUrl && activeChatId) {
        console.warn("[Telegram Logic] БЛОКИРОВАНО: попытка показать пустое состояние");
        forceOpenChat();
        return; // Блокируем удаление класса hidden
      }
      return originalRemove(...args);
    };
    
    const originalToggleEmpty = chatEmptyState.classList.toggle.bind(chatEmptyState.classList);
    chatEmptyState.classList.toggle = function(...args) {
      if (args.includes('hidden') && isChatOpenedFromUrl && activeChatId) {
        console.warn("[Telegram Logic] БЛОКИРОВАНО: попытка показать пустое состояние через toggle");
        forceOpenChat();
        return true; // Возвращаем true (класс остается)
      }
      return originalToggleEmpty(...args);
    };
  }
  
  // Используем MutationObserver для отслеживания изменений в DOM
  if (typeof MutationObserver !== 'undefined') {
    protectionObserver = new MutationObserver((mutations) => {
      if (!isChatOpenedFromUrl || !activeChatId) return;
      
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes' && mutation.target === chatWindow) {
          if (mutation.attributeName === 'class' && chatWindow.classList.contains('hidden')) {
            console.warn("[Telegram Logic] БЛОКИРОВАНО: обнаружено изменение класса через DOM");
            forceOpenChat();
          }
          if (mutation.attributeName === 'style') {
            const display = chatWindow.style.display;
            if (display === 'none' || (display === '' && chatWindow.classList.contains('hidden'))) {
              console.warn("[Telegram Logic] БЛОКИРОВАНО: обнаружено изменение style через DOM");
              forceOpenChat();
            }
          }
        }
      });
    });
    
    protectionObserver.observe(chatWindow, {
      attributes: true,
      attributeFilter: ['class', 'style'],
      childList: false,
      subtree: false
    });
  }
  
  // Постоянная проверка каждые 50мс (бесконечно, пока чат открыт по URL)
  protectionInterval = setInterval(() => {
    if (!isChatOpenedFromUrl || !activeChatId) {
      clearInterval(protectionInterval);
      protectionInterval = null;
      if (protectionObserver) {
        protectionObserver.disconnect();
        protectionObserver = null;
      }
      isProtectionActive = false;
      return;
    }
    
    // Проверяем и принудительно открываем чат, если он закрыт
    if (chatWindow.classList.contains('hidden') || 
        chatWindow.style.display === 'none' || 
        chatWindow.style.visibility === 'hidden') {
      console.warn("[Telegram Logic] Обнаружен закрытый чат, принудительно открываем. activeChatId:", activeChatId);
      forceOpenChat();
    }
    
    // Проверяем и скрываем пустое состояние, если оно показано
    if (chatEmptyState && !chatEmptyState.classList.contains('hidden')) {
      console.warn("[Telegram Logic] Обнаружено пустое состояние, скрываем его. activeChatId:", activeChatId);
      forceOpenChat();
    }
  }, 50); // Проверяем каждые 50мс
}
// Делаем activeChatId доступным глобально для других модулей
Object.defineProperty(window, 'activeChatId', {
  get: () => activeChatId,
  set: (value) => { 
    activeChatId = value;
    console.log("activeChatId установлен:", value);
  },
  configurable: true,
  enumerable: true
});

let ws = null; // Это будет НАШЕ ЕДИНОЕ соединение
const renderedMessageIds = new Set();
let shouldShowEmptyState = false; // Флаг для показа пустого состояния после переключения из настроек

// === Состояние для ответа и редактирования ===
let replyingToMessage = null;
let editingMessageId = null;

// === Переменные и состояние для записи аудио ===
const micIcon = document.getElementById("micIcon");
const voiceRecordingButton = document.getElementById("voiceRecordingButton");
const voiceTimerEl = document.getElementById("voiceTimer");
const chatInputForm = document.querySelector(".chat-input-form");
let mediaRecorder = null;
let mediaStream = null;
let audioChunks = [];
let recordingStartTs = 0;
let recordingTimerId = null;
let isCancelling = false;
let startPointerX = 0;
let audioContext = null;
let analyser = null;
let sourceNode = null;
let rafWave = null;

// Глобальное управление воспроизведением аудио
let currentPlayingAudio = {
  element: null,
  audioBar: null,
  messageId: null,
  fileUrl: null,
  duration: 0
};

// Глобальная остановка текущего аудио (чаты/профиль), кроме указанного экземпляра
function stopCurrentAudio(exceptElement = null) {
  if (currentPlayingAudio.element && currentPlayingAudio.element !== exceptElement) {
    currentPlayingAudio.element.pause();
    currentPlayingAudio.element.currentTime = 0;
    
    // Сбрасываем UI для предыдущего элемента
    if (currentPlayingAudio.audioBar) {
      resetAudioBarUI(currentPlayingAudio.audioBar, currentPlayingAudio.duration);
    }
    
    // Синхронизируем состояние в другом месте (чат/профиль)
    syncAudioState(currentPlayingAudio.messageId, currentPlayingAudio.fileUrl, false);
    
    currentPlayingAudio.element = null;
    currentPlayingAudio.audioBar = null;
    currentPlayingAudio.messageId = null;
    currentPlayingAudio.fileUrl = null;
    currentPlayingAudio.duration = 0;
  }
}

// Синхронизация состояния воспроизведения между чатом и профилем
function syncAudioState(messageId, fileUrl, isPlaying) {
  if (!messageId && !fileUrl) return;
  
  // Ищем соответствующий элемент в чате
  if (messageId) {
    const chatAudioBar = document.querySelector(`.audio-bar[data-message-id="${messageId}"]`);
    if (chatAudioBar && chatAudioBar !== currentPlayingAudio.audioBar) {
      const chatPlayIcon = chatAudioBar.querySelector(".audio-play-icon");
      const chatPauseIcon = chatAudioBar.querySelector(".audio-pause-icon");
      if (chatPlayIcon && chatPauseIcon) {
        chatPlayIcon.style.display = isPlaying ? "none" : "block";
        chatPauseIcon.style.display = isPlaying ? "block" : "none";
      }
      if (isPlaying) {
        chatAudioBar.classList.add("playing");
      } else {
        chatAudioBar.classList.remove("playing");
      }
    }
  }
  
  // Ищем соответствующий элемент в профиле по file_url
  if (fileUrl) {
    const profileVoiceItems = document.querySelectorAll(".profile-voice-item");
    profileVoiceItems.forEach(voiceItem => {
      const playCircle = voiceItem.querySelector(".profile-voice-play-circle");
      if (playCircle && playCircle.dataset.audioUrl === fileUrl && voiceItem !== currentPlayingAudio.audioBar) {
        const profilePlayIcon = voiceItem.querySelector(".profile-voice-play-icon");
        const profilePauseIcon = voiceItem.querySelector(".profile-voice-pause-icon");
        if (profilePlayIcon && profilePauseIcon) {
          profilePlayIcon.style.display = isPlaying ? "none" : "block";
          profilePauseIcon.style.display = isPlaying ? "block" : "none";
        }
        if (isPlaying) {
          voiceItem.classList.add("playing");
        } else {
          voiceItem.classList.remove("playing");
        }
      }
    });
  }
}

// Сброс состояния бара аудио
function resetAudioBarUI(audioBar, durationSec = 0) {
  if (!audioBar) return;
  
  // Проверяем, это элемент профиля или чата
  const isProfileVoice = audioBar.classList.contains("profile-voice-item");
  const voiceItem = isProfileVoice ? audioBar : audioBar.closest(".profile-voice-item");
  
  // Поддержка старого дизайна (в чате)
  const playIcon = audioBar.querySelector(".audio-play-icon") || (voiceItem ? voiceItem.querySelector(".profile-voice-play-icon") : null);
  const pauseIcon = audioBar.querySelector(".audio-pause-icon") || (voiceItem ? voiceItem.querySelector(".profile-voice-pause-icon") : null);
  const progressBar = audioBar.querySelector(".audio-progress-bar") || (voiceItem ? voiceItem.querySelector(".profile-voice-progress-bar") : null);
  const timeDisplay = audioBar.querySelector(".audio-time-display");
  const bars = audioBar.querySelectorAll(".audio-wave-bar") || (voiceItem ? voiceItem.querySelectorAll(".profile-voice-wave-bar") : []);
  
  if (playIcon) playIcon.style.display = "block";
  if (pauseIcon) pauseIcon.style.display = "none";
  if (progressBar) progressBar.style.width = "0%";
  if (timeDisplay && durationSec) {
    timeDisplay.textContent = formatAudioDuration(durationSec);
  }
  
  // Убираем класс playing
  if (isProfileVoice || voiceItem) {
    if (voiceItem) voiceItem.classList.remove("playing");
  } else {
    audioBar.classList.remove("playing");
  }
  
  // Сбрасываем все бары waveform
  bars.forEach((bar) => bar.classList.remove("played"));
}

// ===========================
// === Хелперы (ОБНОВЛЕНЫ) ===
// ===========================

// === Функции для работы с черновиками ===
function saveDraft(chatId, text) {
  if (!chatId) return;
  const key = `draft_${chatId}`;
  if (text && text.trim()) {
    localStorage.setItem(key, text.trim());
  } else {
    localStorage.removeItem(key);
  }
  updateChatListDraft(chatId, text && text.trim() ? text.trim() : null);
}

function loadDraft(chatId) {
  if (!chatId) return "";
  const key = `draft_${chatId}`;
  return localStorage.getItem(key) || "";
}

function clearDraft(chatId) {
  if (!chatId) return;
  const key = `draft_${chatId}`;
  localStorage.removeItem(key);
  updateChatListDraft(chatId, null);
}

function updateChatListDraft(chatId, draftText) {
  if (!chatId) return;
  const btn = document.querySelector(`.chat-list-item-btn[data-chat-id="${chatId}"]`);
  if (!btn) return;
  
  const lastMessageEl = btn.querySelector(".last-message");
  if (!lastMessageEl) return;
  
  if (draftText) {
    // Показываем черновик красным цветом
    lastMessageEl.textContent = draftText;
    lastMessageEl.style.color = "var(--color-accent-danger, #dc1010)";
    lastMessageEl.style.fontStyle = "italic";
    lastMessageEl.dataset.isDraft = "true";
    btn.dataset.hasDraft = "true";
  } else {
    // Возвращаем обычное сообщение
    const originalText = lastMessageEl.dataset.originalText || "Нет сообщений";
    lastMessageEl.textContent = originalText;
    lastMessageEl.style.color = "";
    lastMessageEl.style.fontStyle = "";
    lastMessageEl.removeAttribute("data-is-draft");
    btn.removeAttribute("data-has-draft");
  }
  
  // Пересортировываем список чатов
  sortChatList();
}

function formatTime(iso) {
  if (!iso) return "";
  // JavaScript Date автоматически конвертирует UTC время в локальный часовой пояс
  const d = new Date(iso);
  // Проверяем, что дата валидна
  if (isNaN(d.getTime())) return "";
  // Используем локальное время браузера (автоматически конвертируется из UTC)
  return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

// === НОВЫЙ ХЕЛПЕР: Форматирование статуса "Был(а) в сети..." ===
function formatLastSeen(lastSeen, isOnline) {
  // 1. Если "Печатает...", он важнее (логика в setTypingStatus)
  if (currentChatStatus.classList.contains("typing-status")) {
    return currentChatStatus.textContent;
  }

  // 2. Если это бот, показываем "бот"
  if (lastSeen === "bot") {
    return "бот";
  }

  // 3. Если в сети
  if (isOnline) {
    return "в сети";
  }

  // 4. Если не в сети, форматируем время
  if (!lastSeen || lastSeen === "online") {
    // "online" но isOnline=false значит только что вышел
    return "был(а) только что";
  }

  try {
    const d = new Date(lastSeen);
    if (isNaN(d.getTime())) return ""; // Невалидная дата

    const now = new Date();
    const diffMs = now - d;
    const diffMin = Math.floor(diffMs / (1000 * 60));
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 1) return "был(а) только что";
    if (diffMin < 60) return `был(а) ${diffMin} мин. назад`;
    if (diffHour < 24) return `был(а) ${diffHour} ч. назад`;
    if (diffDay === 1) return `был(а) вчера в ${formatTime(lastSeen)}`;
    return `был(а) ${d.toLocaleDateString("ru-RU")}`;
  } catch (e) {
    console.warn("Could not parse lastSeen date:", lastSeen);
    return "";
  }
}

// === КОНЕЦ НОВОГО ХЕЛПЕРА ===

// === scrollToBottom теперь по умолчанию "smooth" ===
function scrollToBottom() {
  chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: "smooth" });
}

function toggleSendButton() {
  sendButton.classList.toggle("hidden", messageInput.value.trim().length === 0);
}

async function pinMessage(messageId) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/pin_message/${messageId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.detail || "Ошибка закрепления сообщения");
    }
    const result = await response.json();
    console.log(result.message);
    closeContextMenu();
  } catch (error) {
    console.error("Ошибка закрепления сообщения:", error);
    alert(error.message || "Не удалось закрепить сообщение");
  }
}

function updatePinnedMessage(pinnedMessageId, pinnedMessage) {
  let pinnedContainer = document.getElementById("pinnedMessageContainer");
  
  if (!pinnedMessageId || !pinnedMessage) {
    // Удаляем контейнер, если сообщение откреплено
    if (pinnedContainer) {
      pinnedContainer.remove();
    }
    return;
  }
  
  // Если данных сообщения нет, пытаемся получить их из DOM
  if (!pinnedMessage.content && !pinnedMessage.type) {
    const messageEl = document.querySelector(`.message[data-message-id="${pinnedMessageId}"]`);
    if (messageEl) {
      const msgContent = messageEl.querySelector(".message-content");
      const isOutgoing = messageEl.classList.contains("outgoing");
      pinnedMessage = {
        sender_id: isOutgoing ? currentUserEmail : "other",
        content: msgContent ? msgContent.textContent : "",
        type: "text"
      };
    } else {
      // Если сообщение не найдено в DOM, не показываем закрепленное
      return;
    }
  }
  
  // Создаем контейнер, если его нет
  if (!pinnedContainer) {
    pinnedContainer = document.createElement("div");
    pinnedContainer.id = "pinnedMessageContainer";
    pinnedContainer.className = "pinned-message-container";
    // Вставляем после хедера, перед сообщениями
    const chatHeader = document.querySelector(".chat-header");
    const chatMessages = document.getElementById("chatMessages");
    if (chatHeader && chatMessages) {
      chatHeader.parentNode.insertBefore(pinnedContainer, chatMessages);
    } else if (chatHeader) {
      chatHeader.parentNode.appendChild(pinnedContainer);
    }
  }
  
  // Формируем контент закрепленного сообщения
  const senderName = pinnedMessage.sender_id === currentUserEmail ? "Вы" : "Собеседник";
  let contentText = pinnedMessage.content || "";
  if (pinnedMessage.type === "image") {
    contentText = contentText || "Фото";
  } else if (pinnedMessage.type === "video") {
    contentText = contentText || "Видео";
  } else if (pinnedMessage.type === "file") {
    contentText = pinnedMessage.filename || "Файл";
  } else if (pinnedMessage.type === "audio") {
    contentText = "Голосовое сообщение";
  }
  
  pinnedContainer.innerHTML = `
    <div class="pinned-message-content">
      <div class="pinned-message-icon">
        <svg width="14" height="19" viewBox="0 0 14 19" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M4.85714 5.28571V11.2857C4.85714 12.4692 5.81653 13.4286 7 13.4286C8.18347 13.4286 9.14286 12.4692 9.14286 11.2857V5.07143C9.14286 2.82284 7.32002 1 5.07143 1C2.82284 1 1 2.82284 1 5.07143V11.7143C1 15.028 3.68629 17.7143 7 17.7143C10.3137 17.7143 13 15.028 13 11.7143V5.28571" stroke="#02060F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="pinned-message-info">
        <div class="pinned-message-sender">${senderName}</div>
        <div class="pinned-message-text">${contentText}</div>
      </div>
      <button class="pinned-message-close" aria-label="Открепить">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M13.5 4.5L4.5 13.5M4.5 4.5L13.5 13.5" stroke="#02060F" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </button>
    </div>
  `;
  
  // Добавляем обработчик клика для открепления
  const closeBtn = pinnedContainer.querySelector(".pinned-message-close");
  if (closeBtn) {
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      pinMessage(pinnedMessageId);
    });
  }
  
  // Добавляем обработчик клика для прокрутки к сообщению
  const contentEl = pinnedContainer.querySelector(".pinned-message-content");
  if (contentEl) {
    contentEl.addEventListener("click", () => {
      const messageEl = document.querySelector(`.message[data-message-id="${pinnedMessageId}"]`);
      if (messageEl) {
        messageEl.scrollIntoView({ behavior: "smooth", block: "center" });
        messageEl.style.outline = "2px solid var(--color-primary)";
        setTimeout(() => {
          messageEl.style.outline = "";
        }, 2000);
      }
    });
  }
}

async function deleteMessage(messageId, deleteForAll, elementToRemove) {
  console.log(`Удаление ${messageId}, deleteForAll: ${deleteForAll}`);
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/delete_message/${messageId}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          delete_for_all: deleteForAll,
        }),
      }
    );

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.detail || "Ошибка удаления сообщения");
    }
    const result = await response.json();
    console.log(result.message);

    // Локальное удаление сообщения из DOM
    if (elementToRemove) {
      const row = elementToRemove.closest(".message-row");
      if (row) {
        row.remove();
      }
    }

    // Если удаляем только у себя — нужно обновить превью и сортировку чатов
    if (!deleteForAll && activeChatId) {
      const btn = document.querySelector(
        `.chat-list-item-btn[data-chat-id="${activeChatId}"]`
      );
      if (btn) {
        const lastBubble = chatMessages.querySelector(".message:last-of-type");
        let previewText = "Нет сообщений";
        let previewTimestampIso = null;

        if (lastBubble) {
          // Проверяем тип сообщения по наличию элементов
          const imageEl = lastBubble.querySelector(".message-image");
          const videoEl = lastBubble.querySelector(".message-video");
          const fileEl = lastBubble.querySelector(".message-file-container");
          const audioEl = lastBubble.querySelector(".audio-message");
          
          if (imageEl) {
            previewText = "Фотография";
          } else if (videoEl) {
            previewText = "Видео";
          } else if (fileEl) {
            const fileNameEl = fileEl.querySelector("[data-filename]");
            previewText = fileNameEl ? (fileNameEl.dataset.filename || fileNameEl.textContent) : "Файл";
          } else if (audioEl) {
            previewText = "Голосовое сообщение";
          } else {
            const contentEl = lastBubble.querySelector(".message-content");
            if (contentEl && contentEl.textContent.trim()) {
              previewText = contentEl.textContent;
            }
          }
          
          if (lastBubble.dataset.timestamp) {
            previewTimestampIso = lastBubble.dataset.timestamp;
          }
        }

        updateChatPreview(activeChatId, previewText);

        if (previewTimestampIso) {
          const timeEl = btn.querySelector(".chat-list-time");
          if (timeEl) {
            timeEl.textContent = formatTime(previewTimestampIso);
          }
          btn.dataset.lastTimestamp = previewTimestampIso;
        }

        // Пересортируем список чатов, чтобы чат "вернулся" на своё прошлое место
        if (typeof sortChatList === "function") {
          sortChatList();
        }
      }
    }
  } catch (err) {
    console.error("Ошибка при удалении сообщения:", err);
    alert(err.message);
  }
}

function sortChatList() {
  // ... (без изменений) ...
  const items = Array.from(chatListUl.querySelectorAll("li"));
  const chatItems = items.filter((li) =>
    li.querySelector(".chat-list-item-btn")
  );
  const otherItems = items.filter(
    (li) => !li.querySelector(".chat-list-item-btn")
  );

  chatItems.sort((liA, liB) => {
    const btnA = liA.querySelector(".chat-list-item-btn");
    const btnB = liB.querySelector(".chat-list-item-btn");
    
    // Приоритет чатам с черновиками
    const hasDraftA = btnA.dataset.hasDraft === "true";
    const hasDraftB = btnB.dataset.hasDraft === "true";
    
    if (hasDraftA && !hasDraftB) return -1; // A выше
    if (!hasDraftA && hasDraftB) return 1;  // B выше
    
    // Если оба с черновиками или оба без, сортируем по времени
    const timeA = btnA.dataset.lastTimestamp
      ? new Date(btnA.dataset.lastTimestamp)
      : new Date(0);
    const timeB = btnB.dataset.lastTimestamp
      ? new Date(btnB.dataset.lastTimestamp)
      : new Date(0);
    return timeB - timeA; // Новые вверху
  });

  chatListUl.innerHTML = "";
  otherItems.forEach((item) => chatListUl.appendChild(item));
  chatItems.forEach((item) => chatListUl.appendChild(item));
}

// ===================================
// === setUnreadCount (без изменений) ===
// ===================================

function setUnreadCount(chatId, count) {
  // ... (без изменений) ...
  const btn = document.querySelector(
    `.chat-list-item-btn[data-chat-id="${chatId}"]`
  );
  if (!btn) return;
  let unreadEl = btn.querySelector(".unread-count");
  if (!count || count <= 0) {
    if (unreadEl) {
      unreadEl.textContent = "0";
      unreadEl.classList.add("hidden");
    }
  } else {
    if (!unreadEl) {
      unreadEl = document.createElement("div");
      unreadEl.classList.add("unread-count");
      btn.appendChild(unreadEl);
    }
    unreadEl.textContent = count;
    unreadEl.classList.remove("hidden");
  }
}

// ===================================
// === setChatListTicks (без изменений) ===
// ===================================
function setChatListTicks(chatId, status) {
  // ... (без изменений) ...
  const btn = document.querySelector(
    `.chat-list-item-btn[data-chat-id="${chatId}"]`
  );
  if (!btn) return;
  const ticksEl = btn.querySelector(".chat-list-ticks");
  if (!ticksEl) {
    console.warn(`No .chat-list-ticks found for chat ${chatId}`);
    return;
  }
  if (status === "read") {
    ticksEl.innerHTML = `<img src="/images/read.svg" alt="Прочитано">`;
  } else if (status === "sent") {
    ticksEl.innerHTML = `<img src="/images/no_read.svg" alt="Отправлено">`;
  } else {
    ticksEl.innerHTML = "";
  }
}

// ===================================
// === ХЕЛПЕРЫ ДЛЯ "TYPING" (ОБНОВЛЕН) ===
// ===================================

function setTypingStatus(chatId, isTyping) {
  // ... (без изменений, эта логика уже обновлена) ...
  const btn = document.querySelector(
    `.chat-list-item-btn[data-chat-id="${chatId}"]`
  );
  if (btn) {
    const lastMsg = btn.querySelector(".last-message");
    if (lastMsg) {
      if (isTyping) {
        if (!lastMsg.classList.contains("typing-status")) {
          lastMsg.textContent = "Печатает...";
          lastMsg.classList.add("typing-status");
        }
      } else {
        if (lastMsg.classList.contains("typing-status")) {
          const originalText = lastMsg.dataset.originalText || "Нет сообщений";
          lastMsg.textContent = originalText;
          lastMsg.classList.remove("typing-status");
        }
      }
    }
  }
  if (chatId === activeChatId) {
    if (isTyping) {
      if (!currentChatStatus.classList.contains("typing-status")) {
        currentChatStatus.dataset.originalText = currentChatStatus.textContent;
        currentChatStatus.textContent = "Печатает...";
        currentChatStatus.classList.add("typing-status");
      }
    } else {
      if (currentChatStatus.classList.contains("typing-status")) {
        const originalStatus = currentChatStatus.dataset.originalText || "";
        currentChatStatus.textContent = originalStatus;
        currentChatStatus.classList.remove("typing-status");
      }
    }
  }
}

let typingTimer = null;
let isCurrentlyTyping = false;

// === Состояние поиска по сообщениям ===
let chatSearchMatches = [];
let chatSearchIndex = 0;
const CHAT_SEARCH_STATES = {
  IDLE: "idle",
  EMPTY: "empty",
  RESULTS: "results",
};
let chatSearchState = CHAT_SEARCH_STATES.IDLE;

function clearChatSearchHighlights() {
  if (!chatMessages) return;
  chatMessages
    .querySelectorAll(".message.search-match, .message.search-match-current")
    .forEach((msg) => {
      msg.classList.remove("search-match", "search-match-current");
    });
}

function applyChatSearchHighlight() {
  clearChatSearchHighlights();
  if (!chatSearchMatches.length) return;
  chatSearchMatches.forEach((el, idx) => {
    const bubble = el.closest(".message");
    if (!bubble) return;
    if (idx === chatSearchIndex) {
      bubble.classList.add("search-match-current");
      bubble.scrollIntoView({ block: "center", behavior: "smooth" });
    } else {
      bubble.classList.add("search-match");
    }
  });
}

function updateChatSearchSummary() {
  if (chatSearchCount) {
    if (!chatSearchMatches.length) {
      chatSearchCount.textContent = "";
    } else {
      chatSearchCount.textContent = `Найдено ${chatSearchIndex + 1} из ${chatSearchMatches.length}`;
    }
  }

}

function setChatSearchState(state) {
  chatSearchState = state;
  if (chatSearchBar) {
    chatSearchBar.dataset.state = state;
  }
  if (chatSearchIcon) {
    chatSearchIcon.src =
      state === CHAT_SEARCH_STATES.EMPTY ? "/images/search-01-red.svg" : "/images/search-01.svg";
  }
  if (chatSearchClearIcon) {
    chatSearchClearIcon.src =
      state === CHAT_SEARCH_STATES.EMPTY ? "/images/x-02-red.svg" : "/images/x-02-blue.svg";
  }
  if (chatSearchEmptyLabel) {
    chatSearchEmptyLabel.setAttribute(
      "aria-hidden",
      state === CHAT_SEARCH_STATES.EMPTY ? "false" : "true"
    );
  }
}

setChatSearchState(CHAT_SEARCH_STATES.IDLE);

function toggleMessageSearchResultsPanel(active) {
  if (chatListScroll) {
    chatListScroll.classList.toggle("hidden", active);
  }
  if (messageSearchResults) {
    messageSearchResults.classList.toggle("hidden", !active);
  }
}

function renderMessageSearchResults() {
  if (!messageSearchResultsList) return;
  messageSearchResultsList.innerHTML = "";

  if (!chatSearchMatches.length) {
    if (messageSearchResultsEmpty) {
      messageSearchResultsEmpty.classList.remove("hidden");
    }
    return;
  }
  if (messageSearchResultsEmpty) {
    messageSearchResultsEmpty.classList.add("hidden");
  }

  const chatAvatarSrc = currentChatAvatar?.src || "/images/юзер.svg";
  const chatTitleText = currentChatTitle?.textContent.trim() || "Собеседник";

  chatSearchMatches.forEach((contentEl, idx) => {
    const bubble = contentEl.closest(".message");
    if (!bubble) return;
    const isMine = bubble.classList.contains("outgoing");

    const resultButton = document.createElement("button");
    resultButton.type = "button";
    resultButton.className = "chat-list-item-btn message-search-result";
    resultButton.dataset.resultIndex = String(idx);

    const avatar = document.createElement("img");
    avatar.src = isMine ? currentUserAvatarUrl : chatAvatarSrc;
    avatar.alt = isMine ? currentUserDisplayName : chatTitleText;
    resultButton.appendChild(avatar);

    const info = document.createElement("div");
    info.className = "chat-info";

    const nameEl = document.createElement("div");
    nameEl.className = "chat-name";
    nameEl.textContent = isMine ? currentUserDisplayName : chatTitleText;

    const details = document.createElement("div");
    details.className = "message-search-result-details";

    const labelEl = document.createElement("span");
    labelEl.className = "message-search-result-label";
    labelEl.textContent = isMine ? "Вы" : "Собеседник";

    const snippetEl = document.createElement("span");
    snippetEl.className = "last-message message-search-result-snippet";
    snippetEl.textContent = contentEl.textContent.trim();

    details.appendChild(labelEl);
    details.appendChild(snippetEl);

    info.appendChild(nameEl);
    info.appendChild(details);
    resultButton.appendChild(info);

    const timestamp = bubble.dataset.timestamp
      ? formatTime(bubble.dataset.timestamp)
      : "";
    const timeWrapper = document.createElement("span");
    timeWrapper.className = "chat-timestamp";
    const timeEl = document.createElement("span");
    timeEl.className = "chat-list-time";
    timeEl.textContent = timestamp;
    timeWrapper.appendChild(timeEl);
    resultButton.appendChild(timeWrapper);

    resultButton.addEventListener("click", () => {
      chatSearchIndex = idx;
      applyChatSearchHighlight();
      updateChatSearchSummary();
    });

    messageSearchResultsList.appendChild(resultButton);
  });
}

function updateChatSearchResults(query) {
  if (!chatMessages) return;
  const q = (query || "").trim();

  if (!q) {
    chatSearchMatches = [];
    chatSearchIndex = 0;
    clearChatSearchHighlights();
    updateChatSearchSummary();
    setChatSearchState(CHAT_SEARCH_STATES.IDLE);
    toggleMessageSearchResultsPanel(false);
    renderMessageSearchResults();
    return;
  }

  const lower = q.toLowerCase();
  const contents = chatMessages.querySelectorAll(".message .message-content");
  chatSearchMatches = [];

  contents.forEach((el) => {
    const text = (el.textContent || "").toLowerCase();
    if (text.includes(lower)) {
      chatSearchMatches.push(el);
    }
  });

  toggleMessageSearchResultsPanel(true);
  renderMessageSearchResults();

  if (!chatSearchMatches.length) {
    clearChatSearchHighlights();
    updateChatSearchSummary();
    if (chatSearchClearBtn) chatSearchClearBtn.classList.remove("hidden");
    setChatSearchState(CHAT_SEARCH_STATES.EMPTY);
    return;
  }

  chatSearchIndex = 0;
  applyChatSearchHighlight();

  updateChatSearchSummary();
  if (chatSearchClearBtn) chatSearchClearBtn.classList.remove("hidden");
  setChatSearchState(CHAT_SEARCH_STATES.RESULTS);
}

function moveChatSearchNext() {
  if (!chatSearchMatches.length) return;
  chatSearchIndex = (chatSearchIndex + 1) % chatSearchMatches.length;
  applyChatSearchHighlight();
  updateChatSearchSummary();
}

function moveChatSearchPrev() {
  if (!chatSearchMatches.length) return;
  chatSearchIndex =
    (chatSearchIndex - 1 + chatSearchMatches.length) % chatSearchMatches.length;
  applyChatSearchHighlight();
  updateChatSearchSummary();
}

function openChatSearch() {
  if (!chatSearchWrapper) return;
  chatSearchWrapper.classList.remove("hidden");
  if (chatSearchBtn) {
    const img = chatSearchBtn.querySelector("img");
    if (img) img.src = "/images/search-01.svg";
  }
  if (chatSearchInput) {
    chatSearchInput.focus();
    if (chatSearchClearBtn) chatSearchClearBtn.classList.remove("hidden");
    updateChatSearchResults(chatSearchInput.value || "");
  }
}

function closeChatSearch() {
  if (!chatSearchWrapper) return;
  chatSearchWrapper.classList.add("hidden");
  if (chatSearchInput) chatSearchInput.value = "";
  if (chatSearchCount) chatSearchCount.textContent = "";
  setChatSearchState(CHAT_SEARCH_STATES.IDLE);
  if (chatSearchClearBtn) chatSearchClearBtn.classList.add("hidden");
  chatSearchMatches = [];
  chatSearchIndex = 0;
  clearChatSearchHighlights();
  toggleMessageSearchResultsPanel(false);
  renderMessageSearchResults();

  // возвращаем иконку в хедере на обычную
  if (chatSearchBtn) {
    const img = chatSearchBtn.querySelector("img");
    if (img) img.src = "/images/лупа.svg";
  }
}

function sendTypingEvent() {
  // ... (без изменений) ...
  if (ws && activeChatId && !isCurrentlyTyping) {
    ws.send(JSON.stringify({ type: "typing", chat_id: activeChatId }));
    isCurrentlyTyping = true;
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => {
    if (ws && activeChatId) {
      ws.send(
        JSON.stringify({ type: "stopped_typing", chat_id: activeChatId })
      );
      isCurrentlyTyping = false;
    }
  }, 2000);
}

// ===================================
// === НОВАЯ ФУНКЦИЯ: Обновление статуса ===
// ===================================
function updateUserStatus(userEmail, isOnline, lastSeen) {
  // 1. Обновляем список чатов
  // Находим кнопку чата по email'у собеседника
  const btn = document.querySelector(
    `.chat-list-item-btn[data-interlocutor-email="${userEmail}"]`
  );
  if (btn) {
    let dot = btn.querySelector(".online-status-dot");
    const avatar = btn.querySelector("img"); // Найти аватар

    if (isOnline) {
      if (!dot && avatar) {
        // Создаем, только если нет
        dot = document.createElement("div");
        dot.className = "online-status-dot";
        // Вставляем ПОСЛЕ аватара, как в HTML
        avatar.insertAdjacentElement("afterend", dot);
      }
    } else {
      if (dot) {
        // Удаляем, если есть
        dot.remove();
      }
    }
    // Обновляем data-атрибуты, чтобы loadChat их использовал
    btn.dataset.isOnline = isOnline ? "true" : "false";
    btn.dataset.lastSeen = lastSeen || "";
  }

  // 2. Обновляем хедер, ЕСЛИ ЭТОТ ЧАТ АКТИВЕН
  if (activeChatId && btn && btn.dataset.chatId === activeChatId) {
    // Не обновляем, если он "Печатает..."
    if (!currentChatStatus.classList.contains("typing-status")) {
      const statusText = formatLastSeen(lastSeen, isOnline);
      currentChatStatus.textContent = statusText;
      currentChatStatus.dataset.originalText = statusText; // Сохраняем для 'typing'
    } else {
      // Если он печатал, но ушел в оффлайн, надо убрать "Печатает..."
      if (!isOnline) {
        const statusText = formatLastSeen(lastSeen, false);
        currentChatStatus.textContent = statusText;
        currentChatStatus.dataset.originalText = statusText;
        currentChatStatus.classList.remove("typing-status");
      }
      // Если он печатает и пришел "online", ничего не делаем, "Печатает" важнее
    }
  }
}

// ===========================
// === Рендер сообщений (ОБНОВЛЕН) ===
// ===========================

// === Добавлен параметр doScroll ===
function renderMessage(msg, doScroll = true) {
  // ... (без изменений) ...
  if (!msg || !msg._id || renderedMessageIds.has(msg._id)) return;
  renderedMessageIds.add(msg._id);
  const isMine =
    msg.sender_email === currentUserEmail || msg.sender_id === currentUserEmail;
  
  // Проверяем, является ли это групповым чатом
  const isGroupChat = window.currentChatIsGroup || false;
  const senderId = msg.sender_id || msg.sender_email;
  
  // Проверяем предыдущее сообщение для группировки
  let showAvatar = false;
  let showSenderName = false;
  if (isGroupChat && !isMine) {
    const previousMessageRow = chatMessages.querySelector(".message-row:last-child");
    if (!previousMessageRow) {
      // Первое сообщение - показываем аватар и имя
      showAvatar = true;
      showSenderName = true;
    } else {
      const previousBubble = previousMessageRow.querySelector(".message");
      const previousSenderId = previousBubble ? previousBubble.dataset.senderId : null;
      if (previousSenderId !== senderId) {
        // Разные отправители - показываем аватар и имя
        showAvatar = true;
        showSenderName = true;
      }
      // Если тот же отправитель - не показываем аватар и имя
    }
  }
  
  const row = document.createElement("div");
  row.classList.add("message-row", isMine ? "outgoing" : "incoming");
  if (isGroupChat && !isMine && !showAvatar) {
    row.classList.add("grouped-message");
  }
  
  const bubble = document.createElement("div");
  bubble.classList.add("message", isMine ? "outgoing" : "incoming");
  bubble.dataset.messageId = msg._id;
  bubble.dataset.senderId = senderId;
  if (msg.timestamp) {
    bubble.dataset.timestamp = msg.timestamp;
  }
  
  // Добавляем аватар и имя отправителя для групповых чатов
  if (isGroupChat && !isMine && showAvatar) {
    const senderInfo = document.createElement("div");
    senderInfo.classList.add("message-sender-info");
    
    // Получаем информацию об отправителе из данных сообщения
    const senderName = msg.sender_name || senderId;
    const senderAvatar = msg.sender_avatar || "/images/юзер.svg";
    
    const avatarImg = document.createElement("img");
    avatarImg.src = senderAvatar;
    avatarImg.alt = senderName;
    avatarImg.classList.add("message-sender-avatar");
    
    const nameSpan = document.createElement("span");
    nameSpan.classList.add("message-sender-name");
    nameSpan.textContent = senderName;
    
    senderInfo.appendChild(avatarImg);
    senderInfo.appendChild(nameSpan);
    row.appendChild(senderInfo);
  }

  // Цитируемый блок, если есть ответ
  if (msg.reply_to && (msg.reply_to.content || msg.reply_to.filename)) {
    const replyBox = document.createElement("div");
    replyBox.style.borderLeft = "3px solid var(--color-primary)";
    replyBox.style.paddingLeft = "8px";
    replyBox.style.marginBottom = "6px";
    replyBox.style.fontSize = "14px";
    replyBox.style.color = "var(--color-text-inactive)";
    const author = document.createElement("div");
    author.style.color = "var(--color-primary)";
    author.style.fontWeight = "600";
    author.textContent =
      msg.reply_to.sender_id === currentUserEmail
        ? "Вы"
        : msg.reply_to.sender_id || "Собеседник";
    const snippet = document.createElement("div");
    snippet.textContent = msg.reply_to.content || msg.reply_to.filename || "";
    replyBox.appendChild(author);
    replyBox.appendChild(snippet);
    bubble.appendChild(replyBox);
  }

  // Контент сообщения
  if (msg.type === "audio" && msg.file_url) {
    // Полноценный UI для голосовых сообщений
    const audioBar = document.createElement("div");
    audioBar.classList.add("audio-bar");
    audioBar.dataset.audioUrl = msg.file_url;
    audioBar.dataset.messageId = msg._id;
    
    // Кнопка play/pause
    const playButton = document.createElement("button");
    playButton.classList.add("audio-play-button");
    playButton.type = "button";
    playButton.setAttribute("aria-label", "Воспроизвести голосовое сообщение");
    
    const playIcon = document.createElement("img");
    playIcon.src = "/images/voice-play.svg";
    playIcon.alt = "Play";
    playIcon.classList.add("audio-play-icon");
    playButton.appendChild(playIcon);
    
    const pauseIcon = document.createElement("img");
    pauseIcon.src = "/images/voice-pause.svg";
    pauseIcon.alt = "Pause";
    pauseIcon.classList.add("audio-pause-icon");
    pauseIcon.style.display = "none";
    playButton.appendChild(pauseIcon);
    
    // Контейнер для waveform и времени
    const waveformContainer = document.createElement("div");
    waveformContainer.classList.add("audio-waveform-container");
    
    // Waveform визуализация
    const waveform = document.createElement("div");
    waveform.classList.add("audio-waveform");
    
    // Генерируем бары согласно дизайну Figma (высоты: 5, 8, 10, 12, 14, 16, 18, 22, 26px)
    const barHeights = [5, 8, 10, 12, 14, 16, 18, 22, 26];
    const barCount = 60;
    for (let i = 0; i < barCount; i++) {
      const bar = document.createElement("div");
      bar.classList.add("audio-wave-bar");
      // Выбираем случайную высоту из доступных в дизайне
      const height = barHeights[Math.floor(Math.random() * barHeights.length)];
      bar.style.height = `${height}px`;
      waveform.appendChild(bar);
    }
    
    // Контейнер для времени (одно время - либо длительность, либо текущее)
    const timeContainer = document.createElement("div");
    timeContainer.classList.add("audio-time-container");
    
    // Одно время - показываем длительность по умолчанию, переключается на текущее при воспроизведении
    const duration = msg.duration || msg.audio_duration || 0;
    const timeDisplay = document.createElement("div");
    timeDisplay.classList.add("audio-time-display");
    timeDisplay.textContent = formatAudioDuration(duration);
    
    timeContainer.appendChild(timeDisplay);
    
    // Waveform сверху, время снизу (вертикальное расположение)
    waveformContainer.appendChild(waveform);
    waveformContainer.appendChild(timeContainer);
    
    // Полоса прогресса
    const progressBar = document.createElement("div");
    progressBar.classList.add("audio-progress-bar");
    
    // Белый бар внизу с галочками и временем отправки
    const metaBar = document.createElement("div");
    metaBar.classList.add("audio-meta-bar");
    
    const sentTime = document.createElement("span");
    sentTime.classList.add("audio-sent-time");
    sentTime.textContent = formatTime(msg.timestamp);
    metaBar.appendChild(sentTime);
    
    // Галочки для исходящих сообщений
    if (isMine) {
      const ticks = document.createElement("span");
      ticks.classList.add("audio-ticks");
      const hasBeenRead = (msg.read_by || []).some(
        (email) => email !== currentUserEmail
      );
      if (hasBeenRead) {
        ticks.innerHTML = `<img src="/images/read.svg" alt="Прочитано">`;
        ticks.classList.add("read");
      } else {
        ticks.innerHTML = `<img src="/images/no_read.svg" alt="Отправлено">`;
        ticks.classList.add("sent");
      }
      metaBar.appendChild(ticks);
    }
    
    audioBar.appendChild(playButton);
    audioBar.appendChild(waveformContainer);
    audioBar.appendChild(progressBar);
    audioBar.appendChild(metaBar);
    
    // Обработчик клика для play/pause
    let audioElement = null;
    let isPlaying = false;
    
    // Функция для переключения play/pause
    const togglePlayPause = () => {
      if (!audioElement) {
        audioElement = new Audio(msg.file_url);
        audioElement.preload = "auto";
        
        // Обновление времени воспроизведения
        audioElement.addEventListener("timeupdate", () => {
          if (audioElement) {
            const current = audioElement.currentTime;
            const total = audioElement.duration || duration;
            const progress = total > 0 ? (current / total) * 100 : 0;
            progressBar.style.width = `${progress}%`;
            // Показываем текущее время вместо длительности при воспроизведении
            timeDisplay.textContent = formatAudioDuration(current);
            
            // Выделяем бары синим по прогрессу (без анимации волн)
            if (isPlaying) {
              const bars = waveform.querySelectorAll(".audio-wave-bar");
              const totalBars = bars.length;
              bars.forEach((bar, index) => {
                // Определяем, должен ли этот бар быть синим на основе прогресса
                const barProgress = (index / totalBars) * 100;
                if (barProgress <= progress) {
                  bar.classList.add("played");
                } else {
                  bar.classList.remove("played");
                }
              });
            }
          }
        });
        
        // Когда аудио закончилось
        audioElement.addEventListener("ended", () => {
          isPlaying = false;
          audioBar.classList.remove("playing");
          playIcon.style.display = "block";
          pauseIcon.style.display = "none";
          progressBar.style.width = "0%";
          // Возвращаем отображение длительности
          const total = audioElement.duration || duration;
          timeDisplay.textContent = formatAudioDuration(total);
          
          // Сброс выделения баров
          const bars = waveform.querySelectorAll(".audio-wave-bar");
          bars.forEach((bar) => {
            bar.classList.remove("played");
          });
          
          // Очищаем текущее воспроизведение
          if (currentPlayingAudio.element === audioElement) {
            const msgId = currentPlayingAudio.messageId;
            const fileUrl = currentPlayingAudio.fileUrl;
            currentPlayingAudio.element = null;
            currentPlayingAudio.audioBar = null;
            currentPlayingAudio.messageId = null;
            currentPlayingAudio.fileUrl = null;
            currentPlayingAudio.duration = 0;
            // Синхронизируем состояние в другом месте
            syncAudioState(msgId, fileUrl, false);
          }
          
          // Автоматически запускаем следующее аудио снизу
          const allMessages = Array.from(chatMessages.querySelectorAll(".message-row"));
          const currentMessageRow = bubble.closest(".message-row");
          const currentIndex = allMessages.indexOf(currentMessageRow);
          
          if (currentIndex !== -1 && currentIndex < allMessages.length - 1) {
            // Ищем следующее аудио сообщение
            for (let i = currentIndex + 1; i < allMessages.length; i++) {
              const nextRow = allMessages[i];
              const nextAudioBar = nextRow.querySelector(".audio-bar");
              if (nextAudioBar) {
                const nextPlayButton = nextAudioBar.querySelector(".audio-play-button");
                if (nextPlayButton) {
                  // Небольшая задержка перед запуском следующего
                  setTimeout(() => {
                    nextPlayButton.click();
                  }, 300);
                  break;
                }
              }
            }
          }
        });
        
        // Когда загружена длительность
        audioElement.addEventListener("loadedmetadata", () => {
          if (audioElement.duration && !isPlaying) {
            timeDisplay.textContent = formatAudioDuration(audioElement.duration);
          }
        });
      }
      
      if (isPlaying) {
        // Пауза
        audioElement.pause();
        isPlaying = false;
        audioBar.classList.remove("playing");
        playIcon.style.display = "block";
        pauseIcon.style.display = "none";
        // При паузе показываем длительность
        const total = audioElement.duration || duration;
        timeDisplay.textContent = formatAudioDuration(total);
        // Бары остаются выделенными на текущем прогрессе
        
        // Очищаем текущее воспроизведение
        if (currentPlayingAudio.element === audioElement) {
          const msgId = currentPlayingAudio.messageId;
          const fileUrl = currentPlayingAudio.fileUrl;
          currentPlayingAudio.element = null;
          currentPlayingAudio.audioBar = null;
          currentPlayingAudio.messageId = null;
          currentPlayingAudio.fileUrl = null;
          currentPlayingAudio.duration = 0;
          // Синхронизируем состояние в другом месте
          syncAudioState(msgId, fileUrl, false);
        }
      } else {
        // Останавливаем предыдущее аудио
        stopCurrentAudio(audioElement);
        
        // Воспроизведение
        audioElement.play().catch((err) => {
          console.error("Ошибка воспроизведения аудио:", err);
        });
        isPlaying = true;
        audioBar.classList.add("playing");
        playIcon.style.display = "none";
        pauseIcon.style.display = "block";
        
        // Сохраняем текущее воспроизведение
        currentPlayingAudio.element = audioElement;
        currentPlayingAudio.audioBar = audioBar;
        currentPlayingAudio.messageId = msg._id;
        currentPlayingAudio.fileUrl = msg.file_url || null;
        currentPlayingAudio.duration = duration;
        // Синхронизируем состояние в профиле
        syncAudioState(msg._id, msg.file_url, true);
      }
    };
    
    // Обработчик клика на кнопку play/pause
    playButton.addEventListener("click", (e) => {
      e.stopPropagation();
      togglePlayPause();
    });
    
    // Обработчик клика на waveform для перемотки на определенную секунду
    waveform.addEventListener("click", (e) => {
      e.stopPropagation();
      
      // Если аудио еще не загружено, сначала загружаем его
      if (!audioElement) {
        togglePlayPause();
        return;
      }
      
      // Получаем позицию клика относительно waveform
      const rect = waveform.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const waveformWidth = rect.width;
      
      // Вычисляем процент клика от общей ширины
      const clickPercent = Math.max(0, Math.min(1, clickX / waveformWidth));
      
      // Получаем длительность аудио
      const audioDuration = audioElement.duration || duration;
      
      if (audioDuration > 0) {
        // Вычисляем время, на которое нужно перемотать
        const targetTime = clickPercent * audioDuration;
        
        // Устанавливаем время воспроизведения
        audioElement.currentTime = targetTime;
        
        // Обновляем прогресс и время сразу
        const progress = clickPercent * 100;
        progressBar.style.width = `${progress}%`;
        timeDisplay.textContent = formatAudioDuration(targetTime);
        
        // Обновляем выделение баров
        const bars = waveform.querySelectorAll(".audio-wave-bar");
        const totalBars = bars.length;
        bars.forEach((bar, index) => {
          const barProgress = (index / totalBars) * 100;
          if (barProgress <= progress) {
            bar.classList.add("played");
          } else {
            bar.classList.remove("played");
          }
        });
        
        // Если аудио было на паузе, запускаем его
        if (!isPlaying && audioElement.paused) {
          audioElement.play().catch((err) => {
            console.error("Ошибка воспроизведения аудио:", err);
          });
          isPlaying = true;
          audioBar.classList.add("playing");
          playIcon.style.display = "none";
          pauseIcon.style.display = "block";
          
          // Сохраняем текущее воспроизведение
          currentPlayingAudio.element = audioElement;
          currentPlayingAudio.audioBar = audioBar;
          currentPlayingAudio.messageId = msg._id;
          currentPlayingAudio.fileUrl = msg.file_url || null;
          // Синхронизируем состояние в профиле
          syncAudioState(msg._id, msg.file_url, true);
        }
      }
    });
    
    bubble.appendChild(audioBar);
    bubble.classList.add("has-audio");
  } else if (msg.type === "image" && msg.file_url) {
    // Отображение изображения
    const imageContainer = document.createElement("div");
    imageContainer.classList.add("message-image-container");
    const img = document.createElement("img");
    img.src = msg.file_url;
    img.classList.add("message-image");
    img.alt = msg.filename || "Изображение";
    img.style.maxWidth = "100%";
    img.style.height = "auto";
    img.style.borderRadius = "10px";
    img.style.cursor = "pointer";

    // Открытие изображения в полном размере при клике
    img.addEventListener("click", () => {
      const modal = document.createElement("div");
      modal.style.position = "fixed";
      modal.style.top = "0";
      modal.style.left = "0";
      modal.style.width = "100%";
      modal.style.height = "100%";
      modal.style.backgroundColor = "rgba(0, 0, 0, 0.9)";
      modal.style.display = "flex";
      modal.style.justifyContent = "center";
      modal.style.alignItems = "center";
      modal.style.zIndex = "10000";
      modal.style.cursor = "pointer";

      const fullImg = document.createElement("img");
      fullImg.src = msg.file_url;
      fullImg.style.maxWidth = "90%";
      fullImg.style.maxHeight = "90%";
      fullImg.style.objectFit = "contain";

      modal.appendChild(fullImg);
      document.body.appendChild(modal);

      modal.addEventListener("click", () => {
        document.body.removeChild(modal);
      });
    });

    imageContainer.appendChild(img);

    // Добавляем текст, если он есть
    if (msg.content && msg.content.trim()) {
      const textContent = document.createElement("div");
      textContent.classList.add("message-content");
      textContent.textContent = msg.content;
      textContent.style.marginTop = "8px";
      imageContainer.appendChild(textContent);
    }

    bubble.appendChild(imageContainer);
    bubble.classList.add("has-link");
  } else if (msg.type === "video" && msg.file_url) {
    // Отображение видео
    const videoContainer = document.createElement("div");
    videoContainer.classList.add("message-video-container");
    const video = document.createElement("video");
    video.src = msg.file_url;
    video.controls = true;
    video.classList.add("message-video");
    video.style.maxWidth = "100%";
    video.style.height = "auto";
    video.style.borderRadius = "10px";
    video.style.display = "block";

    videoContainer.appendChild(video);

    // Добавляем текст, если он есть
    if (msg.content && msg.content.trim()) {
      const textContent = document.createElement("div");
      textContent.classList.add("message-content");
      textContent.textContent = msg.content;
      textContent.style.marginTop = "8px";
      videoContainer.appendChild(textContent);
    }

    bubble.appendChild(videoContainer);
    bubble.classList.add("has-link");
  } else if (msg.type === "file" && msg.file_url) {
    // Отображение файла
    const fileContainer = document.createElement("div");
    fileContainer.classList.add("message-file-container");
    fileContainer.style.display = "flex";
    fileContainer.style.alignItems = "center";
    fileContainer.style.gap = "12px";
    fileContainer.style.padding = "8px";
    fileContainer.style.backgroundColor = "var(--color-background-2)";
    fileContainer.style.borderRadius = "8px";
    fileContainer.style.cursor = "pointer";

    // Иконка файла
    const fileIcon = document.createElement("div");
    fileIcon.style.width = "40px";
    fileIcon.style.height = "40px";
    fileIcon.style.display = "flex";
    fileIcon.style.alignItems = "center";
    fileIcon.style.justifyContent = "center";
    fileIcon.style.backgroundColor = "var(--color-primary)";
    fileIcon.style.borderRadius = "8px";
    fileIcon.innerHTML = "📎";
    fileIcon.style.fontSize = "20px";

    // Информация о файле
    const fileInfo = document.createElement("div");
    fileInfo.style.flex = "1";
    fileInfo.style.minWidth = "0";

    const fileName = document.createElement("div");
    fileName.style.fontWeight = "600";
    fileName.style.fontSize = "14px";
    fileName.style.color = "var(--color-text-dark)";
    fileName.style.whiteSpace = "nowrap";
    fileName.style.overflow = "hidden";
    fileName.style.textOverflow = "ellipsis";
    fileName.textContent = msg.filename || "Файл";
    fileName.dataset.filename = msg.filename || "Файл"; // Сохраняем для ответов

    const fileLink = document.createElement("a");
    fileLink.href = msg.file_url;
    fileLink.download = msg.filename || "file";
    fileLink.style.textDecoration = "none";
    fileLink.style.color = "var(--color-primary)";
    fileLink.style.fontSize = "12px";
    fileLink.textContent = "Скачать";

    fileInfo.appendChild(fileName);
    fileInfo.appendChild(fileLink);

    fileContainer.appendChild(fileIcon);
    fileContainer.appendChild(fileInfo);

    // Клик по контейнеру файла для скачивания
    fileContainer.addEventListener("click", () => {
      window.open(msg.file_url, "_blank");
    });

    bubble.appendChild(fileContainer);

    // Добавляем текст, если он есть
    if (msg.content && msg.content.trim()) {
      const textContent = document.createElement("div");
      textContent.classList.add("message-content");
      textContent.textContent = msg.content;
      textContent.style.marginTop = "8px";
      bubble.appendChild(textContent);
    }
  } else {
    // Обычное текстовое сообщение или ответ бота с кодом
    const rawText = msg.content || "";

    const isFromBot =
      (msg.sender_id && msg.sender_id.startsWith("bot_")) ||
      (msg.sender_email && msg.sender_email.startsWith("bot_"));
    const hasCodeFence = rawText.includes("```");

    if (isFromBot && hasCodeFence) {
      // Специальный рендер кода от бота
      const segments = rawText.split("```");
      const beforeText = (segments[0] || "").trim();
      const codeBlockRaw = segments[1] || "";
      let codeText = codeBlockRaw;
      const firstNewline = codeBlockRaw.indexOf("\n");
      if (firstNewline !== -1) {
        // Отбрасываем возможное указание языка
        codeText = codeBlockRaw.slice(firstNewline + 1);
      }
      codeText = codeText.replace(/```+$/g, "").trim();

      if (beforeText) {
        const beforeDiv = document.createElement("div");
        beforeDiv.classList.add("message-content");
        beforeDiv.textContent = beforeText;
        bubble.appendChild(beforeDiv);
      }

      const codeWrapper = document.createElement("div");
      codeWrapper.classList.add("message-code-block");

      const codeHeader = document.createElement("div");
      codeHeader.classList.add("message-code-header");
      const codeLabel = document.createElement("span");
      codeLabel.textContent = "Код";
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.classList.add("message-code-copy-btn");
      copyBtn.textContent = "Копировать";

      codeHeader.appendChild(codeLabel);
      codeHeader.appendChild(copyBtn);

      const pre = document.createElement("pre");
      pre.classList.add("message-code-pre");
      const codeEl = document.createElement("code");
      codeEl.textContent = codeText;
      pre.appendChild(codeEl);

      codeWrapper.appendChild(codeHeader);
      codeWrapper.appendChild(pre);
      bubble.appendChild(codeWrapper);

      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(codeText);
          copyBtn.textContent = "Скопировано";
          setTimeout(() => {
            copyBtn.textContent = "Копировать";
          }, 1500);
        } catch (e) {
          console.error("Не удалось скопировать код:", e);
        }
      });
    } else {
      // Обычный текст с обработкой ссылок/превью
      const content = document.createElement("div");
      content.classList.add("message-content");
      
      const text = rawText;
      // Проверяем, есть ли ссылки в тексте
      const urlPattern = /(https?:\/\/[^\s<>"{}|\\^`\[\]]+)/gi;
      const urlTestPattern = /^https?:\/\//i;
      
      if (urlPattern.test(text)) {
        // Разбиваем текст на части и обрабатываем ссылки
        const parts = text.split(urlPattern);
        parts.forEach(part => {
          if (part && urlTestPattern.test(part)) {
            // Это ссылка - создаем обертку с белым фоном
            const linkWrapper = document.createElement("div");
            linkWrapper.classList.add("message-link-wrapper");
            
            // Создаем элемент ссылки с превью
            const linkContainer = document.createElement("div");
            linkContainer.classList.add("message-link-container");
            
            // Превью изображения
            const linkPreview = document.createElement("div");
            linkPreview.classList.add("message-link-preview");
            const previewImg = document.createElement("img");
            previewImg.alt = "";
            
            // Используем сохраненное превью из сообщения (если есть)
            if (msg.link_preview) {
              previewImg.src = msg.link_preview;
              previewImg.style.display = "block";
            } else {
              // Fallback: пытаемся получить превью через API
              previewImg.style.display = "none";
              fetch(`https://api.microlink.io/data?url=${encodeURIComponent(part)}`)
                .then(response => response.json())
                .then(data => {
                  if (data.data && data.data.image && data.data.image.url) {
                    previewImg.src = data.data.image.url;
                    previewImg.style.display = "block";
                  } else {
                    previewImg.src = `https://api.microlink.io/image?url=${encodeURIComponent(part)}`;
                    previewImg.style.display = "block";
                  }
                })
                .catch(() => {
                  previewImg.src = `https://api.microlink.io/image?url=${encodeURIComponent(part)}`;
                  previewImg.style.display = "block";
                });
            }
            
            previewImg.onerror = function() {
              // Если не удалось загрузить превью, скрываем изображение
              this.style.display = "none";
            };
            linkPreview.appendChild(previewImg);
            linkContainer.appendChild(linkPreview);
            
            // Информация о ссылке
            const linkInfo = document.createElement("div");
            linkInfo.classList.add("message-link-info");
            
            // Заголовок (домен)
            try {
              const urlObj = new URL(part);
              const domain = urlObj.hostname.replace('www.', '');
              const linkTitle = document.createElement("div");
              linkTitle.classList.add("message-link-title");
              linkTitle.textContent = domain;
              linkInfo.appendChild(linkTitle);
            } catch {}
            
            // URL
            const linkUrl = document.createElement("a");
            linkUrl.href = part;
            linkUrl.target = "_blank";
            linkUrl.rel = "noopener noreferrer";
            linkUrl.classList.add("message-link-url");
            linkUrl.textContent = part;
            linkInfo.appendChild(linkUrl);
            
            linkContainer.appendChild(linkInfo);
            
            // Кликабельность всей карточки ссылки
            linkContainer.style.cursor = "pointer";
            linkContainer.addEventListener("click", () => {
              window.open(part, "_blank");
            });
            
            linkWrapper.appendChild(linkContainer);
            content.appendChild(linkWrapper);
            // Добавляем класс к сообщению, чтобы скруглить нижние углы
            bubble.classList.add("has-link");
          } else if (part && part.trim()) {
            // Обычный текст
            const textNode = document.createTextNode(part);
            content.appendChild(textNode);
          }
        });
      } else {
        // Нет ссылок - просто текст
        content.textContent = text;
      }
      
      bubble.appendChild(content);
    }
  }
  
  // Мета-данные (время и галочки) - не добавляем для аудио, так как они уже в белом баре
  if (msg.type !== "audio") {
    const meta = document.createElement("div");
    meta.classList.add("message-meta");
    const time = document.createElement("span");
    time.classList.add("message-timestamp");
    time.textContent = formatTime(msg.timestamp);
    meta.appendChild(time);
    if (msg.edited_at) {
      const edited = document.createElement("span");
      edited.style.fontSize = "11px";
      edited.style.color = "var(--color-text-inactive)";
      edited.textContent = "изменено";
      meta.appendChild(edited);
    }
    if (isMine) {
      const ticks = document.createElement("span");
      ticks.classList.add("message-ticks");
      const hasBeenRead = (msg.read_by || []).some(
        (email) => email !== currentUserEmail
      );
      if (hasBeenRead) {
        ticks.innerHTML = `<img src="/images/read.svg" alt="Прочитано">`;
        ticks.classList.add("read");
      } else {
        ticks.innerHTML = `<img src="/images/no_read.svg" alt="Отправлено">`;
        ticks.classList.add("sent");
      }
      meta.appendChild(ticks);
    }
    bubble.appendChild(meta);
  }
  row.appendChild(bubble);
  chatMessages.appendChild(row);

  // === Прокрутка вызывается только если doScroll = true ===
  if (doScroll) {
    scrollToBottom();
  }
}

// === НОВАЯ ФУНКЦИЯ: Показать/скрыть typing индикатор в чате ===
let botTypingIndicatorId = null;

function showBotTypingIndicator(chatId, botEmail) {
  // Убираем предыдущий индикатор, если есть
  hideBotTypingIndicator();
  
  // Проверяем, что это активный чат
  if (chatId !== activeChatId) return;
  
  // Проверяем, что это не наш email
  if (botEmail === currentUserEmail) return;
  
  // Создаем элемент typing индикатора
  const row = document.createElement("div");
  row.classList.add("message-row", "incoming");
  row.id = "bot-typing-indicator";
  
  const bubble = document.createElement("div");
  bubble.classList.add("message", "incoming", "typing-indicator");
  
  const content = document.createElement("div");
  content.classList.add("message-content", "typing-dots");
  content.innerHTML = '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';
  
  bubble.appendChild(content);
  row.appendChild(bubble);
  chatMessages.appendChild(row);
  
  botTypingIndicatorId = chatId;
  scrollToBottom();
}

function hideBotTypingIndicator() {
  const indicator = document.getElementById("bot-typing-indicator");
  if (indicator) {
    indicator.remove();
  }
  botTypingIndicatorId = null;
}

function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function formatAudioDuration(totalSeconds) {
  // Форматирует время для аудио в формате MM:SS или HH:MM:SS для длинных записей
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const remainingM = m % 60;
  const r = s % 60;
  
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(remainingM).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

// ========================================================
// === WebSocket (ОБНОВЛЕН: исправления 1 и 2) ===
// ========================================================

function connectWebSocket(userEmail) {
  if (!userEmail) {
    console.error("Не удалось подключиться: userEmail не определен");
    return;
  }
  if (ws) ws.close();

  const url = `${WS_PROTOCOL}://${location.host}/ws/${userEmail}`;
  ws = new WebSocket(url);

  ws.onopen = () => console.log("[WS] Connected as:", userEmail);

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      if (!data) return;

      // 1. НОВОЕ СООБЩЕНИЕ
      if (
        data._id &&
        (data.type === "text" ||
          data.type === "image" ||
          data.type === "video" ||
          data.type === "file" ||
          data.type === "audio" ||
          !data.type)
      ) {
        // Определяем превью контента для списка чатов
        let previewContent = data.content || "";
        if (data.type === "image") {
          previewContent = "Фотография";
        } else if (data.type === "video") {
          previewContent = "Видео";
        } else if (data.type === "file") {
          previewContent = data.filename || "Файл";
        } else if (data.type === "audio") {
          previewContent = "Голосовое сообщение";
        }

        setTypingStatus(data.chat_id, false);
        updateChatPreview(data.chat_id, previewContent || "Новое сообщение");
        moveChatToTop(data.chat_id);
        const msgBtn = document.querySelector(
          `.chat-list-item-btn[data-chat-id="${data.chat_id}"]`
        );
        if (msgBtn)
          msgBtn.dataset.lastSenderEmail = data.sender_id || data.sender_email;
        if ((data.sender_id || data.sender_email) === currentUserEmail) {
          setChatListTicks(data.chat_id, "sent");
        } else {
          setChatListTicks(data.chat_id, "none");
        }
        if (data.chat_id === activeChatId) {
          // Убираем typing индикатор бота, если пришло сообщение от бота
          if ((data.sender_id || data.sender_email) && 
              (data.sender_id || data.sender_email).startsWith("bot_")) {
            hideBotTypingIndicator();
          }
          renderMessage(data); // Вызовет renderMessage(data, true) по умолчанию
          if (ws)
            ws.send(
              JSON.stringify({ type: "mark_as_read", chat_id: data.chat_id })
            );
          
          // Обновляем профиль в реальном времени, если он открыт
          if (profileSection && !profileSection.classList.contains("hidden")) {
            const activeTab = getActiveProfileTab();
            if (activeTab) {
              // Определяем, какую вкладку нужно обновить в зависимости от типа сообщения
              let tabToUpdate = null;
              if (data.type === "image" || data.type === "video") {
                tabToUpdate = "media";
              } else if (data.type === "file") {
                tabToUpdate = "files";
              } else if (data.type === "audio") {
                tabToUpdate = "voice";
              } else if (data.type === "text" && data.content) {
                // Проверяем наличие ссылок в тексте с помощью регулярного выражения
                const urlPattern = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/i;
                if (urlPattern.test(data.content)) {
                  tabToUpdate = "links";
                }
              }
              
              // Если текущая активная вкладка соответствует типу сообщения, обновляем её
              if (tabToUpdate && activeTab === tabToUpdate) {
                if (tabToUpdate === "voice") {
                  // Для голосовых добавляем только новое сообщение без перезагрузки
                  addVoiceToProfile(data);
                } else {
                  const userEmail = window.CURRENT_USER_EMAIL;
                  loadProfileContent(tabToUpdate, userEmail);
                }
              }
            }
          }
        }
        return;
      }

      // 2. ОБНОВЛЕНИЕ ПРЕВЬЮ ССЫЛКИ
      if (data.type === "link_preview_update") {
        if (data.chat_id === activeChatId && data.message_id && data.link_preview) {
          const messageEl = document.querySelector(
            `.message[data-message-id="${data.message_id}"]`
          );
          if (messageEl) {
            const previewImg = messageEl.querySelector(".message-link-preview img");
            if (previewImg) {
              previewImg.src = data.link_preview;
              previewImg.style.display = "block";
            }
          }
          
          // Обновляем профиль в реальном времени, если он открыт и активна вкладка ссылок
          if (profileSection && !profileSection.classList.contains("hidden")) {
            const activeTab = getActiveProfileTab();
            if (activeTab === "links") {
              const userEmail = window.CURRENT_USER_EMAIL;
              loadProfileContent("links", userEmail);
            }
          }
        }
        return;
      }

      // 3. УДАЛЕНИЕ СООБЩЕНИЯ
      if (data.type === "delete_message") {
        // ... (логика 'delete_message' без изменений) ...
        console.log("[WS] Получено delete_message:", data.message_id);
        if (data.chat_id === activeChatId) {
          const elementToRemove = document.querySelector(
            `.message[data-message-id="${data.message_id}"]`
          );
          if (elementToRemove) {
            elementToRemove.closest(".message-row").remove();
          }
        }
        return;
      }

      // 4. ЗАКРЕПЛЕНИЕ СООБЩЕНИЯ
      if (data.type === "pin_message") {
        console.log("[WS] Получено pin_message:", data);
        if (data.chat_id === activeChatId) {
          // Если сообщение откреплено, просто обновляем
          if (data.action === "unpinned") {
            updatePinnedMessage(null, null);
          } else {
            // Если закреплено, нужно получить данные сообщения
            const pinnedMsgEl = document.querySelector(`.message[data-message-id="${data.message_id}"]`);
            if (pinnedMsgEl) {
              const msgContent = pinnedMsgEl.querySelector(".message-content");
              const msgData = {
                _id: data.message_id,
                sender_id: pinnedMsgEl.closest(".outgoing") ? currentUserEmail : "other",
                content: msgContent ? msgContent.textContent : "",
                type: "text"
              };
              updatePinnedMessage(data.pinned_message_id, msgData);
            } else {
              // Если сообщение еще не загружено, загружаем чат заново
              if (activeChatId) {
                loadChat(activeChatId);
              }
            }
          }
        }
        return;
      }

      // 5. ОБНОВЛЕНИЕ СПИСКА ЧАТОВ
      if (data.type === "chat_list_update") {
        // ... (логика 'chat_list_update' без изменений) ...
        console.log("[WS] Получено chat_list_update:", data);
        const btn = document.querySelector(
          `.chat-list-item-btn[data-chat-id="${data.chat_id}"]`
        );
        if (!btn) return;
        
        // Обновляем превью только если нет черновика
        if (btn.dataset.hasDraft !== "true") {
          const lastMsg = btn.querySelector(".last-message");
          if (lastMsg) {
            lastMsg.textContent = data.last_message_content || "Нет сообщений";
            lastMsg.dataset.originalText =
              data.last_message_content || "Нет сообщений";
          }
        }
        
        const timeEl = btn.querySelector(".chat-list-time");
        if (timeEl) {
          timeEl.textContent = formatTime(data.last_message_timestamp);
        }

        // === ИСПРАВЛЕНИЕ 1 (ГАЛОЧКИ): ВОЗВРАЩАЕМ ЭТУ СТРОКУ ===
        // Это самый надежный способ, т.к. сервер присылает
        // готовый статус.
        setChatListTicks(data.chat_id, data.last_message_status || "none");
        // === КОНЕЦ ИСПРАВЛЕНИЯ 1 ===

        if (data.last_message_sender_email) {
          btn.dataset.lastSenderEmail = data.last_message_sender_email;
        }
        btn.dataset.lastTimestamp = data.last_message_timestamp;
        sortChatList();
        return;
      }

      // 6. СТАТУС ПЕЧАТИ
      if (data.type === "typing") {
        if (data.sender_email !== currentUserEmail) {
          setTypingStatus(data.chat_id, true);
          // Если это бот (email начинается с bot_), показываем typing индикатор в чате
          if (data.sender_email && data.sender_email.startsWith("bot_")) {
            showBotTypingIndicator(data.chat_id, data.sender_email);
          }
        }
        return;
      }
      if (data.type === "stopped_typing") {
        if (data.sender_email !== currentUserEmail) {
          setTypingStatus(data.chat_id, false);
          // Если это бот, убираем typing индикатор из чата
          if (data.sender_email && data.sender_email.startsWith("bot_")) {
            hideBotTypingIndicator();
          }
        }
        return;
      }

      // 5. ОБНОВЛЕНИЕ СЧЕТЧИКА
      if (data.type === "unread_count_update") {
        // ... (логика 'unread_count_update' без изменений) ...
        console.log(
          `[WS] Получено unread_count_update для ${data.chat_id}: ${data.count}`
        );

        // === ИСПРАВЛЕНИЕ 2 ("1 НЕПРОЧИТАННОЕ"): Добавлена проверка document.hasFocus() ===
        const isChatActiveAndVisible =
          data.chat_id === activeChatId &&
          !document.hidden &&
          document.hasFocus();

        if (isChatActiveAndVisible) {
          setUnreadCount(data.chat_id, 0);
        } else {
          setUnreadCount(data.chat_id, data.count);
        }
        // === КОНЕЦ ИСПРАВЛЕНИЯ 2 ===
        return;
      }

      // 6. СООБЩЕНИЯ ПРОЧИТАНЫ
      if (data.type === "messages_read") {
        // ... (логика 'messages_read' без изменений) ...
        if (
          data.chat_id === activeChatId &&
          data.reader_email !== currentUserEmail
        ) {
          console.log(`[WS] ${data.reader_email} прочитал сообщения`);
          data.message_ids.forEach((msgId) => {
            const msgEl = document.querySelector(
              `.message[data-message-id="${msgId}"]`
            );
            if (msgEl) {
              const ticksEl = msgEl.querySelector(".message-ticks");
              if (ticksEl) {
                ticksEl.innerHTML = `<img src="/images/read.svg" alt="Прочитано">`;
                ticksEl.classList.remove("sent");
                ticksEl.classList.add("read");
              }
            }
          });
        }
        const readBtn = document.querySelector(
          `.chat-list-item-btn[data-chat-id="${data.chat_id}"]`
        );
        if (readBtn) {
          if (data.reader_email !== currentUserEmail) {
            if (readBtn.dataset.lastSenderEmail === currentUserEmail) {
              setChatListTicks(data.chat_id, "read");
            }
          } else {
            setUnreadCount(data.chat_id, 0);
          }
        }
        return;
      }

      // === 7. НОВЫЙ БЛОК: ОБНОВЛЕНИЕ СТАТУСА ONLINE/OFFLINE ===
      if (data.type === "status_update") {
        console.log("[WS] Получено status_update:", data);
        // data.user_email, data.status ('online'/'offline'), data.last_seen
        updateUserStatus(
          data.user_email,
          data.status === "online",
          data.last_seen
        );
        return;
      }
      // === КОНЕЦ НОВОГО БЛОКА ===

      // === 8. НОВЫЙ БЛОК: СООБЩЕНИЕ ОТРЕДАКТИРОВАНО ===
      if (data.type === "message_edited") {
        console.log("[WS] Получено message_edited:", data);
        if (data.chat_id === activeChatId) {
          const msgEl = document.querySelector(
            `.message[data-message-id="${data._id}"]`
          );
          if (msgEl) {
            const contentEl = msgEl.querySelector(".message-content");
            if (contentEl) contentEl.textContent = data.content;
            // Добавляем/обновляем метку "изменено"
            let editedLabel = msgEl.querySelector(".message-edited");
            if (!editedLabel) {
              editedLabel = document.createElement("span");
              editedLabel.classList.add("message-edited");
              editedLabel.style.fontSize = "11px";
              editedLabel.style.color = "var(--color-text-inactive)";
              editedLabel.textContent = "изменено";
              const meta = msgEl.querySelector(".message-meta");
              if (meta) meta.appendChild(editedLabel);
            }
          }
        }
        return;
      }
      // === КОНЕЦ НОВОГО БЛОКА ===
    } catch (err) {
      console.error("[WS Error]:", err);
    }
  };

  ws.onclose = () => {
    console.warn("[WS] Disconnected. Reconnecting...");
    setTimeout(() => connectWebSocket(userEmail), 3000);
  };
}

// ========================================================
// === ВСПОМОГАТЕЛЬНО: обновление URL при открытии чата ===
// ========================================================
// === ФУНКЦИЯ: обновить URL при открытии чата (Telegram логика) ===
// В Telegram URL всегда отражает текущий открытый чат
function updateUrlForChat(chatButton) {
  if (!chatButton || !window.history || !window.location) return;

  let newUrl = "/"; // По умолчанию пустое состояние

  // Для "Избранного" всегда фиксированный URL /@favorit
  if (chatButton.dataset.isFavorite === "true") {
    newUrl = "/@favorit";
  } else {
    const interlocutorUsername = chatButton.dataset.interlocutorUsername || "";
    const interlocutorEmail = chatButton.dataset.interlocutorEmail || "";
    const isGroupChat = chatButton.dataset.isGroupChat === "true";

    // Приоритет: username > email > chat_id
    if (interlocutorUsername && !isGroupChat) {
      // Если есть username — формируем URL вида /@username
      const encoded = encodeURIComponent(interlocutorUsername);
      newUrl = `/@${encoded}`;
    } else if (interlocutorEmail && !isGroupChat) {
      // Если username нет, но есть email — используем email для URL
      const encoded = encodeURIComponent(interlocutorEmail);
      newUrl = `/${encoded}`;
    } else {
      // Для групп/ботов используем chat_id
      const chatId = chatButton.dataset.chatId || "";
      if (chatId) {
        newUrl = `/chat-${chatId}`;
      }
    }
  }

  // Обновляем URL без перезагрузки страницы (как в Telegram)
  if (window.location.pathname !== newUrl) {
    window.history.replaceState(null, "", newUrl);
    console.log("[Telegram Logic] URL обновлен на:", newUrl);
  }
}

// ========================================================
// === loadChat (ОБНОВЛЕН: исправление прокрутки) ===
// ========================================================

async function loadChat(chatId) {
  if (!chatId) return;

  // ВАЖНО: Сразу показываем окно чата и скрываем пустое состояние
  // Это гарантирует, что переписка будет видна даже если загрузка данных займет время
  if (chatWindow) {
    chatWindow.classList.remove("hidden");
    chatWindow.style.display = "";
    chatWindow.style.visibility = "visible";
    chatWindow.style.opacity = "1";
  }
  if (chatEmptyState) {
    chatEmptyState.classList.add("hidden");
    chatEmptyState.style.display = "none";
  }

  // Сохраняем черновик предыдущего чата перед переключением
  if (activeChatId && activeChatId !== chatId && messageInput) {
    const currentDraft = messageInput.value.trim();
    if (currentDraft) {
      saveDraft(activeChatId, currentDraft);
    } else {
      clearDraft(activeChatId);
    }
  }

  activeChatId = chatId;
  window.activeChatId = chatId; // Обновляем глобальную переменную
  // Запоминаем последний открытый чат в localStorage,
  // чтобы после полной перезагрузки вернуться сразу в него
  try {
    localStorage.setItem("last_active_chat_id", String(chatId));
  } catch (e) {
    console.warn("Не удалось сохранить last_active_chat_id в localStorage:", e);
  }
  renderedMessageIds.clear();
  if (chatMessages) chatMessages.innerHTML = "";

  // сбрасываем поиск по чату при переключении
  closeChatSearch();
  
  // Загружаем черновик для нового чата
  if (messageInput) {
    const draft = loadDraft(chatId);
    messageInput.value = draft;
    toggleSendButton();
  }
  
  // Обработчики профиля установлены глобально на document, дополнительная установка не требуется

  // Сброс статуса "Печатает..." при смене чата
  if (currentChatStatus && currentChatStatus.classList.contains("typing-status")) {
    currentChatStatus.textContent =
      currentChatStatus.dataset.originalText || "";
    currentChatStatus.classList.remove("typing-status");
  }
  
  // Убираем typing индикатор бота при смене чата
  hideBotTypingIndicator();

  try {
    const resp = await fetch(`${API_BASE_URL}/api/chat/${chatId}`);
    if (!resp.ok) throw new Error("Ошибка загрузки чата");

    const chatData = await resp.json();
    
    // Сохраняем информацию о групповом чате глобально
    window.currentChatIsGroup = chatData.is_group || false;
    window.currentChatParticipants = chatData.participants || [];
    window.currentChatData = chatData;

    const chatTitle =
      chatData.contact_display_name || chatData.chat_title || "Чат";
    currentChatTitle.textContent = chatTitle;
    
    // === Устанавливаем заголовок страницы: username собеседника или пусто ===
    if (chatData.interlocutor_username) {
      document.title = chatData.interlocutor_username;
    } else {
      document.title = "";
    }
    
    const avatarUrl = chatData.chat_avatar || "/images/юзер.svg";
    currentChatAvatar.src = avatarUrl;
    currentChatAvatar.onerror = function() {
      this.src = "/images/юзер.svg";
    };
    currentChatAvatar.onload = function() {
      this.style.display = "block";
    };
    
    // Отображаем закрепленное сообщение
    updatePinnedMessage(chatData.pinned_message_id, chatData.pinned_message);

    // === Устанавливаем статус в хедере (online/offline/бот/избранное) ===
    const chatButton = document.querySelector(
      `.chat-list-item-btn[data-chat-id="${chatId}"]`
    );
    let isOnline = false;
    let lastSeen = "";
    let isBot = chatData.is_bot || false;
    const isFavorite = !!chatData.is_favorite;

    if (chatButton) {
      isOnline = chatButton.dataset.isOnline === "true";
      lastSeen = chatButton.dataset.lastSeen || "";
      // Проверяем, является ли это ботом из данных чата
      if (chatData.is_bot) {
        isBot = true;
        lastSeen = "bot";
      }
    }

    // Если это бот, показываем "бот"
    if (isBot) {
      currentChatStatus.textContent = "бот";
      currentChatStatus.dataset.originalText = "бот";
    } else if (isFavorite) {
      // Для "Избранного" вообще не показываем статус (пустая строка)
      currentChatStatus.textContent = "";
      currentChatStatus.dataset.originalText = "";
    } else {
      const originalStatus = formatLastSeen(lastSeen, isOnline);
      currentChatStatus.textContent = originalStatus;
      currentChatStatus.dataset.originalText = originalStatus;
    }

    // === Передаем 'false' в renderMessage ===
    (chatData.messages || []).forEach((msg) => renderMessage(msg, false));

    setUnreadCount(chatId, 0);
    if (ws) {
      ws.send(JSON.stringify({ type: "mark_as_read", chat_id: chatId }));
    }

    // === Прокручиваем вниз ОДИН РАЗ (мгновенно) ===
    chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: "auto" });
    
    // === Если профиль открыт, обновляем его для нового чата ===
    if (profileSection && !profileSection.classList.contains("hidden")) {
      const chatButton = document.querySelector(
        `.chat-list-item-btn[data-chat-id="${chatId}"]`
      );
      if (chatButton) {
        const interlocutorEmail = chatButton.dataset.interlocutorEmail;
        if (interlocutorEmail) {
          openProfileModal(interlocutorEmail);
        }
      }
    }
    // Дополнительная прокрутка после рендера всех сообщений, чтобы гарантировать позицию внизу
    requestAnimationFrame(() => {
      if (chatMessages) {
        chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: "auto" });
      }
    });
  } catch (err) {
    console.error("Ошибка загрузки чата:", err);
    // ВАЖНО: Если чат открыт по URL, не закрываем его даже при ошибке
    if (isChatOpenedFromUrl && chatWindow) {
      chatWindow.classList.remove("hidden");
      chatWindow.style.display = "";
      chatWindow.style.visibility = "visible";
      chatWindow.style.opacity = "1";
    }
    if (isChatOpenedFromUrl && chatEmptyState) {
      chatEmptyState.classList.add("hidden");
      chatEmptyState.style.display = "none";
    }
  }
}

// Экспортируем loadChat в window для использования в других модулях
window.loadChat = loadChat;
window.renderMessage = renderMessage;

// ===========================
// === Отправка сообщений (без изменений) ===
// ===========================

messageForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!activeChatId) {
    console.warn("Не выбран активный чат, activeChatId:", activeChatId);
    return;
  }
  const text = messageInput.value.trim();
  if (!text) return;
  
  console.log("Отправка сообщения в чат:", activeChatId, "Текст:", text);
  
  // Очищаем черновик при отправке
  clearDraft(activeChatId);

  // Если редактируем сообщение
  if (editingMessageId) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/edit_message/${editingMessageId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: text }),
        }
      );
      if (!response.ok) {
        throw new Error("Ошибка редактирования сообщения");
      }
      const result = await response.json();
      // Обновляем сообщение в DOM
      const msgEl = document.querySelector(
        `.message[data-message-id="${editingMessageId}"]`
      );
      if (msgEl) {
        const contentEl = msgEl.querySelector(".message-content");
        if (contentEl) contentEl.textContent = text;
        // Добавляем метку "изменено"
        let editedLabel = msgEl.querySelector(".message-edited");
        if (!editedLabel) {
          editedLabel = document.createElement("span");
          editedLabel.classList.add("message-edited");
          editedLabel.style.fontSize = "11px";
          editedLabel.style.color = "var(--color-text-inactive)";
          editedLabel.textContent = "изменено";
          const meta = msgEl.querySelector(".message-meta");
          if (meta) meta.appendChild(editedLabel);
        }
      }
      messageInput.value = "";
      editingMessageId = null;
      hideReplyPreview();
      toggleSendButton();
      updateInputState();
    } catch (err) {
      console.error("Ошибка при редактировании:", err);
      alert("Не удалось отредактировать сообщение");
    }
    return;
  }

  // Обычная отправка сообщения
  messageInput.value = "";
  toggleSendButton();
  updateChatPreview(activeChatId, text);
  moveChatToTop(activeChatId);
  const submitBtn = document.querySelector(
    `.chat-list-item-btn[data-chat-id="${activeChatId}"]`
  );
  if (submitBtn) submitBtn.dataset.lastSenderEmail = currentUserEmail;
  setChatListTicks(activeChatId, "sent");

  const fd = new FormData();
  fd.append("message_content", text);
  if (replyingToMessage) {
    fd.append("reply_to_id", replyingToMessage._id);
  }
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/send_message/${activeChatId}`,
      {
        method: "POST",
        body: fd,
      }
    );
    if (!response.ok) {
      console.error("Ошибка отправки, ставим 'sent' по умолчанию");
      setChatListTicks(activeChatId, "sent");
      throw new Error("Ошибка отправки сообщения");
    }
    replyingToMessage = null;
    hideReplyPreview();
  } catch (err) {
    console.error("Ошибка при отправке:", err);
  }

  // Закрываем панель эмодзи при отправке
  const emojiPicker = document.getElementById("emojiPicker");
  if (emojiPicker) {
    emojiPicker.classList.add("hidden");
  }

  // Обновляем состояние кнопок
  updateInputState();
});

// -----------------------------
// === ПРЕДПРОСМОТР И ОТПРАВКА ===
// -----------------------------
// Вставьте этот блок рядом с существующими функциями (например после sendFile или вверху initAttachmentHandlers)
// (1) Обновлённая sendFile: принимает необязательный caption
async function sendFile(file, chatId, caption = "") {
  if (!chatId || !file) {
    console.error("Не указан chatId или файл");
    if (!chatId) alert("Пожалуйста, выберите чат для отправки файла");
    return;
  }
  const maxSize = 50 * 1024 * 1024; // 50 МБ
  if (file.size > maxSize) {
    alert(`Файл слишком большой. Максимальный размер: 50 МБ`);
    return;
  }

  try {
    const formData = new FormData();
    formData.append("file", file);
    if (caption && caption.trim())
      formData.append("message_content", caption.trim());
    // reply_to сохраняется из глобального replyingToMessage, если нужно
    if (replyingToMessage)
      formData.append("reply_to_id", replyingToMessage._id);

    const response = await fetch(`${API_BASE_URL}/api/send_message/${chatId}`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || "Ошибка отправки файла");
    }

    const result = await response.json();
    console.log("Файл успешно отправлен:", result);

    // Обновляем preview списка чатов
    let previewText = file.name || "Файл";
    if (file.type && file.type.startsWith("image/"))
      previewText = "Фотография";
    else if (file.type && file.type.startsWith("video/"))
      previewText = "Видео";

    updateChatPreview(chatId, previewText);
    moveChatToTop(chatId);

    const submitBtn = document.querySelector(
      `.chat-list-item-btn[data-chat-id="${chatId}"]`
    );
    if (submitBtn) submitBtn.dataset.lastSenderEmail = currentUserEmail;
    setChatListTicks(chatId, "sent");

    messageInput.value = "";
    toggleSendButton();
    updateInputState();
    attachmentMenu.classList.add("hidden");
  } catch (error) {
    console.error("Ошибка при отправке файла:", error);
    alert(`Не удалось отправить файл: ${error.message}`);
  }
}

// (2) Функция, создающая модалку предпросмотра (single/multiple)
function openFilePreviewModal(files) {
  if (!files || files.length === 0) return;

  // Создаём затемнённый фон
  const overlay = document.createElement("div");
  overlay.className = "file-preview-overlay";
  overlay.style.position = "fixed";
  overlay.style.left = 0;
  overlay.style.top = 0;
  overlay.style.width = "100%";
  overlay.style.height = "100%";
  overlay.style.background = "rgba(0,0,0,0.6)";
  overlay.style.zIndex = 11000;
  overlay.style.display = "flex";
  overlay.style.justifyContent = "center";
  overlay.style.alignItems = "center";
  overlay.style.padding = "20px";

  // Контейнер модалки
  const modal = document.createElement("div");
  modal.className = "file-preview-modal";
  modal.style.maxWidth = "920px";
  modal.style.width = "100%";
  modal.style.maxHeight = "90vh";
  modal.style.overflow = "auto";
  modal.style.background = "var(--color-surface, #fff)";
  modal.style.borderRadius = "12px";
  modal.style.padding = "16px";
  modal.style.boxShadow = "0 10px 40px rgba(0,0,0,0.4)";

  // Заголовок + кнопка закрыть
  const header = document.createElement("div");
  header.style.display = "flex";
  header.style.justifyContent = "space-between";
  header.style.alignItems = "center";
  header.style.marginBottom = "12px";
  const h = document.createElement("h3");
  h.textContent =
    files.length > 1
      ? `Отправить ${files.length} файлов`
      : "Предпросмотр файла";
  h.style.margin = 0;
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "×";
  closeBtn.style.fontSize = "22px";
  closeBtn.style.border = "none";
  closeBtn.style.background = "transparent";
  closeBtn.style.cursor = "pointer";
  header.appendChild(h);
  header.appendChild(closeBtn);
  modal.appendChild(header);

  // Список превью
  const list = document.createElement("div");
  list.style.display = "grid";
  list.style.gridTemplateColumns = "1fr";
  list.style.gap = "12px";

  const fileItems = []; // { file, captionInput }

  files.forEach((file, idx) => {
    const item = document.createElement("div");
    item.style.display = "flex";
    item.style.gap = "12px";
    item.style.alignItems = "flex-start";
    item.style.padding = "8px";
    item.style.border = "1px solid rgba(0,0,0,0.06)";
    item.style.borderRadius = "8px";

    const previewWrap = document.createElement("div");
    previewWrap.style.width = "160px";
    previewWrap.style.flex = "0 0 160px";
    previewWrap.style.maxHeight = "120px";
    previewWrap.style.display = "flex";
    previewWrap.style.alignItems = "center";
    previewWrap.style.justifyContent = "center";
    previewWrap.style.overflow = "hidden";
    previewWrap.style.borderRadius = "8px";
    previewWrap.style.background = "rgba(0,0,0,0.03)";

    // Рендер превью в зависимости от типа
    if (file.type.startsWith("image/")) {
      const img = document.createElement("img");
      img.style.maxWidth = "100%";
      img.style.maxHeight = "120px";
      img.style.objectFit = "cover";
      img.src = URL.createObjectURL(file);
      previewWrap.appendChild(img);
    } else if (file.type.startsWith("video/")) {
      const vid = document.createElement("video");
      vid.style.maxWidth = "100%";
      vid.style.maxHeight = "120px";
      vid.src = URL.createObjectURL(file);
      vid.controls = true;
      previewWrap.appendChild(vid);
    } else {
      const icon = document.createElement("div");
      icon.textContent = "📎";
      icon.style.fontSize = "36px";
      previewWrap.appendChild(icon);
    }

    const meta = document.createElement("div");
    meta.style.flex = "1";
    meta.style.display = "flex";
    meta.style.flexDirection = "column";

    const name = document.createElement("div");
    name.textContent = file.name || `Файл ${idx + 1}`;
    name.style.fontWeight = 600;
    name.style.marginBottom = "6px";
    name.style.whiteSpace = "nowrap";
    name.style.overflow = "hidden";
    name.style.textOverflow = "ellipsis";

    const captionInput = document.createElement("input");
    captionInput.type = "text";
    captionInput.placeholder = "Добавить подпись (необязательно)";
    captionInput.style.width = "100%";
    captionInput.style.padding = "8px";
    captionInput.style.border = "1px solid rgba(0,0,0,0.1)";
    captionInput.style.borderRadius = "6px";

    meta.appendChild(name);
    meta.appendChild(captionInput);

    item.appendChild(previewWrap);
    item.appendChild(meta);
    list.appendChild(item);

    fileItems.push({ file, captionInput });
  });

  modal.appendChild(list);

  // Кнопки: Отправить и Отмена
  const actions = document.createElement("div");
  actions.style.display = "flex";
  actions.style.justifyContent = "flex-end";
  actions.style.gap = "8px";
  actions.style.marginTop = "12px";

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Отмена";
  cancel.style.padding = "8px 12px";
  cancel.style.borderRadius = "8px";
  cancel.style.border = "1px solid rgba(0,0,0,0.08)";
  cancel.style.background = "transparent";
  cancel.style.cursor = "pointer";

  const sendAll = document.createElement("button");
  sendAll.type = "button";
  sendAll.textContent =
    files.length > 1 ? `Отправить все (${files.length})` : "Отправить";
  sendAll.style.padding = "8px 14px";
  sendAll.style.borderRadius = "8px";
  sendAll.style.border = "none";
  sendAll.style.background = "var(--color-primary, #2f80ed)";
  sendAll.style.color = "#fff";
  sendAll.style.cursor = "pointer";

  actions.appendChild(cancel);
  actions.appendChild(sendAll);
  modal.appendChild(actions);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  // Фокус на первом инпуте подписи
  const firstInput = fileItems[0] && fileItems[0].captionInput;
  if (firstInput) firstInput.focus();

  // Обработчики
  function closeModal() {
    // очистка blob URLs
    fileItems.forEach(({ file }) => {
      try {
        URL.revokeObjectURL(file && file.preview);
      } catch (_) {}
    });
    document.body.removeChild(overlay);
  }
  closeBtn.addEventListener("click", closeModal);
  cancel.addEventListener("click", closeModal);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });

  sendAll.addEventListener("click", async () => {
    // Деактивируем кнопку, чтобы избежать дублей
    sendAll.disabled = true;
    sendAll.textContent = "Отправка...";
    try {
      // Отправляем по очереди (чтобы не перегружать сеть)
      for (const item of fileItems) {
        const caption = item.captionInput.value || "";
        await sendFile(item.file, activeChatId, caption);
      }
    } catch (err) {
      console.error("Ошибка отправки из превью:", err);
      alert("Ошибка при отправке одного из файлов");
    } finally {
      closeModal();
    }
  });
}

// ===========================
// === Работа со списком чатов (ОБНОВЛЕНО) ===
// ===========================

if (chatListUl) {
  chatListUl.addEventListener("click", async (e) => {
    const btn = e.target.closest(".chat-list-item-btn");
    if (!btn) return;
    const chatId = btn.dataset.chatId;
    if (!chatId) return;

    // Если установлен флаг показа пустого состояния, показываем его вместо загрузки чата
    // НО: НИКОГДА не закрываем чат, если он открыт по URL
    if (shouldShowEmptyState && !isChatOpenedFromUrl && !activeChatId) {
      shouldShowEmptyState = false;
      // Убираем выделение со всех чатов
      document
        .querySelectorAll(".chat-list-item-btn")
        .forEach((b) => b.classList.remove("active"));
      // Показываем пустое состояние
      // НО: НИКОГДА не закрываем чат, если он открыт по URL
      if (!isChatOpenedFromUrl || !activeChatId) {
        chatWindow.classList.add("hidden");
        chatEmptyState.classList.remove("hidden");
        activeChatId = null;
      } else {
        console.log("[Telegram Logic] БЛОКИРОВАНО: попытка закрыть чат через shouldShowEmptyState, но чат открыт по URL");
      }
      // Устанавливаем пустой заголовок страницы для списка чатов
      document.title = "";
      // Закрываем профиль, если он открыт
      if (profileSection && !profileSection.classList.contains("hidden")) {
        closeProfileModal();
      }
      return;
    }

    // Telegram логика: сначала обновляем URL, потом открываем чат
    // URL = единственный источник правды
    setUnreadCount(chatId, 0);
    document
      .querySelectorAll(".chat-list-item-btn")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    // ВАЖНО: Сначала обновляем URL (как в Telegram)
    updateUrlForChat(btn);

    // Затем загружаем чат (loadChat покажет окно чата)
    await loadChat(chatId);
    
    // Дополнительная гарантия: показываем окно чата
    if (chatWindow) chatWindow.classList.remove("hidden");
    if (chatEmptyState) chatEmptyState.classList.add("hidden");
    
    if (window.matchMedia("(max-width:900px)").matches) {
      if (chatListAside) chatListAside.classList.add("view-hidden");
      if (chatWindow) chatWindow.classList.add("view-active");
    }
  });
}

// === ИЗМЕНЕНИЕ: Логика кнопки "Назад" для десктопа и мобильных ===
backToChatListBtn.addEventListener("click", () => {
  // Сбрасываем флаг открытия по URL при нажатии "Назад"
  // (пользователь явно хочет вернуться к списку чатов)
  const wasOpenedFromUrl = isChatOpenedFromUrl;
  isChatOpenedFromUrl = false;
  isProtectionActive = false; // Отключаем защиту
  if (protectionInterval) {
    clearInterval(protectionInterval);
    protectionInterval = null;
  }
  if (protectionObserver) {
    protectionObserver.disconnect();
    protectionObserver = null;
  }
  
  // Сначала убираем выделение с активного чата в списке
  const currentActiveBtn = document.querySelector(".chat-list-item-btn.active");
  if (currentActiveBtn) {
    currentActiveBtn.classList.remove("active");
  }

  // Закрываем поиск в чате
  closeChatSearch();

  // Очищаем поиск в списке чатов и показываем полный список
  if (searchInput) {
    searchInput.value = "";
    filterChatList("");
  }
  if (searchClearBtn) {
    searchClearBtn.classList.add("hidden");
  }
  // Скрываем результаты поиска пользователей
  if (userSearchResultsUl) {
    userSearchResultsUl.style.display = "none";
    userSearchResultsUl.innerHTML = "";
  }
  // Показываем список чатов
  if (chatListUl) {
    chatListUl.style.display = "block";
  }

  if (window.matchMedia("(max-width: 900px)").matches) {
    // --- Мобильная логика: ---
    // Показываем список чатов, скрываем окно чата
    chatListAside.classList.remove("view-hidden");
    chatWindow.classList.remove("view-active");
  } else {
    // --- Десктопная логика: ---
    // ВСЕГДА показываем пустое состояние (картинку с надписью) при нажатии "Назад"
    // Это нормальное поведение - пользователь хочет вернуться к списку чатов
    if (chatWindow) {
      chatWindow.classList.add("hidden");
      chatWindow.style.display = "";
    }
    if (chatEmptyState) {
      chatEmptyState.classList.remove("hidden");
      chatEmptyState.style.display = "";
      chatEmptyState.style.visibility = "visible";
      chatEmptyState.style.opacity = "1";
    }
    activeChatId = null;
  }
  
  // Устанавливаем пустой заголовок страницы для списка чатов
  document.title = "";
  
  // Возвращаемся на общий список чатов: /
  const basePath = "/";
  if (window.location.pathname !== basePath) {
    history.replaceState(
      null,
      "",
      `${basePath}${window.location.search}`
    );
  }
  
  // Закрываем профиль, если он открыт
  if (profileSection && !profileSection.classList.contains("hidden")) {
    closeProfileModal();
  }
});
// === КОНЕЦ ИЗМЕНЕНИЯ ===

function updateChatPreview(chatId, text) {
  // ... (без изменений) ...
  const btn = document.querySelector(
    `.chat-list-item-btn[data-chat-id="${chatId}"]`
  );
  if (!btn) return;
  
  // Не обновляем превью, если есть черновик (черновик имеет приоритет)
  if (btn.dataset.hasDraft === "true") {
    return;
  }
  const lastMsg = btn.querySelector(".last-message");
  if (lastMsg) {
    const newText = text || "Новое сообщение";
    lastMsg.textContent = newText;
    lastMsg.dataset.originalText = newText;
    lastMsg.classList.remove("typing-status");
  }
  const newTimestamp = new Date().toISOString();
  const timeEl = btn.querySelector(".chat-list-time");
  if (timeEl) {
    timeEl.textContent = formatTime(newTimestamp);
  }
  btn.dataset.lastTimestamp = newTimestamp;
}

function moveChatToTop(chatId) {
  // ... (без изменений) ...
  const btn = document.querySelector(
    `.chat-list-item-btn[data-chat-id="${chatId}"]`
  );
  if (!btn) return;
  const li = btn.closest("li");
  const firstChatItem = chatListUl.querySelector("li .chat-list-item-btn");
  if (firstChatItem) {
    chatListUl.insertBefore(li, firstChatItem.closest("li"));
  } else {
    chatListUl.prepend(li);
  }
}

// ===========================
// === Инициализация (ОБНОВЛЕНО) ===
// ===========================

messageInput.addEventListener("input", () => {
  toggleSendButton();
  updateInputState(); // Добавлен вызов updateInputState

  if (!attachmentMenu.classList.contains("hidden")) {
    attachmentMenu.classList.add("hidden");
  }
  sendTypingEvent();
  
  // Сохраняем черновик при вводе
  if (activeChatId && messageInput) {
    saveDraft(activeChatId, messageInput.value);
  }
});
toggleSendButton();

attachmentIcon.addEventListener("click", (e) => {
  e.stopPropagation();

  // Закрываем панель эмодзи если открыта
  const emojiPicker = document.getElementById("emojiPicker");
  if (emojiPicker && !emojiPicker.classList.contains("hidden")) {
    emojiPicker.classList.add("hidden");
    updateInputState();
  }

  attachmentMenu.classList.toggle("hidden");
});

// === Инициализация обработчиков для вложений (после загрузки DOM) ===
// -----------------------------
// === ПОДКЛЮЧЕНИЕ К initAttachmentHandlers ===
// -----------------------------
// Замените обработчики выбора в initAttachmentHandlers на вызов превью:
function initAttachmentHandlers() {
  const fileInput = document.getElementById("fileInput");
  const imageVideoInput = document.getElementById("imageVideoInput");
  const photoVideoBtn = document.getElementById("photoVideoBtn");
  const fileBtn = document.getElementById("fileBtn");

  if (photoVideoBtn && imageVideoInput) {
    photoVideoBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      attachmentMenu.classList.add("hidden");
      imageVideoInput.click();
    });
  }
  if (fileBtn && fileInput) {
    fileBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      attachmentMenu.classList.add("hidden");
      fileInput.click();
    });
  }

  if (imageVideoInput) {
    imageVideoInput.addEventListener("change", (e) => {
      const files = Array.from(e.target.files).filter(Boolean);
      if (files.length > 0 && activeChatId) {
        // вместо мгновенной отправки — показываем превью
        openFilePreviewModal(files);
        e.target.value = "";
      }
    });
  }

  if (fileInput) {
    fileInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file && activeChatId) {
        openFilePreviewModal([file]);
        e.target.value = "";
      }
    });
  }
}

document.addEventListener("click", (e) => {
  // ... (без изменений) ...
  if (!attachmentMenu.contains(e.target) && e.target !== attachmentIcon) {
    if (!attachmentMenu.classList.contains("hidden")) {
      attachmentMenu.classList.add("hidden");
    }
  }
});

// === ИСПРАВЛЕНИЕ 3: Более надежный фикс бага с "1 непрочитанным" ===
function markActiveChatAsRead() {
  if (activeChatId) {
    // Принудительно сбрасываем счетчик на клиенте
    setUnreadCount(activeChatId, 0);

    // И отправляем на сервер "я прочитал", на всякий случай
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "mark_as_read", chat_id: activeChatId }));
    }
  }
}

// 1. При возвращении на вкладку
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    markActiveChatAsRead();
  }
});

// 2. При фокусе окна (на случай, если вкладка была видна, но не в фокусе)
window.addEventListener("focus", () => {
  markActiveChatAsRead();
});
// === КОНЕЦ ИСПРАВЛЕНИЯ 3 ===

// ===========================
// === Запись аудио (новое) ===
// ===========================
function stopWaveDraw() {
  if (rafWave) {
    cancelAnimationFrame(rafWave);
    rafWave = null;
  }
}

let waveformAnimationId = null;

function startWaveformAnimation() {
  const voiceWaveformRecording = document.getElementById("voiceWaveformRecording");
  if (!voiceWaveformRecording) return;
  
  // Очищаем содержимое
  voiceWaveformRecording.innerHTML = '';
  
  // Создаем полоски для визуализации (белые полоски на синем фоне) - как в отправленных сообщениях
  const numBars = 40;
  for (let i = 0; i < numBars; i++) {
    const bar = document.createElement("div");
    bar.classList.add("audio-wave-bar");
    bar.style.width = "5px";
    bar.style.height = "5px";
    bar.style.background = "#FFFFFF";
    bar.style.borderRadius = "2.5px";
    bar.style.transition = "height 0.1s ease, opacity 0.1s ease";
    bar.style.opacity = "0.5";
    voiceWaveformRecording.appendChild(bar);
  }
  
  const dataArray = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
  const bars = voiceWaveformRecording.querySelectorAll(".audio-wave-bar");
  
  function animate() {
    if (!recordingStartTs) {
      if (waveformAnimationId) {
        cancelAnimationFrame(waveformAnimationId);
        waveformAnimationId = null;
      }
      return;
    }
    
    if (analyser && dataArray) {
      // Получаем данные частотного анализа
      analyser.getByteFrequencyData(dataArray);
      
      // Берем несколько частотных диапазонов для создания волны
      const step = Math.floor(dataArray.length / numBars);
      
      bars.forEach((bar, index) => {
        const dataIndex = Math.min(index * step, dataArray.length - 1);
        const value = dataArray[dataIndex] / 255; // Нормализуем 0-1
        
        // Высота полоски зависит от громкости (от 5px до 25px)
        const height = 5 + value * 20;
        bar.style.height = `${Math.max(5, Math.min(25, height))}px`;
        bar.style.opacity = "1";
      });
    } else {
      // Fallback: простая анимация
      bars.forEach((bar) => {
        const height = 5 + Math.random() * 20;
        bar.style.height = `${Math.max(5, Math.min(25, height))}px`;
        bar.style.opacity = "1";
      });
    }
    
    waveformAnimationId = requestAnimationFrame(animate);
  }
  
  animate();
}

function stopWaveformAnimation() {
  if (waveformAnimationId) {
    cancelAnimationFrame(waveformAnimationId);
    waveformAnimationId = null;
  }
  const voiceWaveformRecording = document.getElementById("voiceWaveformRecording");
  if (voiceWaveformRecording) {
    const bars = voiceWaveformRecording.querySelectorAll(".audio-wave-bar");
    bars.forEach((bar) => {
      bar.style.height = "5px";
      bar.style.opacity = "0.5";
    });
  }
}

function updateRecordingTimer() {
  const elapsed = Math.floor((Date.now() - recordingStartTs) / 1000);
  voiceTimerEl.textContent = formatDuration(elapsed);
}
async function startRecording() {
  // Проверка secure context: getUserMedia требует HTTPS или localhost
  if (
    !window.isSecureContext &&
    location.hostname !== "localhost" &&
    location.hostname !== "127.0.0.1"
  ) {
    alert(
      "Доступ к микрофону заблокирован: откройте сайт по HTTPS или через http://localhost."
    );
    return;
  }
  // Явная проверка Permissions API (если поддерживается)
  try {
    if (navigator.permissions && navigator.permissions.query) {
      const res = await navigator.permissions.query({ name: "microphone" });
      if (res.state === "denied") {
        alert(
          "Доступ к микрофону запрещён в настройках браузера. Разрешите доступ в настройках сайта и попробуйте снова."
        );
        return;
      }
    }
  } catch (_) {
    // Игнорируем, не все браузеры поддерживают
  }

  // Пытаемся запросить медиапоток с расширенными параметрами, затем с упрощёнными
  const tryGetStream = async () => {
    const advanced = {
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        channelCount: 1,
        sampleRate: 48000,
      },
    };
    const simple = { audio: true };
    try {
      return await navigator.mediaDevices.getUserMedia(advanced);
    } catch (e1) {
      try {
        return await navigator.mediaDevices.getUserMedia(simple);
      } catch (e2) {
        throw e2;
      }
    }
  };

  try {
    mediaStream = await tryGetStream();
  } catch (e) {
    const msg = explainMicError(e);
    alert(msg);
    return;
  }
  audioChunks = [];
  isCancelling = false;
  
  // Показываем кнопку записи и скрываем форму ввода
  if (voiceRecordingButton) voiceRecordingButton.classList.remove("hidden");
  if (chatInputForm) chatInputForm.classList.add("hidden");
  
  // Микрофон остается без изменений
  
  recordingStartTs = Date.now();
  updateRecordingTimer();
  recordingTimerId = setInterval(updateRecordingTimer, 250);
  
  // Инициализируем Web Audio API для анализа аудио
  if (mediaStream && !audioContext) {
    try {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      
      sourceNode = audioContext.createMediaStreamSource(mediaStream);
      sourceNode.connect(analyser);
    } catch (e) {
      console.error("Ошибка инициализации Web Audio API:", e);
    }
  }
  
  // Запускаем визуализацию волны при записи
  startWaveformAnimation();

  const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
    ? "audio/webm;codecs=opus"
    : MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")
    ? "audio/ogg;codecs=opus"
    : "";
  try {
    mediaRecorder = new MediaRecorder(
      mediaStream,
      mimeType ? { mimeType } : undefined
    );
  } catch (e) {
    alert(
      "Запись не поддерживается в этом браузере. Попробуйте другой браузер (Chrome/Firefox/Safari 14+)."
    );
    stopRecording(true);
    return;
  }
  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) audioChunks.push(e.data);
  };
  mediaRecorder.onstop = async () => {
    try {
      // Проверяем, что есть данные для отправки
      if (audioChunks.length === 0) {
        console.warn("Нет данных для отправки");
        cleanupRecording();
        return;
      }
      
      const blob = new Blob(audioChunks, { type: mimeType || "audio/webm" });
      
      // Проверяем размер файла
      if (blob.size === 0) {
        console.warn("Файл пуст");
        cleanupRecording();
        return;
      }
      
      let durationSec = Math.floor((Date.now() - recordingStartTs) / 1000);
      
      // Проверяем условия отмены
      if (isCancelling || durationSec <= 0 || !activeChatId) {
        cleanupRecording();
        return;
      }
      
      // Минимальная длительность - 0.5 секунды
      if (durationSec < 0.5) {
        console.warn("Запись слишком короткая");
        cleanupRecording();
        return;
      }
      
      // Создаем FormData
      const fd = new FormData();
      const fileName = `voice_${Date.now()}.webm`;
      const audioFile = new File([blob], fileName, { type: blob.type || "audio/webm" });
      
      fd.append("file", audioFile);
      fd.append("duration", String(durationSec));
      
      console.log(`Отправка голосового сообщения: размер=${blob.size} байт, длительность=${durationSec} сек`);
      
      // Отправляем на сервер
      const resp = await fetch(
        `${API_BASE_URL}/api/upload_audio/${activeChatId}`,
        {
          method: "POST",
          body: fd,
          credentials: "include",
        }
      );
      
      if (!resp.ok) {
        let errorMessage = "Ошибка отправки голосового сообщения";
        try {
          const err = await resp.json();
          errorMessage = err.detail || err.message || errorMessage;
        } catch (e) {
          errorMessage = `Ошибка ${resp.status}: ${resp.statusText}`;
        }
        throw new Error(errorMessage);
      }
      
      // Получаем данные сообщения от сервера
      const result = await resp.json();
      if (!result || !result.message_data) {
        throw new Error("Сервер не вернул данные сообщения");
      }
      
      const messageData = result.message_data;
      
      // Преобразуем timestamp если это строка
      if (typeof messageData.timestamp === 'string') {
        messageData.timestamp = new Date(messageData.timestamp);
      }
      
      // Убеждаемся, что есть sender_email для правильного отображения
      if (!messageData.sender_email && messageData.sender_id) {
        messageData.sender_email = messageData.sender_id;
      }
      
      // Убеждаемся, что есть все необходимые поля для аудио
      if (messageData.type === "audio") {
        if (!messageData.file_url) {
          console.error("Аудио сообщение без file_url:", messageData);
          throw new Error("Сервер не вернул URL файла");
        }
        if (!messageData.audio_duration || messageData.audio_duration <= 0) {
          messageData.audio_duration = Math.max(1.0, durationSec); // Используем реальную длительность
        }
      }
      
      // Добавляем сообщение в чат
      if (messageData.chat_id === activeChatId) {
        renderMessage(messageData, true);
        
        // Отмечаем как прочитанное
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({ type: "mark_as_read", chat_id: activeChatId })
          );
        }
        
        // Обновляем профиль, если открыта вкладка голосовых
        if (profileSection && !profileSection.classList.contains("hidden")) {
          const activeTab = getActiveProfileTab();
          if (activeTab === "voice") {
            // Добавляем только новое ГС без перезагрузки всего списка
            addVoiceToProfile(messageData);
          }
        }
      }
      
      console.log("Голосовое сообщение успешно отправлено");
      
    } catch (e) {
      console.error("Ошибка отправки голосового сообщения:", e);
      alert(e.message || "Ошибка отправки голосового сообщения");
    } finally {
      cleanupRecording();
    }
  };
  mediaRecorder.start(100);
}
function cleanupRecording() {
  // Скрываем кнопку записи и показываем форму ввода
  if (voiceRecordingButton) voiceRecordingButton.classList.add("hidden");
  if (chatInputForm) chatInputForm.classList.remove("hidden");
  
  // Микрофон остается без изменений
  
  // Останавливаем анимацию волны
  stopWaveformAnimation();
  
  clearInterval(recordingTimerId);
  recordingTimerId = null;
  stopWaveDraw();
  if (sourceNode) {
    try {
      sourceNode.disconnect();
    } catch (_) {}
    sourceNode = null;
  }
  if (analyser) analyser = null;
  if (audioContext) {
    try {
      audioContext.close();
    } catch (_) {}
    audioContext = null;
  }
  if (mediaRecorder) {
    if (mediaRecorder.state !== "inactive") {
      try {
        mediaRecorder.stop();
      } catch (_) {}
    }
    mediaRecorder = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  audioChunks = [];
  isCancelling = false;
  recordingStartTs = 0;
}
function stopRecording(cancel = false) {
  isCancelling = cancel;
  try {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    } else {
      cleanupRecording();
    }
  } catch (e) {
    cleanupRecording();
  }
}
// Press-and-hold + swipe-to-cancel
if (micIcon) {
  const start = (clientX) => {
    startPointerX = clientX;
    startRecording();
  };
  const move = (clientX) => {
    if (!voiceRecordingButton || !recordingStartTs) return;
    const dx = clientX - startPointerX;
    // свайп влево для отмены
    isCancelling = dx < -60;
    if (voiceRecordingButton) {
      voiceRecordingButton.classList.toggle("cancelling", isCancelling);
    }
  };
  const end = () => {
    stopRecording(isCancelling);
  };
  // Mouse
  micIcon.addEventListener("mousedown", (e) => {
    e.preventDefault();
    start(e.clientX);
    const onMove = (ev) => move(ev.clientX);
    const onUp = () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      end();
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  });
  // Touch
  micIcon.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      start(t.clientX);
    },
    { passive: true }
  );
  micIcon.addEventListener(
    "touchmove",
    (e) => {
      const t = e.touches[0];
      move(t.clientX);
    },
    { passive: true }
  );
  micIcon.addEventListener("touchend", () => end(), { passive: true });
}

// Детальная расшифровка ошибок микрофона
function explainMicError(err) {
  const name = (err && (err.name || err.code)) || "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Доступ к микрофону запрещён. Разрешите доступ в настройках сайта и перезагрузите страницу.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "Микрофон не найден. Проверьте, что микрофон подключён и не занят другим приложением.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Не удалось получить доступ к микрофону. Возможно, он используется другим приложением.";
  }
  if (
    name === "OverconstrainedError" ||
    name === "ConstraintNotSatisfiedError"
  ) {
    return "Требуемые параметры микрофона недоступны. Попробуйте другой микрофон.";
  }
  if (name === "SecurityError") {
    return "Браузер заблокировал доступ к микрофону. Откройте сайт по HTTPS или через localhost.";
  }
  return "Не удалось получить доступ к микрофону. Проверьте разрешения и попробуйте снова.";
}

// ===========================
// === Функции для ответа и редактирования ===
// ===========================

function showReplyPreview(senderName, content, isEdit) {
  if (!replyPreview || !replyPreviewInfo) return;
  replyPreviewInfo.innerHTML = isEdit
    ? `<strong>Редактирование:</strong> ${content.substring(0, 50)}${
        content.length > 50 ? "..." : ""
      }`
    : `<strong>Ответ ${senderName}:</strong> ${content.substring(0, 50)}${
        content.length > 50 ? "..." : ""
      }`;
  replyPreview.classList.remove("hidden");
}

function hideReplyPreview() {
  if (replyPreview) replyPreview.classList.add("hidden");
  replyingToMessage = null;
  editingMessageId = null;
}

if (replyPreviewClose) {
  replyPreviewClose.addEventListener("click", () => {
    messageInput.value = "";
    hideReplyPreview();
    toggleSendButton();
    updateInputState();
  });
}

// ===========================
// === Контекстное меню (без изменений) ===
// ===========================

let activeMessageElement = null;

function closeContextMenu() {
  if (activeMessageElement) {
    activeMessageElement.classList.remove("selected");
    activeMessageElement = null;
  }
  contextMenuOverlay.classList.add("hidden");
  messageContextMenu.classList.add("hidden");
}

function openDeleteConfirmModal() {
  if (!activeMessageElement || !deleteConfirmOverlay) return;

  const isOutgoing = activeMessageElement.classList.contains("outgoing");

  if (deleteForAllOption) {
    if (isOutgoing) {
      deleteForAllOption.classList.remove("disabled");
    } else {
      deleteForAllOption.classList.add("disabled");
    }
  }

  // позиционируем модалку слева от пункта "Удалить" в контекстном меню, как в Figma
  const modal = document.getElementById("deleteConfirmModal");
  const deleteItem = messageContextMenu.querySelector(".context-menu-item.delete");
  const deleteBtn = deleteItem ? deleteItem.querySelector("button") : null;

  if (modal && chatWindow && deleteBtn) {
    const containerRect = chatWindow.getBoundingClientRect();
    const deleteRect = deleteBtn.getBoundingClientRect();
    const modalRect = { width: 270, height: 96 }; // приблизительные размеры

    // по вертикали выравниваем по центру пункта "Удалить"
    let top = deleteRect.top - containerRect.top + deleteRect.height / 2 - modalRect.height / 2;
    // панель всегда слева от "Удалить"
    let left = deleteRect.left - containerRect.left - modalRect.width - 8;

    const padding = 10;
    const maxWidth = containerRect.width;
    const maxHeight = containerRect.height;

    if (left < padding) left = padding;
    if (left + modalRect.width + padding > maxWidth) {
      left = maxWidth - modalRect.width - padding;
    }
    if (top + modalRect.height + padding > maxHeight) {
      top = maxHeight - modalRect.height - padding;
    }

    modal.style.left = `${left}px`;
    modal.style.top = `${top}px`;
  }

  deleteConfirmOverlay.style.pointerEvents = "auto";
  deleteConfirmOverlay.classList.remove("hidden");
}

function closeDeleteConfirmModal() {
  if (!deleteConfirmOverlay) return;
  deleteConfirmOverlay.style.pointerEvents = "none";
  deleteConfirmOverlay.classList.add("hidden");
}
function showContextMenu(e) {
  // ... (без изменений) ...
  e.preventDefault();
  const messageElement = e.target.closest(".message");
  if (!messageElement) {
    closeContextMenu();
    return;
  }
  closeContextMenu();
  activeMessageElement = messageElement;
  activeMessageElement.classList.add("selected");

  // Определяем, является ли сообщение нашим
  const isOutgoing = activeMessageElement.classList.contains("outgoing");

  // Скрываем/показываем кнопку "Изменить" в зависимости от того, наше ли это сообщение
  const editMenuItem = messageContextMenu.querySelector('[data-action="edit"]');
  if (editMenuItem) {
    if (isOutgoing) {
      editMenuItem.classList.remove("hidden");
    } else {
      editMenuItem.classList.add("hidden");
    }
  }

  contextMenuOverlay.classList.remove("hidden");
  messageContextMenu.style.visibility = "hidden";
  messageContextMenu.classList.remove("hidden");
  const menuWidth = messageContextMenu.offsetWidth;
  const menuHeight = messageContextMenu.offsetHeight;
  messageContextMenu.classList.add("hidden");
  messageContextMenu.style.visibility = "visible";
  const containerRect = chatWindow.getBoundingClientRect();
  const messageRect = activeMessageElement.getBoundingClientRect();
  let top = messageRect.bottom - containerRect.top + 8;
  let left;
  if (isOutgoing) {
    left = messageRect.right - containerRect.left - menuWidth;
  } else {
    left = messageRect.left - containerRect.left;
  }
  const padding = 10;
  if (left < padding) left = padding;
  if (left + menuWidth + padding > containerRect.width)
    left = containerRect.width - menuWidth - padding;
  if (top + menuHeight + padding > containerRect.height)
    top = messageRect.top - containerRect.top - menuHeight - 8;
  messageContextMenu.style.top = `${top}px`;
  messageContextMenu.style.left = `${left}px`;
  messageContextMenu.classList.remove("hidden");
}
chatMessages.addEventListener("contextmenu", showContextMenu);
contextMenuOverlay.addEventListener("click", closeContextMenu);
document.addEventListener("click", (e) => {
  if (!messageContextMenu.contains(e.target)) {
    closeContextMenu();
  }
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !contextMenuOverlay.classList.contains("hidden")) {
    closeContextMenu();
  }
});
messageContextMenu.addEventListener("click", (e) => {
  // ... (без изменений) ...
  const actionButton = e.target.closest(".context-menu-item");
  if (!actionButton) return;
  const action = actionButton.dataset.action;
  if (activeMessageElement) {
    const messageId = activeMessageElement.dataset.messageId;
    if (action === "copy") {
      const content = activeMessageElement.querySelector(".message-content");
      if (content) {
        navigator.clipboard.writeText(content.textContent);
      }
    }
    if (action === "reply") {
      // Находим сообщение в DOM и извлекаем данные
      const messageRow = activeMessageElement.closest(".message-row");
      const msgContent = activeMessageElement.querySelector(".message-content");
      const msgImage = activeMessageElement.querySelector(".message-image");
      const msgVideo = activeMessageElement.querySelector(".message-video");
      const msgFile = activeMessageElement.querySelector(
        ".message-file-container"
      );
      const msgAudio = activeMessageElement.querySelector(".audio-message");

      const msgSender = activeMessageElement.closest(".outgoing")
        ? currentUserEmail
        : null;
      const senderName = msgSender ? "Вы" : "Собеседник";

      // Определяем контент для ответа
      let contentText = "Сообщение";
      if (msgContent) {
        contentText = msgContent.textContent || "";
      } else if (msgImage) {
        contentText = "Фото";
      } else if (msgVideo) {
        contentText = "Видео";
      } else if (msgFile) {
        const fileNameEl = msgFile.querySelector("[data-filename]");
        contentText = fileNameEl
          ? fileNameEl.dataset.filename || fileNameEl.textContent
          : "Файл";
      } else if (msgAudio) {
        contentText = "Голосовое сообщение";
      }

      replyingToMessage = {
        _id: messageId,
        sender_id: msgSender || "other",
        content: contentText,
      };
      showReplyPreview(senderName, contentText, false);
      messageInput.focus();
    }
    if (action === "edit") {
      const isMine = activeMessageElement.classList.contains("outgoing");
      if (!isMine) {
        alert("Вы можете редактировать только свои сообщения.");
        closeContextMenu();
        return;
      }
      const msgContent = activeMessageElement.querySelector(".message-content");
      if (!msgContent) {
        alert("Это сообщение нельзя редактировать.");
        closeContextMenu();
        return;
      }
      editingMessageId = messageId;
      messageInput.value = msgContent.textContent;
      messageInput.focus();
      showReplyPreview("Редактирование", msgContent.textContent, true);
    }
    if (action === "delete") {
      if (messageId) {
        openDeleteConfirmModal();
      }
      return; // не закрываем контекстное меню через closeContextMenu, это делает модалка
    }
    if (action === "pin") {
      if (messageId) {
        pinMessage(messageId);
      }
    }
  }
  closeContextMenu();
});

// Обработчики модалки удаления
if (deleteConfirmOverlay) {
  deleteConfirmOverlay.addEventListener("click", (e) => {
    if (e.target === deleteConfirmOverlay) {
      closeDeleteConfirmModal();
      closeContextMenu();
    }
  });
}

if (deleteForAllOption) {
  deleteForAllOption.addEventListener("click", () => {
    if (!activeMessageElement) return;
    if (deleteForAllOption.classList.contains("disabled")) return;

    const messageId = activeMessageElement.dataset.messageId;
    if (!messageId) return;

    deleteMessage(messageId, true, activeMessageElement);
    closeDeleteConfirmModal();
    closeContextMenu();
  });
}

if (deleteForSelfOption) {
  deleteForSelfOption.addEventListener("click", () => {
    if (!activeMessageElement) return;
    const messageId = activeMessageElement.dataset.messageId;
    if (!messageId) return;

    deleteMessage(messageId, false, activeMessageElement);
    closeDeleteConfirmModal();
    closeContextMenu();
  });
}

// ========================================================
// === Загрузка страницы (без изменений) ===
// ========================================================

// ====================================
// === ПЕРЕКЛЮЧЕНИЕ МЕЖДУ ВКЛАДКАМИ ===
// ====================================
// === МОДАЛЬНОЕ ОКНО ПРОФИЛЯ ===
// ====================================

/**
 * Открывает профиль пользователя (правая боковая панель по Figma)
 * @param {string} userEmail - Email пользователя для загрузки данных
 */
async function openProfileModal(userEmail) {
  if (!profileSection || !userEmail) return;

  // Проверяем, является ли это ботом
  const isBot = userEmail && userEmail.startsWith("bot_") && userEmail.endsWith("@flicker.local");
  
  if (isBot) {
    // Обработка профиля бота
    const botId = userEmail.replace("bot_", "").replace("@flicker.local", "");
    
    try {
      // Загружаем информацию о боте
      const response = await fetch(`${API_BASE_URL}/api/bots`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        const bot = data.bots?.find(b => b.bot_id === botId);
        
        if (bot) {
          // Заполняем данные профиля бота
          if (profileName) {
            profileName.textContent = bot.name || "Бот";
          }
          if (profileEmail) {
            profileEmail.textContent = bot.description || "Нейросеть для общения";
          }
          if (profileQuote) {
            profileQuote.textContent = "бот";
          }
          if (profileHeaderBgImg) {
            profileHeaderBgImg.src = bot.avatar || "/images/юзер.svg";
            profileHeaderBgImg.onerror = function() {
              this.src = "/images/юзер.svg";
            };
          }
          
          // Скрываем кнопки звонков для ботов
          if (profileCallBtn) profileCallBtn.style.display = "none";
          if (profileVideoCallBtn) profileVideoCallBtn.style.display = "none";
          if (profileGiftBtn) profileGiftBtn.style.display = "none";
          
          // Показываем профиль
          profileSection.classList.remove("hidden");
          const app = document.querySelector('.app');
          if (app) {
            app.classList.add('profile-open');
          }
          return;
        }
      }
    } catch (error) {
      console.error("Ошибка загрузки данных бота:", error);
    }
  }

  try {
    // Загружаем данные пользователя
    const response = await fetch(`${API_BASE_URL}/api/user_profile?email=${encodeURIComponent(userEmail)}`, {
      credentials: 'include' // Включаем cookies для аутентификации
    });
    if (!response.ok) {
      throw new Error("Не удалось загрузить данные пользователя");
    }

    const userData = await response.json();
    
    // Показываем кнопки для обычных пользователей
    if (profileCallBtn) profileCallBtn.style.display = "";
    if (profileVideoCallBtn) profileVideoCallBtn.style.display = "";
    if (profileGiftBtn) profileGiftBtn.style.display = "";

    // Заполняем данные профиля
    if (profileName) {
      profileName.textContent = userData.full_name || userData.username || userData.email.split("@")[0];
    }

    if (profileEmail) {
      profileEmail.textContent = userData.email || "user@example.com";
    }

    if (profileQuote) {
      profileQuote.textContent = "Цитата дня!";
    }

    // Устанавливаем фоновое изображение (аватар как фон)
    if (profileHeaderBgImg) {
      const avatarUrl = userData.profile_picture || "/images/юзер.svg";
      profileHeaderBgImg.src = avatarUrl;
      profileHeaderBgImg.onerror = function() {
        this.src = "/images/юзер.svg";
      };
    }

    // Загружаем контент (медиа по умолчанию) из текущего чата
    loadProfileContent('media', userEmail);

    // Показываем профиль (правая боковая панель)
    profileSection.classList.remove("hidden");
    // Добавляем класс к app для уменьшения чата
    const app = document.querySelector('.app');
    if (app) {
      app.classList.add('profile-open');
    }

  } catch (error) {
    console.error("Ошибка загрузки профиля:", error);
    // Показываем профиль с базовыми данными из текущего чата
    const chatButton = document.querySelector(
      `.chat-list-item-btn[data-chat-id="${activeChatId}"]`
    );
    
    if (chatButton) {
      const interlocutorEmail = chatButton.dataset.interlocutorEmail;
      const isBot = interlocutorEmail && interlocutorEmail.startsWith("bot_") && interlocutorEmail.endsWith("@flicker.local");
      
      if (isBot) {
        // Для ботов используем данные из кнопки чата
        if (profileName) {
          profileName.textContent = chatButton.dataset.chatName || "Бот";
        }
        if (profileEmail) {
          profileEmail.textContent = "бот";
        }
        if (profileHeaderBgImg && currentChatAvatar) {
          profileHeaderBgImg.src = currentChatAvatar.src;
        }
        // Скрываем кнопки звонков для ботов
        if (profileCallBtn) profileCallBtn.style.display = "none";
        if (profileVideoCallBtn) profileVideoCallBtn.style.display = "none";
        if (profileGiftBtn) profileGiftBtn.style.display = "none";
      } else {
        // Для обычных пользователей
        if (profileName) {
          profileName.textContent = chatButton.dataset.chatName || "Пользователь";
        }
        if (profileEmail) {
          profileEmail.textContent = interlocutorEmail || "user@example.com";
        }
        if (profileHeaderBgImg && currentChatAvatar) {
          profileHeaderBgImg.src = currentChatAvatar.src;
        }
        // Показываем кнопки для обычных пользователей
        if (profileCallBtn) profileCallBtn.style.display = "";
        if (profileVideoCallBtn) profileVideoCallBtn.style.display = "";
        if (profileGiftBtn) profileGiftBtn.style.display = "";
      }
    }

    profileSection.classList.remove("hidden");
    // Добавляем класс к app для уменьшения чата
    const app = document.querySelector('.app');
    if (app) {
      app.classList.add('profile-open');
    }
  }
}

/**
 * Получает активную вкладку профиля
 * @returns {string|null} - Тип активной вкладки или null
 */
function getActiveProfileTab() {
  if (!profileMediaTabs || profileMediaTabs.length === 0) return null;
  const activeTab = Array.from(profileMediaTabs).find(tab => tab.classList.contains("active"));
  return activeTab ? activeTab.dataset.tab : null;
}

/**
 * Загружает контент для профиля (медиа/ссылки/файлы/голосовые) из текущего чата
 * @param {string} tabType - Тип вкладки: 'media', 'links', 'files', 'voice'
 * @param {string} userEmail - Email пользователя (для поиска чата)
 */
async function loadProfileContent(tabType, userEmail) {
  if (!profileContentArea) return;

  // Очищаем область
  profileContentArea.innerHTML = "";

  // Если нет активного чата, не загружаем контент
  if (!activeChatId) {
    return;
  }

  try {
    let response;
    let data;

    switch(tabType) {
      case 'media':
        response = await fetch(`${API_BASE_URL}/api/chat/${activeChatId}/media`, {
          credentials: 'include'
        });
        if (!response.ok) throw new Error("Не удалось загрузить медиа");
        data = await response.json();
        renderMedia(data.media || []);
        break;
      
      case 'links':
        response = await fetch(`${API_BASE_URL}/api/chat/${activeChatId}/links`, {
          credentials: 'include'
        });
        if (!response.ok) throw new Error("Не удалось загрузить ссылки");
        data = await response.json();
        renderLinks(data.links || []);
        break;
      
      case 'files':
        response = await fetch(`${API_BASE_URL}/api/chat/${activeChatId}/files`, {
          credentials: 'include'
        });
        if (!response.ok) throw new Error("Не удалось загрузить файлы");
        data = await response.json();
        renderFiles(data.files || []);
        break;
      
      case 'voice':
        response = await fetch(`${API_BASE_URL}/api/chat/${activeChatId}/voice`, {
          credentials: 'include'
        });
        if (!response.ok) throw new Error("Не удалось загрузить голосовые сообщения");
        data = await response.json();
        renderVoice(data.voice || []);
        break;
    }

  } catch (error) {
    console.error(`Ошибка загрузки ${tabType}:`, error);
  }
}

/**
 * Отображает медиа в сетке
 */
function renderMedia(mediaItems) {
  if (!profileContentArea) return;
  
  profileContentArea.className = "profile-content-area profile-media-grid";
  
  if (mediaItems.length === 0) {
    return;
  }

  mediaItems.forEach(media => {
    const mediaItem = document.createElement("div");
    mediaItem.className = "profile-media-item";
    
    if (media.type === "image" || media.type === "video") {
      const img = document.createElement("img");
      img.src = media.file_url;
      img.alt = media.filename || "Медиа";
      img.onerror = function() {
        mediaItem.style.display = "none";
      };
      mediaItem.appendChild(img);
      
      if (media.type === "video") {
        const videoIcon = document.createElement("div");
        videoIcon.className = "profile-media-video-icon";
        videoIcon.innerHTML = "▶";
        mediaItem.appendChild(videoIcon);
      }
    }
    
    profileContentArea.appendChild(mediaItem);
  });
}

/**
 * Отображает ссылки по Figma
 */
function renderLinks(links) {
  if (!profileContentArea) return;
  
  profileContentArea.className = "profile-content-area profile-links-list";
  
  if (links.length === 0) {
    return;
  }

  // Группируем по датам
  const groupedByDate = {};
  links.forEach(link => {
    const date = new Date(link.timestamp);
    const dateKey = date.toDateString();
    if (!groupedByDate[dateKey]) {
      groupedByDate[dateKey] = {
        date: date,
        items: []
      };
    }
    groupedByDate[dateKey].items.push(link);
  });

  // Сортируем даты (новые сначала)
  const sortedDates = Object.keys(groupedByDate).sort((a, b) => {
    return groupedByDate[b].date - groupedByDate[a].date;
  });

  sortedDates.forEach(dateKey => {
    // Заголовок даты
    const dateHeader = document.createElement("div");
    dateHeader.className = "profile-links-date-header";
    dateHeader.textContent = formatDateForLinks(groupedByDate[dateKey].date);
    profileContentArea.appendChild(dateHeader);

    // Ссылки этой даты
    groupedByDate[dateKey].items.forEach(link => {
      const linkItem = document.createElement("button");
      linkItem.className = "profile-link-item";
      linkItem.type = "button";
      
      // Изображение превью (всегда показываем)
      const previewImg = document.createElement("div");
      previewImg.className = "profile-link-preview";
      const img = document.createElement("img");
      if (link.preview_image) {
        img.src = link.preview_image;
        img.style.display = "block";
      } else {
        // Получаем реальное Open Graph изображение через Microlink API
        img.style.display = "none"; // Скрываем до загрузки
        fetch(`https://api.microlink.io/data?url=${encodeURIComponent(link.url)}`)
          .then(response => response.json())
          .then(data => {
            if (data.data && data.data.image && data.data.image.url) {
              img.src = data.data.image.url;
              img.style.display = "block";
            } else {
              // Fallback на прямое изображение через Microlink
              img.src = `https://api.microlink.io/image?url=${encodeURIComponent(link.url)}`;
              img.style.display = "block";
            }
          })
          .catch(() => {
            // Если API недоступен, пробуем прямое изображение
            img.src = `https://api.microlink.io/image?url=${encodeURIComponent(link.url)}`;
            img.style.display = "block";
          });
        img.onerror = function() {
          // Если не удалось загрузить превью, скрываем изображение
          this.style.display = "none";
        };
      }
      img.alt = "";
      img.onload = function() {
        this.style.display = "block";
      };
      previewImg.appendChild(img);
      linkItem.appendChild(previewImg);

      // Информация о ссылке
      const linkInfo = document.createElement("div");
      linkInfo.className = "profile-link-info";
      
      // Заголовок (название сайта/домен)
      const linkTitle = document.createElement("div");
      linkTitle.className = "profile-link-title";
      // Извлекаем домен из URL для отображения
      try {
        const urlObj = new URL(link.url);
        linkTitle.textContent = link.title || urlObj.hostname.replace('www.', '');
      } catch {
        linkTitle.textContent = link.title || link.url;
      }
      linkInfo.appendChild(linkTitle);
      
      // URL ссылки
      const linkUrl = document.createElement("div");
      linkUrl.className = "profile-link-url";
      linkUrl.textContent = link.url;
      linkInfo.appendChild(linkUrl);
      
      linkItem.appendChild(linkInfo);

      // Обработчик клика
      linkItem.addEventListener("click", () => {
        window.open(link.url, "_blank");
      });

      profileContentArea.appendChild(linkItem);
    });
  });
}

/**
 * Отображает файлы по Figma (аналогично ссылкам)
 */
function renderFiles(files) {
  if (!profileContentArea) return;
  
  profileContentArea.className = "profile-content-area profile-files-list";
  
  if (files.length === 0) {
    return;
  }

  // Группируем по датам
  const groupedByDate = {};
  files.forEach(file => {
    const date = new Date(file.timestamp);
    const dateKey = date.toDateString();
    if (!groupedByDate[dateKey]) {
      groupedByDate[dateKey] = {
        date: date,
        items: []
      };
    }
    groupedByDate[dateKey].items.push(file);
  });

  // Сортируем даты (новые сначала)
  const sortedDates = Object.keys(groupedByDate).sort((a, b) => {
    return groupedByDate[b].date - groupedByDate[a].date;
  });

  sortedDates.forEach(dateKey => {
    // Заголовок даты
    const dateHeader = document.createElement("div");
    dateHeader.className = "profile-files-date-header";
    dateHeader.textContent = formatDateForLinks(groupedByDate[dateKey].date);
    profileContentArea.appendChild(dateHeader);

    // Файлы этой даты
    groupedByDate[dateKey].items.forEach(file => {
      const fileItem = document.createElement("button");
      fileItem.className = "profile-file-item";
      fileItem.type = "button";
      
      // Иконка файла
      const fileIcon = document.createElement("div");
      fileIcon.className = "profile-file-icon";
      fileIcon.innerHTML = "📎";
      fileItem.appendChild(fileIcon);

      // Информация о файле
      const fileInfo = document.createElement("div");
      fileInfo.className = "profile-file-info";
      
      // Название файла
      const fileName = document.createElement("div");
      fileName.className = "profile-file-name";
      fileName.textContent = file.filename || "Файл";
      fileInfo.appendChild(fileName);
      
      // Размер файла
      const fileSize = document.createElement("div");
      fileSize.className = "profile-file-size";
      fileSize.textContent = formatFileSize(file.size || 0);
      fileInfo.appendChild(fileSize);
      
      fileItem.appendChild(fileInfo);

      // Обработчик клика
      fileItem.addEventListener("click", () => {
        window.open(file.file_url, "_blank");
      });

      profileContentArea.appendChild(fileItem);
    });
  });
}

/**
 * Создает элемент голосового сообщения для профиля
 */
function createVoiceItemElement(voice) {
  const voiceItem = document.createElement("div");
  voiceItem.className = "profile-voice-item";
  voiceItem.dataset.messageId = voice._id || null;
  voiceItem.dataset.fileUrl = voice.file_url || null;
  
  const voiceDate = new Date(voice.timestamp);
  const formattedDate = `${String(voiceDate.getDate()).padStart(2, '0')}.${String(voiceDate.getMonth() + 1).padStart(2, '0')}.${voiceDate.getFullYear()}`;
  const hours = String(voiceDate.getHours()).padStart(2, '0');
  const minutes = String(voiceDate.getMinutes()).padStart(2, '0');
  const duration = voice.duration || voice.audio_duration || 0;
  
  // Синий круг с иконкой (кнопка play/pause)
  const playButtonCircle = document.createElement("button");
  playButtonCircle.type = "button";
  playButtonCircle.className = "profile-voice-play-circle";
  playButtonCircle.setAttribute("aria-label", "Воспроизвести голосовое сообщение");
  playButtonCircle.dataset.audioUrl = voice.file_url;
  
  const playIcon = document.createElement("img");
  playIcon.src = "/images/voice-play.svg";
  playIcon.alt = "Play";
  playIcon.className = "profile-voice-play-icon";
  const pauseIcon = document.createElement("img");
  pauseIcon.src = "/images/voice-pause.svg";
  pauseIcon.alt = "Pause";
  pauseIcon.className = "profile-voice-pause-icon";
  pauseIcon.style.display = "none";
  playButtonCircle.appendChild(playIcon);
  playButtonCircle.appendChild(pauseIcon);
  
  // Контейнер с текстом и waveform
  const voiceContent = document.createElement("div");
  voiceContent.className = "profile-voice-content";
  
  // Заголовок с датой
  const voiceTitle = document.createElement("div");
  voiceTitle.className = "profile-voice-title";
  voiceTitle.textContent = `Голосовое сообщение от ${formattedDate}`;
  
  // Время отправки
  const voiceTime = document.createElement("div");
  voiceTime.className = "profile-voice-time";
  voiceTime.textContent = `${hours}:${minutes}`;
  
  // Контейнер для waveform
  const waveformContainer = document.createElement("div");
  waveformContainer.className = "profile-voice-waveform-container";
  const waveform = document.createElement("div");
  waveform.className = "profile-voice-waveform";
  
  // Генерируем бары согласно дизайну Figma (высоты: 5, 8, 10, 12, 14, 16, 18, 22, 26px)
  const barHeights = [5, 8, 10, 12, 14, 16, 18, 22, 26];
  const barCount = 60;
  for (let i = 0; i < barCount; i++) {
    const bar = document.createElement("div");
    bar.classList.add("profile-voice-wave-bar");
    const height = barHeights[Math.floor(Math.random() * barHeights.length)];
    bar.style.height = `${height}px`;
    bar.style.setProperty('--bar-index', i); // Для анимации с задержкой
    waveform.appendChild(bar);
  }
  waveformContainer.appendChild(waveform);
  
  // Прогресс-бар для визуализации воспроизведения
  const progressBar = document.createElement("div");
  progressBar.classList.add("profile-voice-progress-bar");
  
  // Объединяем время и waveform в один контейнер
  const timeAndWaveform = document.createElement("div");
  timeAndWaveform.className = "profile-voice-time-waveform";
  timeAndWaveform.appendChild(voiceTime);
  timeAndWaveform.appendChild(waveformContainer);
  
  voiceContent.appendChild(voiceTitle);
  voiceContent.appendChild(timeAndWaveform);
  
  voiceItem.appendChild(playButtonCircle);
  voiceItem.appendChild(voiceContent);
  voiceItem.appendChild(progressBar);
  
  // Управление воспроизведением с глобальной эксклюзивностью
  let audioElement = null;
  let isPlaying = false;

  const togglePlayPause = () => {
    // Проверяем, не играет ли уже другое аудио
    if (currentPlayingAudio.element && currentPlayingAudio.element !== audioElement) {
      // Если играет другое аудио, останавливаем его
      stopCurrentAudio(audioElement);
    }
    
    if (!audioElement) {
      audioElement = new Audio(voice.file_url);
      audioElement.preload = "auto";

      audioElement.addEventListener("timeupdate", () => {
        // Проверяем, что это все еще текущее играющее аудио
        if (!audioElement || !isPlaying || currentPlayingAudio.element !== audioElement) return;
        const current = audioElement.currentTime;
        const total = audioElement.duration || duration;
        const progress = total > 0 ? (current / total) * 100 : 0;
        progressBar.style.width = `${progress}%`;
        
        // Обновляем waveform в реальном времени
        const bars = waveform.querySelectorAll(".profile-voice-wave-bar");
        const totalBars = bars.length;
        bars.forEach((bar, index) => {
          const barProgress = (index / totalBars) * 100;
          if (barProgress <= progress) {
            bar.classList.add("played");
          } else {
            bar.classList.remove("played");
          }
        });
      });

      audioElement.addEventListener("ended", () => {
        isPlaying = false;
        playIcon.style.display = "block";
        pauseIcon.style.display = "none";
        progressBar.style.width = "0%";
        voiceItem.classList.remove("playing");
        const bars = waveform.querySelectorAll(".profile-voice-wave-bar");
        bars.forEach(bar => bar.classList.remove("played"));
        if (currentPlayingAudio.element === audioElement) {
          const msgId = currentPlayingAudio.messageId;
          const fileUrl = currentPlayingAudio.fileUrl;
          currentPlayingAudio.element = null;
          currentPlayingAudio.audioBar = null;
          currentPlayingAudio.messageId = null;
          currentPlayingAudio.fileUrl = null;
          currentPlayingAudio.duration = 0;
          // Синхронизируем состояние в другом месте
          syncAudioState(msgId, fileUrl, false);
        }
      });

      audioElement.addEventListener("loadedmetadata", () => {
        if (currentPlayingAudio.element === audioElement) {
          currentPlayingAudio.duration = audioElement.duration || duration;
        }
      });
      
      // Обработчик для случая, когда аудио остановлено извне (например, при переключении)
      audioElement.addEventListener("pause", () => {
        // Проверяем, не является ли это текущим играющим аудио
        if (currentPlayingAudio.element !== audioElement && isPlaying) {
          isPlaying = false;
          playIcon.style.display = "block";
          pauseIcon.style.display = "none";
          voiceItem.classList.remove("playing");
        }
      });
    }

    // Проверяем реальное состояние аудио элемента
    const actuallyPlaying = !audioElement.paused && currentPlayingAudio.element === audioElement;
    
    if (isPlaying || actuallyPlaying) {
      // Пауза
      audioElement.pause();
      isPlaying = false;
      playIcon.style.display = "block";
      pauseIcon.style.display = "none";
      voiceItem.classList.remove("playing");
      if (currentPlayingAudio.element === audioElement) {
        const msgId = currentPlayingAudio.messageId;
        const fileUrl = currentPlayingAudio.fileUrl;
        currentPlayingAudio.element = null;
        currentPlayingAudio.audioBar = null;
        currentPlayingAudio.messageId = null;
        currentPlayingAudio.fileUrl = null;
        currentPlayingAudio.duration = 0;
        // Синхронизируем состояние в другом месте
        syncAudioState(msgId, fileUrl, false);
      }
    } else {
      // Воспроизведение - останавливаем предыдущее
      stopCurrentAudio(audioElement);
      
      // Сбрасываем состояние текущего элемента перед воспроизведением
      playIcon.style.display = "none";
      pauseIcon.style.display = "block";
      voiceItem.classList.add("playing");
      progressBar.style.width = "0%";
      
      // Сбрасываем все бары перед началом
      const bars = waveform.querySelectorAll(".profile-voice-wave-bar");
      bars.forEach(bar => bar.classList.remove("played"));
      
      audioElement.play().catch((err) => {
        console.error("Ошибка воспроизведения аудио (профиль):", err);
        // В случае ошибки возвращаем состояние
        isPlaying = false;
        playIcon.style.display = "block";
        pauseIcon.style.display = "none";
        voiceItem.classList.remove("playing");
      });
      
      isPlaying = true;
      currentPlayingAudio.element = audioElement;
      currentPlayingAudio.audioBar = voiceItem;
      currentPlayingAudio.messageId = voice._id || null;
      currentPlayingAudio.fileUrl = voice.file_url || null;
      currentPlayingAudio.duration = audioElement.duration || duration;
      // Синхронизируем состояние в чате
      syncAudioState(voice._id, voice.file_url, true);
    }
  };

  playButtonCircle.addEventListener("click", (e) => {
    e.stopPropagation();
    togglePlayPause();
  });
  
  return voiceItem;
}

/**
 * Добавляет новое голосовое сообщение в начало списка профиля
 */
function addVoiceToProfile(voice) {
  if (!profileContentArea) return;
  
  // Проверяем, что открыта вкладка голосовых
  const activeTab = getActiveProfileTab();
  if (activeTab !== "voice") return;
  
  // Проверяем, что элемент еще не добавлен
  const existingItem = profileContentArea.querySelector(`[data-message-id="${voice._id}"]`);
  if (existingItem) return;
  
  profileContentArea.className = "profile-content-area profile-voice-list";
  
  const voiceDate = new Date(voice.timestamp);
  const dateKey = `${voiceDate.getFullYear()}-${String(voiceDate.getMonth() + 1).padStart(2, '0')}-${String(voiceDate.getDate()).padStart(2, '0')}`;
  
  // Ищем существующий заголовок даты
  let dateHeader = null;
  let dateGroup = null;
  const existingHeaders = profileContentArea.querySelectorAll(".profile-voice-date-header");
  
  for (let header of existingHeaders) {
    const headerDate = new Date(header.dataset.dateKey || header.textContent);
    const headerDateKey = `${headerDate.getFullYear()}-${String(headerDate.getMonth() + 1).padStart(2, '0')}-${String(headerDate.getDate()).padStart(2, '0')}`;
    if (headerDateKey === dateKey) {
      dateHeader = header;
      // Ищем следующую группу после заголовка
      let nextSibling = header.nextElementSibling;
      while (nextSibling && !nextSibling.classList.contains("profile-voice-date-group")) {
        nextSibling = nextSibling.nextElementSibling;
      }
      if (nextSibling && nextSibling.classList.contains("profile-voice-date-group")) {
        dateGroup = nextSibling;
      }
      break;
    }
  }
  
  // Если заголовка даты нет, создаем новый
  if (!dateHeader) {
    dateHeader = document.createElement("div");
    dateHeader.className = "profile-voice-date-header";
    dateHeader.textContent = formatDateForLinks(voiceDate);
    dateHeader.dataset.dateKey = dateKey;
    profileContentArea.insertBefore(dateHeader, profileContentArea.firstChild);
  }
  
  // Если группы нет, создаем новую
  if (!dateGroup) {
    dateGroup = document.createElement("div");
    dateGroup.className = "profile-voice-date-group";
    profileContentArea.insertBefore(dateGroup, dateHeader.nextElementSibling);
  }
  
  // Создаем элемент ГС
  const voiceItem = createVoiceItemElement(voice);
  
  // Добавляем в начало группы
  dateGroup.insertBefore(voiceItem, dateGroup.firstChild);
}

/**
 * Отображает голосовые сообщения согласно дизайну Figma
 */
function renderVoice(voiceItems) {
  if (!profileContentArea) return;
  
  profileContentArea.className = "profile-content-area profile-voice-list";
  
  if (voiceItems.length === 0) {
    return;
  }

  // Группируем по датам
  const groupedByDate = {};
  
  voiceItems.forEach(voice => {
    const date = new Date(voice.timestamp);
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    
    if (!groupedByDate[dateKey]) {
      groupedByDate[dateKey] = {
        date: date,
        items: []
      };
    }
    groupedByDate[dateKey].items.push(voice);
  });

  // Сортируем даты (новые сначала)
  const sortedDates = Object.keys(groupedByDate).sort((a, b) => {
    return groupedByDate[b].date - groupedByDate[a].date;
  });

  sortedDates.forEach((dateKey, dateIndex) => {
    // Заголовок даты
    const dateHeader = document.createElement("div");
    dateHeader.className = "profile-voice-date-header";
    dateHeader.textContent = formatDateForLinks(groupedByDate[dateKey].date);
    profileContentArea.appendChild(dateHeader);

    // Голосовые сообщения этой даты
    const dateGroup = document.createElement("div");
    dateGroup.className = "profile-voice-date-group";
    
    groupedByDate[dateKey].items.forEach((voice, itemIndex) => {
      const voiceItem = createVoiceItemElement(voice);
      dateGroup.appendChild(voiceItem);
    });
    
    profileContentArea.appendChild(dateGroup);
  });
}

/**
 * Форматирует размер файла
 */
function formatFileSize(bytes) {
  if (bytes === 0) return "0 Б";
  const k = 1024;
  const sizes = ["Б", "КБ", "МБ", "ГБ"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
}

/**
 * Форматирует дату для отображения в ссылках/файлах
 */
function formatDateForLinks(date) {
  const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 
                  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const day = date.getDate();
  const month = months[date.getMonth()];
  return `${day} ${month}`;
}

/**
 * Закрывает профиль
 */
function closeProfileModal() {
  if (!profileSection) return;
  profileSection.classList.add("hidden");
  // Убираем класс с app для восстановления размера чата
  const app = document.querySelector('.app');
  if (app) {
    app.classList.remove('profile-open');
  }
  // Очищаем ID группы при закрытии профиля
  window.currentGroupId = null;
}

// Обработчики для профиля
if (profileBackBtn) {
  profileBackBtn.addEventListener("click", closeProfileModal);
}

// Обработчики для вкладок медиа
if (profileMediaTabs && profileMediaTabs.length > 0) {
  profileMediaTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      // Убираем активный класс у всех вкладок
      profileMediaTabs.forEach(t => t.classList.remove("active"));
      // Добавляем активный класс к выбранной вкладке
      tab.classList.add("active");
      
      // Загружаем соответствующий контент
      const tabType = tab.dataset.tab;
      
      // Проверяем, открыта ли группа
      if (window.currentGroupId) {
        // Загружаем контент для группы
        loadGroupProfileContent(tabType, window.currentGroupId);
      } else {
        // Загружаем контент для обычного профиля
        const userEmail = window.CURRENT_USER_EMAIL;
        loadProfileContent(tabType, userEmail);
      }
    });
  });
}

// Закрытие профиля по Escape
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && profileSection && !profileSection.classList.contains("hidden")) {
    closeProfileModal();
  }
});

// Обработчик клика на аватар в хедере чата
if (avatarContainer) {
  avatarContainer.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!activeChatId) return;

    const chatButton = document.querySelector(
      `.chat-list-item-btn[data-chat-id="${activeChatId}"]`
    );
    
    if (chatButton) {
      const interlocutorEmail = chatButton.dataset.interlocutorEmail;
      if (interlocutorEmail) {
        openProfileModal(interlocutorEmail);
      }
    }
  });
}

// Обработчики кнопок действий в профиле
if (profileMessageBtn) {
  profileMessageBtn.addEventListener("click", () => {
    closeProfileModal();
    // Фокус на поле ввода сообщения
    if (messageInput) {
      messageInput.focus();
    }
  });
}

if (profileCallBtn) {
  profileCallBtn.addEventListener("click", () => {
    // Здесь можно добавить логику звонка
    console.log("Инициация звонка");
    // closeProfileModal();
  });
}

// === Загрузка черновиков для всех чатов при инициализации ===
function loadAllDrafts() {
  if (!chatListUl) return;
  const chatButtons = chatListUl.querySelectorAll(".chat-list-item-btn");
  chatButtons.forEach((btn) => {
    const chatId = btn.dataset.chatId;
    if (chatId) {
      const draft = loadDraft(chatId);
      if (draft) {
        updateChatListDraft(chatId, draft);
      }
    }
  });
}


// Экспортируем функции в window для использования в других модулях
window.loadChat = loadChat;
window.renderMessage = renderMessage;
window.openProfileModal = openProfileModal;

// === ФУНКЦИЯ: синхронизировать UI с URL (как в Telegram) ===
// ПРИНЦИП: URL = единственный источник правды
// - / = пустое состояние (нет открытого чата)
// - /имя = открыть чат (создать если не существует)
// - При перезагрузке остаемся в том же чате (из URL)
let isSyncingLocation = false; // Флаг для предотвращения повторных вызовов
async function syncUIWithLocation() {
  // Предотвращаем повторные вызовы
  if (isSyncingLocation) {
    console.log("[Telegram Logic] syncUIWithLocation уже выполняется, пропускаем");
    return;
  }
  
  isSyncingLocation = true;
  
  // Сохраняем текущий путь в начале функции для использования в конце
  const currentPath = window.location.pathname;
  
  try {
    // Получаем текущий путь из URL (единственный источник правды)
    // ВАЖНО: Берем slug из URL, а не из initialChatSlug (который может быть устаревшим)
    // Извлекаем slug из URL: /@username -> username, /username -> username
    let slug = "";
    if (currentPath !== "/") {
      slug = currentPath.startsWith("/@") ? currentPath.slice(2) : currentPath.slice(1);
    }
    // Если slug не найден в URL, используем initialChatSlug как fallback
    if (!slug && initialChatSlug) {
      slug = initialChatSlug.trim();
    }

    console.log("[Telegram Logic] Загрузка страницы, URL:", currentPath, "slug из URL:", slug);

  // === ШАГ 1: Если URL = / (без параметров) - показываем пустое состояние ===
  // НО: не закрываем чат, если он открыт по URL (может быть переход с /@username на /)
  if ((currentPath === "/" || (!slug && currentPath === "/")) && !isChatOpenedFromUrl) {
    console.log("[Telegram Logic] Показываем пустое состояние");
    // НО: НИКОГДА не закрываем чат, если он открыт по URL
    if (!isChatOpenedFromUrl || !activeChatId) {
      if (chatEmptyState) chatEmptyState.classList.remove("hidden");
      if (chatWindow) chatWindow.classList.add("hidden");
      activeChatId = null;
    } else {
      console.log("[Telegram Logic] БЛОКИРОВАНО: попытка закрыть чат в ШАГ 1, но чат открыт по URL");
    }
    // Устанавливаем пустой заголовок страницы для списка чатов
    document.title = "";
    document
      .querySelectorAll(".chat-list-item-btn")
      .forEach((b) => b.classList.remove("active"));
    // Убеждаемся, что URL правильный
    if (window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
    }
    return;
  }
  
  // Если чат открыт по URL, но URL изменился на / - это нормально, не закрываем чат
  if (currentPath === "/" && isChatOpenedFromUrl && activeChatId) {
    console.log("[Telegram Logic] Чат открыт по URL, URL изменился на /, но не закрываем чат");
    return;
  }

    // === ШАГ 2: Если есть slug в URL (/имя) - ОБЯЗАТЕЛЬНО открываем чат ===
    // Проверяем, что URL действительно содержит slug (не просто /)
    if (slug && currentPath !== "/" && slug.length > 0) {
    // ожидаем "@username", "username", или полный email "email@example.com"
    const raw = slug.startsWith("@") ? slug.slice(1) : slug;
    const target = raw.toLowerCase();
    // Проверяем, это email или username
    const isEmail = target.includes("@");

    if (target) {
      // Особый случай: /@favorit — это "Избранное"
      if (target === "favorit") {
        const favBtn = document.querySelector(
          '.chat-list-item-btn[data-is-favorite="true"]'
        );
        if (favBtn && favBtn.dataset.chatId) {
          const chatId = favBtn.dataset.chatId;
          console.log("[Telegram Logic] Открываем Избранное:", chatId);
          // Устанавливаем флаг, что чат открыт по URL
          isChatOpenedFromUrl = true;
          // Включаем защиту от закрытия чата
          protectChatFromClosing();
          
          document
            .querySelectorAll(".chat-list-item-btn")
            .forEach((b) => b.classList.remove("active"));
          favBtn.classList.add("active");
          setUnreadCount(chatId, 0);
          updateUrlForChat(favBtn);
          await loadChat(chatId);
          
          // КРИТИЧНО: Убеждаемся, что чат открыт и остается открытым
          // Делаем это несколько раз с небольшой задержкой, чтобы перекрыть любые другие обработчики
          for (let i = 0; i < 10; i++) {
            await new Promise(resolve => setTimeout(resolve, 150));
            if (chatWindow) {
              chatWindow.classList.remove("hidden");
              chatWindow.style.display = "";
              chatWindow.style.visibility = "visible";
              chatWindow.style.opacity = "1";
            }
            if (chatEmptyState) {
              chatEmptyState.classList.add("hidden");
              chatEmptyState.style.display = "none";
            }
            activeChatId = chatId;
            window.activeChatId = chatId;
          }
          
          console.log("[Telegram Logic] Избранное успешно открыто и остается открытым, activeChatId:", chatId, "URL:", window.location.pathname, "isChatOpenedFromUrl:", isChatOpenedFromUrl);
          // КРИТИЧНО: Завершаем функцию здесь, чтобы ничего не закрыло чат
          return;
        }
      }

      // ВАЖНО: Ждем загрузки списка чатов перед поиском
      // Проверяем, что список чатов загружен в DOM
      let attempts = 0;
      const maxAttempts = 10;
      let matchedBtn = null;
      
      while (!matchedBtn && attempts < maxAttempts) {
        // Ждем немного, если список еще не загружен
        if (attempts > 0) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        document
          .querySelectorAll(".chat-list-item-btn")
          .forEach((btn) => {
            if (matchedBtn) return;

            const u = (btn.dataset.interlocutorUsername || "").toLowerCase();
            // Поддерживаем ники с ведущим "@": @git и git считаем одинаковыми
            const uClean = u.startsWith("@") ? u.slice(1) : u;
            const e = (btn.dataset.interlocutorEmail || "").toLowerCase();
            const name = (btn.dataset.chatName || "").toLowerCase();

            const emailLocal =
              e && e.includes("@") ? e.split("@")[0].toLowerCase() : "";

            // Если это email, ищем точное совпадение по email
            if (isEmail) {
              if (e === target) {
                matchedBtn = btn;
              }
            } else {
              // Если это username, ищем по нику, локальной части email или имени
              if (
                (u && (u === target || uClean === target)) ||
                (emailLocal && emailLocal === target) ||
                (name && name === target)
              ) {
                matchedBtn = btn;
              }
            }
          });
        
        attempts++;
        if (matchedBtn) {
          console.log(`[Telegram Logic] Чат найден после ${attempts} попыток`);
          break;
        }
      }
      
      if (!matchedBtn && attempts >= maxAttempts) {
        console.warn("[Telegram Logic] Список чатов не загружен, чат не найден после", maxAttempts, "попыток");
      }

      if (matchedBtn) {
        const chatId = matchedBtn.dataset.chatId;
        if (chatId) {
          console.log("[Telegram Logic] Чат найден, открываем:", chatId);
          // Устанавливаем флаг, что чат открыт по URL
          isChatOpenedFromUrl = true;
          
          // снимаем выделение
          document
            .querySelectorAll(".chat-list-item-btn")
            .forEach((b) => b.classList.remove("active"));
          matchedBtn.classList.add("active");

          setUnreadCount(chatId, 0);
          updateUrlForChat(matchedBtn); // нормализуем URL
          await loadChat(chatId);
          
          // КРИТИЧНО: Убеждаемся, что чат открыт и остается открытым
          // Делаем это несколько раз с небольшой задержкой, чтобы перекрыть любые другие обработчики
          for (let i = 0; i < 10; i++) {
            await new Promise(resolve => setTimeout(resolve, 150));
            if (chatWindow) {
              chatWindow.classList.remove("hidden");
              chatWindow.style.display = "";
              chatWindow.style.visibility = "visible";
              chatWindow.style.opacity = "1";
            }
            if (chatEmptyState) {
              chatEmptyState.classList.add("hidden");
              chatEmptyState.style.display = "none";
            }
            activeChatId = chatId;
            window.activeChatId = chatId;
          }
          
          console.log("[Telegram Logic] Чат успешно открыт и остается открытым, activeChatId:", chatId, "URL:", window.location.pathname, "isChatOpenedFromUrl:", isChatOpenedFromUrl);
          // КРИТИЧНО: Завершаем функцию здесь, чтобы ничего не закрыло чат
          return;
        }
      }

      // Если чата ещё нет в списке, ОБЯЗАТЕЛЬНО создаем его и открываем переписку
      if (!matchedBtn && target) {
        console.log("[Telegram Logic] Чат не найден, создаем новый для:", target);
        const success = await tryStartChatFromSlug(target);
        if (success) {
          // Чат успешно создан и открыт, URL уже обновлен в startChatWithUser
          console.log("[Telegram Logic] Чат успешно создан и открыт, остаемся в переписке");
          // Устанавливаем флаг, что чат открыт по URL
          isChatOpenedFromUrl = true;
          // Включаем защиту от закрытия чата
          protectChatFromClosing();
          
          // ВАЖНО: Убеждаемся, что чат остается открытым
          // Делаем это несколько раз с небольшой задержкой
          for (let i = 0; i < 10; i++) {
            await new Promise(resolve => setTimeout(resolve, 150));
            if (chatWindow) {
              chatWindow.classList.remove("hidden");
              chatWindow.style.display = "";
              chatWindow.style.visibility = "visible";
              chatWindow.style.opacity = "1";
            }
            if (chatEmptyState) {
              chatEmptyState.classList.add("hidden");
              chatEmptyState.style.display = "none";
            }
            // Убеждаемся, что activeChatId установлен
            const currentChatBtn = document.querySelector(".chat-list-item-btn.active");
            if (currentChatBtn && currentChatBtn.dataset.chatId) {
              activeChatId = currentChatBtn.dataset.chatId;
              window.activeChatId = activeChatId;
            }
          }
          console.log("[Telegram Logic] Чат полностью открыт и защищен, activeChatId:", activeChatId);
          // КРИТИЧНО: Завершаем функцию здесь, чтобы ничего не закрыло чат
          return;
        } else {
          // Если не удалось создать чат - показываем пустое состояние и убираем ссылку
          console.warn("[Telegram Logic] Не удалось создать чат, переходим на главную");
          window.history.replaceState(null, "", "/");
          // НО: НИКОГДА не закрываем чат, если он открыт по URL (хотя в этом случае чат не был создан)
          if (!isChatOpenedFromUrl || !activeChatId) {
            if (chatEmptyState) chatEmptyState.classList.remove("hidden");
            if (chatWindow) chatWindow.classList.add("hidden");
            activeChatId = null;
          }
          // Устанавливаем пустой заголовок страницы для списка чатов
          document.title = "";
          return;
        }
      }
    }
    // Если slug есть, но target пустой - некорректный URL, показываем пустое состояние
    if (!target && slug) {
      console.warn("[Telegram Logic] Некорректный slug:", slug);
      window.history.replaceState(null, "", "/");
      // НО: НИКОГДА не закрываем чат, если он открыт по URL
      if (!isChatOpenedFromUrl || !activeChatId) {
        if (chatEmptyState) chatEmptyState.classList.remove("hidden");
        if (chatWindow) chatWindow.classList.add("hidden");
        activeChatId = null;
      } else {
        console.log("[Telegram Logic] БЛОКИРОВАНО: попытка закрыть чат из-за некорректного slug, но чат открыт по URL");
      }
      // Устанавливаем пустой заголовок страницы для списка чатов
      document.title = "";
      return;
    }
  }

  // === ШАГ 3: Если дошли сюда и URL не / - это ошибка, показываем пустое состояние ===
  // ВАЖНО: Проверяем, что чат не был открыт по URL (чтобы не закрыть его)
  if (isChatOpenedFromUrl && activeChatId && chatWindow && !chatWindow.classList.contains("hidden")) {
    console.log("[Telegram Logic] Чат открыт по URL, не закрываем его. activeChatId:", activeChatId, "URL:", currentPath);
    return;
  }
  
  // Только если чат не открыт по URL и URL не / - показываем пустое состояние
  if (currentPath !== "/" && !isChatOpenedFromUrl) {
    console.warn("[Telegram Logic] Неожиданное состояние, показываем пустое состояние. URL:", currentPath);
    window.history.replaceState(null, "", "/");
    if (chatEmptyState) chatEmptyState.classList.remove("hidden");
    // НИКОГДА не закрываем чат, если он открыт по URL
    if (!isChatOpenedFromUrl || !activeChatId) {
      if (chatWindow) chatWindow.classList.add("hidden");
      activeChatId = null;
      isChatOpenedFromUrl = false;
      isProtectionActive = false; // Отключаем защиту
      if (protectionInterval) {
        clearInterval(protectionInterval);
        protectionInterval = null;
      }
      if (protectionObserver) {
        protectionObserver.disconnect();
        protectionObserver = null;
      }
      // Устанавливаем пустой заголовок страницы для списка чатов
      document.title = "";
    } else {
      console.log("[Telegram Logic] БЛОКИРОВАНО: попытка закрыть чат в syncUIWithLocation, но чат открыт по URL");
    }
    document
      .querySelectorAll(".chat-list-item-btn")
      .forEach((b) => b.classList.remove("active"));
  }
  } finally {
    // Снимаем флаг после завершения
    isSyncingLocation = false;
  }
}

/**
 * Пытается по слагу (username/email без домена) найти пользователя
 * и автоматически создать/открыть приватный чат с ним.
 * Использует уже существующие эндпоинты:
 *   - GET /api/users/search?query=...
 *   - POST /start_chat (startChatWithUser)
 * @param {string} targetSlugLower lowercased slug (username или часть email)
 */
async function tryStartChatFromSlug(targetSlugLower) {
  try {
    const query = encodeURIComponent(targetSlugLower);
    const resp = await fetch(
      `${API_BASE_URL}/api/users/search?query=${query}`,
      {
        method: "GET",
        credentials: "include",
      }
    );

    if (!resp.ok) {
      console.warn("Не удалось найти пользователя по слагу:", targetSlugLower);
      return false;
    }

    const data = await resp.json();
    const users = data.users || [];
    if (!users.length) {
      console.warn("Пользователь не найден:", targetSlugLower);
      return false;
    }

    // Берём первого подходящего пользователя
    const user = users[0];
    const email = user.email;
    const username = user.username || "";
    const title = user.full_name || username || email;

    if (!email) {
      console.warn("У пользователя нет email");
      return false;
    }

    // Создаем чат и открываем переписку
    await startChatWithUser(email, title, username);
    return true;
  } catch (e) {
    console.error("Ошибка при автоматическом создании чата по слагу:", e);
    return false;
  }
}

window.addEventListener("load", async () => {
  // Загружаем черновики для всех чатов
  loadAllDrafts();
  
  // === Инициализация переключения вкладок (SOLID: Dependency Inversion) ===
  const switchTab = initTabSwitching();

  // === ШАГ 1: Подключаемся к WebSocket ОДИН РАЗ ===
  connectWebSocket(currentUserEmail);

  // === ШАГ 2: Восстанавливаем последний чат (если был) ===
  // Теперь ждем завершения, чтобы чат успел открыться
  await syncUIWithLocation();
  
  // ВАЖНО: Если чат открыт по URL, включаем ПОЛНУЮ защиту
  // Это защита от других обработчиков, которые могут закрыть чат
  if (isChatOpenedFromUrl && activeChatId) {
    console.log("[Telegram Logic] Чат открыт по URL, включаем ПОЛНУЮ защиту. activeChatId:", activeChatId);
    protectChatFromClosing();
  }

  // === Инициализация панели эмодзи ===
  initEmojiPicker();

  // === Инициализация обработчиков вложений ===
  initAttachmentHandlers();

  // === Инициализация поиска по чату ===
  if (chatSearchBtn && chatSearchWrapper && chatSearchInput) {
    chatSearchBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const isOpen = !chatSearchWrapper.classList.contains("hidden");
      if (isOpen) {
        closeChatSearch();
      } else {
        openChatSearch();
      }
    });

    chatSearchInput.addEventListener("input", (e) => {
      const raw = e.target.value;
      if (chatSearchClearBtn) chatSearchClearBtn.classList.remove("hidden");
      updateChatSearchResults(raw);
    });

    chatSearchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        if (e.shiftKey) {
          moveChatSearchPrev();
        } else {
          moveChatSearchNext();
        }
        e.preventDefault();
      } else if (e.key === "Escape") {
        closeChatSearch();
      }
    });

    if (chatSearchClearBtn) {
      chatSearchClearBtn.addEventListener("click", () => {
        closeChatSearch();
      });
    }

    if (chatSearchPrevBtn) {
      chatSearchPrevBtn.addEventListener("click", () => {
        moveChatSearchPrev();
      });
    }

    if (chatSearchNextBtn) {
      chatSearchNextBtn.addEventListener("click", () => {
        moveChatSearchNext();
      });
    }
  }

  // === Инициализация вкладок: по умолчанию показываем чаты ===
  if (switchTab) {
    switchTab("chats");
  }

  // === Инициализация фильтрации: применяем фильтр, если в поле поиска уже есть значение ===
  if (searchInput && searchInput.value.trim()) {
    filterChatList(searchInput.value);
    // Показываем кнопку очистки, если есть текст
    if (searchClearBtn) {
      searchClearBtn.classList.remove("hidden");
    }
  }
});

// === Обработчик сброса активного чата при переключении вкладок ===
window.addEventListener("resetActiveChat", () => {
  // НО: НИКОГДА не закрываем чат, если он открыт по URL
  if (!isChatOpenedFromUrl || !activeChatId) {
    activeChatId = null;
    chatMessages.innerHTML = "";
  } else {
    console.log("[Telegram Logic] БЛОКИРОВАНО: попытка сбросить чат при переключении вкладок, но чат открыт по URL");
  }
  renderedMessageIds.clear();

  // Сбрасываем статус "Печатает..." если он был активен
  if (
    currentChatStatus &&
    currentChatStatus.classList.contains("typing-status")
  ) {
    currentChatStatus.textContent =
      currentChatStatus.dataset.originalText || "";
    currentChatStatus.classList.remove("typing-status");
  }
});

// === Обработчик установки флага показа пустого состояния ===
window.addEventListener("setShouldShowEmptyState", () => {
  shouldShowEmptyState = true;
});

// ====================================
// === ЭМОДЗИ ФУНКЦИОНАЛ ===
// ====================================

const emojiCategories = {
  smileys: [
    "😀",
    "😃",
    "😄",
    "😁",
    "😆",
    "😅",
    "😂",
    "🤣",
    "😊",
    "😇",
    "🙂",
    "🙃",
    "😉",
    "😌",
    "😍",
    "🥰",
    "😘",
    "😗",
    "😙",
    "😚",
    "😋",
    "😛",
    "😝",
    "😜",
    "🤪",
    "🤨",
    "🧐",
    "🤓",
    "😎",
    "🤩",
    "🥳",
  ],
  animals: [
    "🐶",
    "🐱",
    "🐭",
    "🐹",
    "🐰",
    "🦊",
    "🐻",
    "🐼",
    "🐨",
    "🐯",
    "🦁",
    "🐮",
    "🐷",
    "🐽",
    "🐸",
    "🐵",
    "🙈",
    "🙉",
    "🙊",
    "🐒",
    "🐔",
    "🐧",
    "🐦",
    "🐤",
    "🐣",
    "🐥",
    "🦆",
    "🦅",
    "🦉",
    "🦇",
  ],
  food: [
    "🍎",
    "🍐",
    "🍊",
    "🍋",
    "🍌",
    "🍉",
    "🍇",
    "🍓",
    "🫐",
    "🍈",
    "🍒",
    "🍑",
    "🥭",
    "🍍",
    "🥥",
    "🥝",
    "🍅",
    "🍆",
    "🥑",
    "🥦",
    "🥬",
    "🥒",
    "🌶",
    "🫑",
    "🌽",
    "🥕",
    "🫒",
    "🧄",
    "🧅",
    "🥔",
  ],
  travel: [
    "🚗",
    "🚕",
    "🚙",
    "🚌",
    "🚎",
    "🏎",
    "🚓",
    "🚑",
    "🚒",
    "🚐",
    "🛻",
    "🚚",
    "🚛",
    "🚜",
    "🏍",
    "🛵",
    "🚲",
    "🛴",
    "🛹",
    "🛼",
    "🚁",
    "✈️",
    "🛩",
    "🛫",
    "🛬",
    "🪂",
    "💺",
    "🚀",
    "🛸",
    "🚉",
  ],
  objects: [
    "💡",
    "🔦",
    "🕯",
    "🪔",
    "📔",
    "📕",
    "📖",
    "📗",
    "📘",
    "📙",
    "📚",
    "📓",
    "📒",
    "📃",
    "📜",
    "📄",
    "📰",
    "🗞",
    "📑",
    "🔖",
    "🏷",
    "💰",
    "🪙",
    "💴",
    "💵",
    "💶",
    "💷",
    "💸",
    "🪙",
    "💳",
  ],
  symbols: [
    "❤️",
    "🧡",
    "💛",
    "💚",
    "💙",
    "💜",
    "🖤",
    "🤍",
    "🤎",
    "💔",
    "❣️",
    "💕",
    "💞",
    "💓",
    "💗",
    "💖",
    "💘",
    "💝",
    "💟",
    "☮️",
    "✝️",
    "☪️",
    "🕉",
    "☸️",
    "✡️",
    "🔯",
    "🕎",
    "☯️",
    "☦️",
    "🛐",
  ],
};

// Инициализация панели эмодзи
function initEmojiPicker() {
  const emojiPicker = document.getElementById("emojiPicker");
  const emojiContainer = document.getElementById("emojiContainer");
  const smileyIcon = document.getElementById("smileyIcon");
  const messageInput = document.getElementById("messageInput");

  // Загрузка эмодзи по категориям
  function loadEmojis(category = "smileys") {
    emojiContainer.innerHTML = "";
    const emojis = emojiCategories[category] || [];

    emojis.forEach((emoji) => {
      const emojiBtn = document.createElement("button");
      emojiBtn.type = "button";
      emojiBtn.className = "emoji-btn";
      emojiBtn.textContent = emoji;
      emojiBtn.addEventListener("click", () => {
        insertEmoji(emoji);
      });
      emojiContainer.appendChild(emojiBtn);
    });
  }

  // Вставка эмодзи в поле ввода
  function insertEmoji(emoji) {
    const start = messageInput.selectionStart;
    const end = messageInput.selectionEnd;
    const text = messageInput.value;
    const newText = text.substring(0, start) + emoji + text.substring(end);

    messageInput.value = newText;
    messageInput.focus();
    messageInput.setSelectionRange(start + emoji.length, start + emoji.length);

    // Обновляем состояние кнопок
    updateInputState();

    // Отправляем событие печати
    sendTypingEvent();
  }

  // Переключение категорий эмодзи
  document.querySelectorAll(".emoji-category-btn").forEach((btn) => {
    btn.addEventListener("click", function () {
      document
        .querySelectorAll(".emoji-category-btn")
        .forEach((b) => b.classList.remove("active"));
      this.classList.add("active");
      loadEmojis(this.dataset.category);
    });
  });

  // Открытие/закрытие панели эмодзи
  smileyIcon.addEventListener("click", function (e) {
    e.stopPropagation();
    const isHidden = emojiPicker.classList.contains("hidden");

    // Закрываем меню вложений если открыто
    if (!attachmentMenu.classList.contains("hidden")) {
      attachmentMenu.classList.add("hidden");
    }

    // Переключаем панель эмодзи
    emojiPicker.classList.toggle("hidden");

    if (!isHidden) {
      // Если открывали панель, загружаем эмодзи
      loadEmojis();
    }

    // Обновляем состояние кнопок
    updateInputState();
  });

  // Закрытие панели эмодзи при клике вне ее
  document.addEventListener("click", function (e) {
    if (!emojiPicker.contains(e.target) && e.target !== smileyIcon) {
      emojiPicker.classList.add("hidden");
      updateInputState();
    }
  });

  // Закрытие панели эмодзи при отправке сообщения
  messageForm.addEventListener("submit", function () {
    emojiPicker.classList.add("hidden");
    updateInputState();
  });

  // Загружаем эмодзи по умолчанию при первом открытии
  loadEmojis();
}

// Функция для обновления состояния поля ввода и кнопок
function updateInputState() {
  const messageInput = document.getElementById("messageInput");
  const micIcon = document.getElementById("micIcon");
  const attachmentIcon = document.getElementById("attachmentIcon");
  const sendButton = document.getElementById("sendButton");
  const emojiPicker = document.getElementById("emojiPicker");

  const hasText = messageInput.value.trim() !== "";
  const emojiOpen = !emojiPicker.classList.contains("hidden");

  if (hasText || emojiOpen) {
    attachmentIcon.classList.add("hidden");
    sendButton.classList.remove("hidden");
    if (micIcon) micIcon.classList.add("hidden");
  } else {
    attachmentIcon.classList.remove("hidden");
    sendButton.classList.add("hidden");
    if (micIcon) micIcon.classList.remove("hidden");
  }
}

// ===================================
// === ФУНКЦИЯ ФИЛЬТРАЦИИ ЧАТОВ ===
// ===================================
function filterChatList(query) {
  if (!chatListUl) return;
  const filter = (query || "").trim().toLowerCase();

  // Получаем все элементы списка чатов (<li>)
  const chatListItems = chatListUl.querySelectorAll("li");
  let hasVisibleChats = false;

  chatListItems.forEach((li) => {
    // Пропускаем служебные элементы (заголовки, разделители, результаты поиска)
    if (
      li.classList.contains("search-results-header") ||
      li.classList.contains("search-result-item-list") ||
      li.classList.contains("sidebar-divider") ||
      li.classList.contains("no-results-message")
    ) {
      return; // Не фильтруем служебные элементы
    }

    // Ищем кнопку чата внутри <li>
    const chatButton = li.querySelector(".chat-list-item-btn");
    if (!chatButton) {
      return; // Пропускаем элементы без кнопки чата
    }

    // Ищем название чата (используем .chat-name, как в HTML)
    const chatNameElement = chatButton.querySelector(".chat-name");
    const chatName = chatNameElement
      ? chatNameElement.textContent.trim().toLowerCase()
      : "";

    // Также проверяем data-атрибут chat-name для надежности
    const chatNameFromData = chatButton.dataset.chatName
      ? chatButton.dataset.chatName.trim().toLowerCase()
      : "";

    // Используем название из элемента или из data-атрибута
    const titleToSearch = chatName || chatNameFromData;

    // Также ищем по последнему сообщению для более точного поиска
    const lastMessageElement = chatButton.querySelector(".last-message");
    const lastMessage = lastMessageElement
      ? lastMessageElement.textContent.trim().toLowerCase()
      : "";

    // Проверяем совпадение по названию чата ИЛИ по последнему сообщению
    const matchesTitle = filter === "" || titleToSearch.includes(filter);
    const matchesMessage =
      filter === "" || (lastMessage && lastMessage.includes(filter));
    const isVisible = matchesTitle || matchesMessage;

    if (isVisible) {
      li.classList.remove("hidden");
      li.style.display = ""; // Убираем inline стили, если были
      hasVisibleChats = true;
    } else {
      li.classList.add("hidden");
      li.style.display = "none"; // Дополнительно скрываем через display
    }
  });

  // Показываем/скрываем кнопку очистки
  if (searchClearBtn) {
    searchClearBtn.classList.toggle("hidden", filter === "");
  }
}

// ===================================
// === ОБРАБОТЧИКИ СОБЫТИЙ ДЛЯ ПОИСКА ===
// ===================================

// Получаем форму поиска
const searchForm = document.getElementById("searchForm");

if (searchForm) {
  // Предотвращаем отправку формы (перезагрузку страницы)
  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    // Мгновенный поиск уже работает через событие 'input'
    // Но если пользователь нажал Enter, тоже фильтруем
    if (searchInput) {
      filterChatList(searchInput.value);
    }
  });
}

if (searchInput) {
  // 1. МГНОВЕННЫЙ ПОИСК по мере ввода (событие 'input')
  searchInput.addEventListener("input", (e) => {
    const query = e.target.value;
    const trimmedQuery = query.trim();

    // Проверяем, какая вкладка активна
    const botsButton = document.getElementById("botsButton");
    const isBotsTab = botsButton && botsButton.classList.contains("active");

    if (trimmedQuery.length === 0) {
      // Если поле пустое, показываем основной список и скрываем результаты поиска пользователей
      if (userSearchResultsUl) {
        userSearchResultsUl.style.display = "none";
        userSearchResultsUl.innerHTML = "";
      }
      if (chatListUl) {
        chatListUl.style.display = "block";
      }
      
      if (isBotsTab) {
        // Во вкладке "Боты" перезагружаем список ботов без фильтра
        if (window.loadBotsList) {
          window.loadBotsList("");
        }
      } else {
        // В обычных чатах фильтруем список
        filterChatList(""); // Сброс фильтра чатов
      }
    } else {
      if (isBotsTab) {
        // Во вкладке "Боты" ищем только ботов
        if (window.loadBotsList) {
          window.loadBotsList(query);
        }
        // Скрываем результаты поиска пользователей
        if (userSearchResultsUl) {
          userSearchResultsUl.style.display = "none";
          userSearchResultsUl.innerHTML = "";
        }
      } else {
        // В обычных чатах фильтруем список и ищем пользователей
        filterChatList(query);
        // Параллельно ищем пользователей на бэкенде
        searchUsers(query);
      }
    }
  });
}

if (searchClearBtn) {
  // 2. ОЧИСТКА ПОЛЯ ПОИСКА (при клике на крестик)
  searchClearBtn.addEventListener("click", () => {
    if (searchInput) {
      searchInput.value = "";
      searchInput.focus();
      filterChatList(""); // Сброс фильтра
    }
    // Также прячем результаты поиска пользователей и показываем список чатов
    if (userSearchResultsUl) {
      userSearchResultsUl.style.display = "none";
      userSearchResultsUl.innerHTML = "";
    }
    if (chatListUl) {
      chatListUl.style.display = "block";
    }
  });
}

/**
 * Рендерит список чатов.
 * @param {Array<Object>} chats - Список объектов чатов.
 * ПРИМЕЧАНИЕ: Эта функция не используется для начального рендеринга.
 * Начальный рендеринг идет через Jinja шаблон в HTML.
 */
function renderChatList(chats) {
  // Функция оставлена для совместимости, но не используется
  // Чаты рендерятся через Jinja шаблон в chats.html
  return;
}

async function searchUsers(query) {
  const trimmedQuery = query.trim();
  if (trimmedQuery.length < 1) {
    if (userSearchResultsUl) {
      userSearchResultsUl.innerHTML = "";
      userSearchResultsUl.style.display = "none";
    }
    chatListUl.style.display = "block";
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/users/search?query=${encodeURIComponent(
        trimmedQuery
      )}`
    );
    if (!response.ok) {
      throw new Error("Ошибка поиска пользователей");
    }
    const data = await response.json();
    const users = Array.isArray(data) ? data : data.users || [];
    renderUserSearchResults(users);
  } catch (error) {
    console.error("Ошибка при поиске пользователей:", error);
    if (userSearchResultsUl) {
      userSearchResultsUl.innerHTML = "";
    }
  }
}

/**
 * Рендерит результаты поиска пользователей с кнопкой "Начать чат".
 * @param {Array<Object>} users - Список найденных объектов пользователей.
 */
function renderUserSearchResults(users) {
  if (!userSearchResultsUl) return;

  userSearchResultsUl.innerHTML = "";

  // Скрываем обычный список чатов и показываем результаты поиска
  chatListUl.style.display = "none";
  userSearchResultsUl.style.display = "block";

  // === ДОБАВЛЯЕМ "ИЗБРАННОЕ" В РЕЗУЛЬТАТЫ ПОИСКА, ЕСЛИ СОВПАДАЕТ ЗАПРОС ===
  try {
    const currentQuery = (searchInput && searchInput.value) || "";
    const q = currentQuery.trim().toLowerCase();
    if (q && ("избран".includes(q) || q.includes("избран") || q === "favorit")) {
      const favBtn = document.querySelector(
        '.chat-list-item-btn[data-is-favorite="true"]'
      );
      if (favBtn) {
        const favLi = document.createElement("li");
        favLi.classList.add("search-result-item-list");
        favLi.innerHTML = `
          <button type="button" class="chat-list-item-btn search-result-chat-btn" data-favorite-shortcut="true">
            <img src="/images/avatars/favorit.png" alt="Избранное" />
            <div class="chat-info">
              <div class="chat-name">Избранное</div>
              <div class="last-message">Личные заметки</div>
            </div>
          </button>
        `;
        const btn = favLi.querySelector("button");
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const chatId = favBtn.dataset.chatId;
          if (!chatId) return;
          // Скрываем результаты поиска и показываем список чатов
          if (userSearchResultsUl) {
            userSearchResultsUl.style.display = "none";
            userSearchResultsUl.innerHTML = "";
          }
          if (chatListUl) {
            chatListUl.style.display = "block";
          }
          // Активируем фаворит в списке и открываем чат
          document
            .querySelectorAll(".chat-list-item-btn")
            .forEach((b) => b.classList.remove("active"));
          favBtn.classList.add("active");
          setUnreadCount(chatId, 0);
          updateUrlForChat(favBtn);
          loadChat(chatId);
        });
        userSearchResultsUl.appendChild(favLi);
      }
    }
  } catch (e) {
    console.warn("Не удалось добавить Избранное в результаты поиска:", e);
  }

  if (users.length === 0 && !userSearchResultsUl.children.length) {
    userSearchResultsUl.innerHTML =
      '<li class="chat-item">Нет результатов поиска.</li>';
    return;
  }

  users.forEach((user) => {
    const safeEmail = user.email || "";
    const title =
      user.full_name ||
      user.username ||
      safeEmail.split("@")[0] ||
      "Пользователь";

    const avatarSrc = user.profile_picture || "/images/юзер.svg";

    const listItem = document.createElement("li");
    listItem.classList.add("search-result-item-list");
    listItem.dataset.userId = safeEmail; // Используем email как уникальный ID для поиска

    listItem.innerHTML = `
      <button type="button" class="chat-list-item-btn search-result-chat-btn">
        <img src="${avatarSrc}" alt="Avatar" />
        <div class="chat-info">
          <div class="chat-name">${title}</div>
          <div class="last-message">${safeEmail}</div>
        </div>
        <span class="chat-timestamp">
          <button class="start-chat-btn" type="button" title="Начать чат" aria-label="Начать чат">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 4v16M4 12h16" stroke-linecap="round"/>
            </svg>
          </button>
        </span>
      </button>
    `;

    // Обработчик кнопки "Начать чат"
    const startChatBtn = listItem.querySelector(".start-chat-btn");
    if (startChatBtn) {
      startChatBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        startChatWithUser(safeEmail, title, user.username || "");
      });
    }

    userSearchResultsUl.appendChild(listItem);
  });
}

/**
 * Стартует (или открывает существующий) приватный чат через backend /start_chat
 * и сразу переводит пользователя в окно этого чата.
 * Чат в базе создаётся, но сообщений ещё нет — пока пользователь не напишет первое.
 * @param {string} otherUserEmail
 * @param {string} title
 * @param {string} [otherUserUsername]
 */
async function startChatWithUser(otherUserEmail, title, otherUserUsername) {
  try {
    // 1. Прячем результаты поиска
    if (userSearchResultsUl) {
      userSearchResultsUl.style.display = "none";
      userSearchResultsUl.innerHTML = "";
    }

    // 2. Запрашиваем /start_chat, чтобы получить или создать чат
    const fd = new FormData();
    fd.append("target_email", otherUserEmail);

    const resp = await fetch(`${API_BASE_URL}/start_chat`, {
      method: "POST",
      body: fd,
    });

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.detail || "Не удалось начать чат");
    }

    const data = await resp.json();
    const chatId = data.chat_id;
    if (!chatId) {
      throw new Error("Сервер не вернул chat_id");
    }

    // 3. Пытаемся найти существующий элемент чата в списке
    let chatBtn = document.querySelector(
      `.chat-list-item-btn[data-chat-id="${chatId}"]`
    );

    // Если его ещё нет в DOM (новый чат) — создаём простой элемент списка
    if (!chatBtn) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chat-list-item-btn";
      btn.dataset.chatId = chatId;
      btn.dataset.interlocutorEmail = otherUserEmail;
      btn.dataset.interlocutorUsername = otherUserUsername || "";
      btn.dataset.chatName = title;
      btn.dataset.avatarUrl = "/images/юзер.svg";
      btn.dataset.isGroupChat = "false";
      btn.dataset.isBlocked = "false";
      btn.dataset.lastTimestamp = new Date().toISOString();
      btn.dataset.lastSenderEmail = "";
      btn.dataset.isOnline = "false";
      btn.dataset.lastSeen = "";

      btn.innerHTML = `
        <img src="/images/юзер.svg" alt="Chat Avatar" />
        <div class="chat-info">
          <div class="chat-name">${title}</div>
          <div class="last-message" data-chat-id="${chatId}" data-original-text="Нет сообщений">
            Нет сообщений
          </div>
        </div>
        <span class="chat-timestamp">
          <span class="chat-list-ticks" data-chat-id="${chatId}"></span>
          <span class="chat-list-time"></span>
        </span>
      `;

      li.appendChild(btn);
      // Добавляем новый чат в начало списка
      chatListUl.prepend(li);
      chatBtn = btn;
    }

    // 4. Сбрасываем выделение и подсвечиваем новый/найденный чат
    document
      .querySelectorAll(".chat-list-item-btn")
      .forEach((b) => b.classList.remove("active"));
    chatBtn.classList.add("active");

    // 4.1. ОБЯЗАТЕЛЬНО обновляем URL на /@username (Telegram логика)
    // URL должен отражать текущий открытый чат
    updateUrlForChat(chatBtn);

    // 5. Сбрасываем поиск так же, как при нажатии на крестик
    if (searchInput) {
      searchInput.value = "";
    }
    if (searchClearBtn) {
      searchClearBtn.classList.add("hidden");
    }
    filterChatList("");
    if (chatListUl) {
      chatListUl.style.display = "block";
    }

    // 6. Открываем окно чата
    // Если чат открыт по URL, устанавливаем флаг перед загрузкой и включаем защиту
    if (isChatOpenedFromUrl) {
      console.log("[Telegram Logic] startChatWithUser: чат открыт по URL, сохраняем флаг и включаем защиту");
      protectChatFromClosing();
    }
    
    // loadChat уже показывает окно чата внутри себя, но убеждаемся еще раз
    await loadChat(chatId);
    
    // Дополнительная гарантия: показываем окно чата и скрываем пустое состояние
    // Если чат открыт по URL, делаем это несколько раз
    if (isChatOpenedFromUrl) {
      for (let i = 0; i < 10; i++) {
        await new Promise(resolve => setTimeout(resolve, 150));
        if (chatWindow) {
          chatWindow.classList.remove("hidden");
          chatWindow.style.display = "";
          chatWindow.style.visibility = "visible";
          chatWindow.style.opacity = "1";
        }
        if (chatEmptyState) {
          chatEmptyState.classList.add("hidden");
          chatEmptyState.style.display = "none";
        }
        activeChatId = chatId;
        window.activeChatId = chatId;
      }
    } else {
      if (chatWindow) chatWindow.classList.remove("hidden");
      if (chatEmptyState) chatEmptyState.classList.add("hidden");
    }
    if (messageInput) messageInput.focus();
  } catch (err) {
    console.error("Ошибка при старте чата:", err);
    alert(err.message || "Не удалось начать чат");
  }
}

// ===================================================================
// === ГРУППЫ =======================================================
// ===================================================================

const groupsSection = document.getElementById("groupsSection");
const groupsList = document.getElementById("groupsList");
const groupsEmpty = document.getElementById("groupsEmpty");
const openCreateGroupBtn = document.getElementById("openCreateGroupBtn");
const createGroupModal = document.getElementById("createGroupModal");
const createGroupCloseBtn = document.getElementById("createGroupCloseBtn");
const cancelCreateGroup = document.getElementById("cancelCreateGroup");
const createGroupForm = document.getElementById("createGroupForm");
const groupNameInput = document.getElementById("groupName");
const groupAvatarInput = document.getElementById("groupAvatarInput");
const groupAvatarPreview = document.getElementById("groupAvatarPreview");
const groupAvatarImg = document.getElementById("groupAvatarImg");
const groupAvatarChangeBtn = document.getElementById("groupAvatarChangeBtn");
const groupParticipantSearch = document.getElementById("groupParticipantSearch");
const groupParticipantsList = document.getElementById("groupParticipantsList");
const groupSelectedParticipants = document.getElementById("groupSelectedParticipants");
const createGroupError = document.getElementById("createGroupError");

let selectedParticipants = [];
let groupAvatarFile = null;

// Загрузка списка групп
async function loadGroups() {
  if (!groupsList) return;
  
  try {
    const response = await fetch("/api/groups", {
      credentials: 'include'
    });
    
    if (!response.ok) {
      throw new Error("Ошибка загрузки групп");
    }
    
    const data = await response.json();
    const groups = data.groups || [];
    
    groupsList.innerHTML = "";
    
    if (groups.length === 0) {
      if (groupsEmpty) {
        groupsEmpty.classList.remove("hidden");
      }
      return;
    }
    
    if (groupsEmpty) {
      groupsEmpty.classList.add("hidden");
    }
    
    groups.forEach(group => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chat-list-item-btn";
      btn.dataset.chatId = group.chat_id;
      btn.dataset.isGroup = "true";
      
      const participantText = group.participant_count === 1 
        ? "1 человек" 
        : `${group.participant_count} человека`;
      
      btn.innerHTML = `
        <img src="${group.group_avatar}" alt="${group.group_name}" />
        <div class="chat-info">
          <div class="chat-name">${group.group_name}</div>
          <div class="last-message">${group.last_message_content || "Нет сообщений"}</div>
        </div>
        <span class="chat-timestamp">
          <span class="chat-list-time">${formatTime(group.last_message_timestamp)}</span>
        </span>
        ${group.unread_count > 0 ? `<div class="unread-count">${group.unread_count}</div>` : ''}
      `;
      
      btn.addEventListener("click", () => {
        openGroupChat(group.chat_id);
      });
      
      li.appendChild(btn);
      groupsList.appendChild(li);
    });
  } catch (error) {
    console.error("Ошибка загрузки групп:", error);
  }
}

// Флаг для отслеживания инициализации обработчиков модального окна
let createGroupModalHandlersInitialized = false;

// Инициализация обработчиков для модального окна создания группы
function initCreateGroupModalHandlers() {
  if (createGroupModalHandlersInitialized) return;
  
  // Используем делегирование событий для всех кнопок модального окна
  document.addEventListener("click", (e) => {
    // Открытие модального окна
    if (e.target.closest("#openCreateGroupBtn")) {
      e.preventDefault();
      e.stopPropagation();
      const modal = document.getElementById("createGroupModal");
      if (modal) {
        modal.classList.remove("hidden");
        resetCreateGroupForm();
      }
    }
    
    // Закрытие модального окна
    if (e.target.closest("#createGroupCloseBtn") || e.target.closest("#cancelCreateGroup")) {
      e.preventDefault();
      e.stopPropagation();
      const modal = document.getElementById("createGroupModal");
      if (modal) {
        modal.classList.add("hidden");
      }
    }
  });
  
  createGroupModalHandlersInitialized = true;
}

// Сброс формы создания группы
function resetCreateGroupForm() {
  const groupNameInput = document.getElementById("groupName");
  const groupAvatarImg = document.getElementById("groupAvatarImg");
  const groupParticipantSearch = document.getElementById("groupParticipantSearch");
  const groupParticipantsList = document.getElementById("groupParticipantsList");
  const createGroupError = document.getElementById("createGroupError");
  
  if (groupNameInput) groupNameInput.value = "";
  if (groupAvatarImg) groupAvatarImg.src = "/images/юзер.svg";
  selectedParticipants = [];
  groupAvatarFile = null;
  updateSelectedParticipants();
  if (groupParticipantSearch) groupParticipantSearch.value = "";
  if (groupParticipantsList) groupParticipantsList.innerHTML = "";
  if (createGroupError) {
    createGroupError.classList.add("hidden");
    createGroupError.textContent = "";
  }
}

// Флаг для отслеживания инициализации обработчиков формы
let createGroupFormHandlersInitialized = false;

// Инициализация обработчиков для формы создания группы
function initCreateGroupFormHandlers() {
  if (createGroupFormHandlersInitialized) return;
  
  // Изменение аватара группы
  document.addEventListener("click", (e) => {
    if (e.target.closest("#groupAvatarChangeBtn")) {
      e.preventDefault();
      e.stopPropagation();
      const input = document.getElementById("groupAvatarInput");
      if (input) {
        input.click();
      }
    }
  });

  const groupAvatarInput = document.getElementById("groupAvatarInput");
  if (groupAvatarInput) {
    groupAvatarInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file && file.type.startsWith("image/")) {
        groupAvatarFile = file;
        const reader = new FileReader();
        reader.onload = (event) => {
          const img = document.getElementById("groupAvatarImg");
          if (img) {
            img.src = event.target.result;
          }
        };
        reader.readAsDataURL(file);
      }
    });
  }

  // Поиск участников
  const groupParticipantSearch = document.getElementById("groupParticipantSearch");
  if (groupParticipantSearch) {
    let searchTimeout;
    groupParticipantSearch.addEventListener("input", (e) => {
      const query = e.target.value.trim();
      
      clearTimeout(searchTimeout);
      if (query.length < 1) {
        const list = document.getElementById("groupParticipantsList");
        if (list) list.innerHTML = "";
        return;
      }
      
      searchTimeout = setTimeout(async () => {
        try {
          const response = await fetch(`/api/users/search?query=${encodeURIComponent(query)}`, {
            credentials: 'include'
          });
          
          if (!response.ok) {
            throw new Error("Ошибка поиска");
          }
          
          const data = await response.json();
          const users = Array.isArray(data) ? data : (data.users || []);
          
          renderParticipantSearchResults(users);
        } catch (error) {
          console.error("Ошибка поиска участников:", error);
        }
      }, 300);
    });
  }
  
  createGroupFormHandlersInitialized = true;
}

// Рендеринг результатов поиска участников
function renderParticipantSearchResults(users) {
  const groupParticipantsList = document.getElementById("groupParticipantsList");
  if (!groupParticipantsList) return;
  
  groupParticipantsList.innerHTML = "";
  
  users.forEach(user => {
    const email = user.email;
    if (email === currentUserEmail || selectedParticipants.includes(email)) {
      return; // Пропускаем текущего пользователя и уже выбранных
    }
    
    const li = document.createElement("li");
    li.className = "participant-search-item";
    li.dataset.email = email;
    const displayName = user.display_name || user.full_name || user.username || email;
    
    li.innerHTML = `
      <img src="${user.profile_picture || '/images/юзер.svg'}" alt="${displayName}" />
      <div class="participant-info">
        <div class="participant-name">${displayName}</div>
        <div class="participant-email">${email}</div>
      </div>
      <button type="button" class="add-participant-btn" data-email="${email}">+</button>
    `;
    
    groupParticipantsList.appendChild(li);
  });
}

// Делегирование событий для кнопок добавления участников
document.addEventListener("click", (e) => {
  if (e.target.closest(".add-participant-btn")) {
    e.preventDefault();
    e.stopPropagation();
    const btn = e.target.closest(".add-participant-btn");
    const email = btn.dataset.email;
    if (email && !selectedParticipants.includes(email)) {
      selectedParticipants.push(email);
      updateSelectedParticipants();
      const item = btn.closest(".participant-search-item");
      if (item) {
        item.remove();
      }
    }
  }
  
  // Удаление выбранного участника
  if (e.target.closest(".remove-participant-btn")) {
    e.preventDefault();
    e.stopPropagation();
    const btn = e.target.closest(".remove-participant-btn");
    const email = btn.dataset.email;
    if (email) {
      selectedParticipants = selectedParticipants.filter(e => e !== email);
      updateSelectedParticipants();
    }
  }
});

// Обновление списка выбранных участников
function updateSelectedParticipants() {
  const groupSelectedParticipants = document.getElementById("groupSelectedParticipants");
  if (!groupSelectedParticipants) return;
  
  groupSelectedParticipants.innerHTML = "";
  
  selectedParticipants.forEach(email => {
    const chip = document.createElement("div");
    chip.className = "selected-participant-chip";
    chip.innerHTML = `
      <span>${email}</span>
      <button type="button" class="remove-participant-btn" data-email="${email}">×</button>
    `;
    
    const removeBtn = chip.querySelector(".remove-participant-btn");
    removeBtn.addEventListener("click", () => {
      selectedParticipants = selectedParticipants.filter(e => e !== email);
      updateSelectedParticipants();
    });
    
    groupSelectedParticipants.appendChild(chip);
  });
}

// Флаг для отслеживания инициализации обработчика формы
let createGroupFormSubmitInitialized = false;

// Инициализация обработчика формы создания группы
function initCreateGroupFormSubmit() {
  if (createGroupFormSubmitInitialized) return;
  
  const createGroupForm = document.getElementById("createGroupForm");
  if (createGroupForm) {
    createGroupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      
      const groupNameInput = document.getElementById("groupName");
      const createGroupModal = document.getElementById("createGroupModal");
      const name = groupNameInput ? groupNameInput.value.trim() : "";
      
      if (!name) {
        showCreateGroupError("Введите название группы");
        return;
      }
      
      if (selectedParticipants.length === 0) {
        showCreateGroupError("Выберите хотя бы одного участника");
        return;
      }
      
      try {
        const formData = new FormData();
        formData.append("name", name);
        
        // Добавляем участников
        selectedParticipants.forEach(email => {
          formData.append("participant_emails", email);
        });
        
        // Добавляем аватар, если выбран
        if (groupAvatarFile) {
          formData.append("avatar_file", groupAvatarFile);
        }
        
        const response = await fetch("/api/groups/create", {
          method: "POST",
          credentials: 'include',
          body: formData
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.detail || "Ошибка создания группы");
        }
        
        const data = await response.json();
        
        // Закрываем модальное окно
        if (createGroupModal) {
          createGroupModal.classList.add("hidden");
        }
        
        // Перезагружаем список групп
        await loadGroups();
        
        // Открываем созданную группу в чате справа
        if (window.openGroupChat && typeof window.openGroupChat === 'function') {
          await openGroupChat(data.chat_id);
        }
        
      } catch (error) {
        console.error("Ошибка создания группы:", error);
        showCreateGroupError(error.message || "Не удалось создать группу");
      }
    });
    
    createGroupFormSubmitInitialized = true;
  }
}

function showCreateGroupError(message) {
  const createGroupError = document.getElementById("createGroupError");
  if (createGroupError) {
    createGroupError.textContent = message;
    createGroupError.classList.remove("hidden");
  }
}

// Открытие чата группы справа
async function openGroupChat(chatId) {
  const groupsChatWindow = document.getElementById("groupsChatWindow");
  const groupsChatEmptyState = document.getElementById("groupsChatEmptyState");
  const groupsChatMessages = document.getElementById("groupsChatMessages");
  const groupsCurrentChatTitle = document.getElementById("groupsCurrentChatTitle");
  const groupsCurrentChatAvatar = document.getElementById("groupsCurrentChatAvatar");
  const groupsCurrentChatStatus = document.getElementById("groupsCurrentChatStatus");
  
  if (!groupsChatWindow || !groupsChatMessages) {
    console.error("Элементы чата группы не найдены");
    return;
  }
  
  try {
    // Загружаем данные группы
    const response = await fetch(`/api/chat/${chatId}`, {
      credentials: 'include'
    });
    
    if (!response.ok) {
      throw new Error("Ошибка загрузки группы");
    }
    
    const chatData = await response.json();
    
    // Показываем окно чата, скрываем пустое состояние
    if (groupsChatWindow) {
      groupsChatWindow.classList.remove("hidden");
    }
    if (groupsChatEmptyState) {
      groupsChatEmptyState.classList.add("hidden");
    }
    
    // Устанавливаем заголовок и аватар
    if (groupsCurrentChatTitle) {
      groupsCurrentChatTitle.textContent = chatData.group_name || chatData.chat_title || "Группа";
    }
    if (groupsCurrentChatAvatar) {
      groupsCurrentChatAvatar.src = chatData.group_avatar || chatData.chat_avatar || "/images/юзер.svg";
    }
    if (groupsCurrentChatStatus) {
      const participantCount = chatData.participant_count || 0;
      groupsCurrentChatStatus.textContent = participantCount > 0 
        ? `Онлайн ${participantCount} ${participantCount === 1 ? 'человек' : 'человека'}` 
        : "Группа";
    }
    
    // Загружаем сообщения
    groupsChatMessages.innerHTML = "";
    
    if (chatData.messages && Array.isArray(chatData.messages)) {
      chatData.messages.forEach(msg => {
        if (window.renderMessage && typeof window.renderMessage === 'function') {
          window.renderMessage(msg, false, groupsChatMessages);
        } else {
          // Простой рендеринг сообщения
          const msgDiv = document.createElement("div");
          const isMine = msg.sender_id === window.CURRENT_USER_EMAIL || msg.sender_email === window.CURRENT_USER_EMAIL;
          msgDiv.className = `message-row ${isMine ? 'outgoing' : 'incoming'}`;
          const bubble = document.createElement("div");
          bubble.className = `message ${isMine ? 'outgoing' : 'incoming'}`;
          bubble.dataset.messageId = msg._id || msg.id;
          
          const senderName = msg.sender_name || msg.sender_display_name || "";
          const messageContent = msg.content || "";
          
          bubble.innerHTML = `
            <div class="message-content">${messageContent.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
            <div class="message-meta">
              <span class="message-timestamp">${new Date(msg.timestamp || msg.created_at).toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'})}</span>
            </div>
          `;
          msgDiv.appendChild(bubble);
          groupsChatMessages.appendChild(msgDiv);
        }
      });
    }
    
    // Прокручиваем вниз
    groupsChatMessages.scrollTo({ top: groupsChatMessages.scrollHeight, behavior: "auto" });
    
    // Устанавливаем активную группу
    document.querySelectorAll("#groupsList .chat-list-item-btn").forEach(btn => {
      btn.classList.remove("active");
    });
    const activeBtn = document.querySelector(`#groupsList .chat-list-item-btn[data-chat-id="${chatId}"]`);
    if (activeBtn) {
      activeBtn.classList.add("active");
    }
    
    // Сохраняем ID активной группы
    window.activeGroupChatId = chatId;
    
  } catch (error) {
    console.error("Ошибка открытия чата группы:", error);
  }
}

// Флаг для отслеживания инициализации обработчиков
let groupsHandlersInitialized = false;

// Инициализация обработчиков для групп
function initGroupsHandlers() {
  if (groupsHandlersInitialized) return;
  
  // Обработчик кнопки "Назад" в чате группы (делегирование)
  const backHandler = (e) => {
    if (e.target.closest("#backToGroupsListBtn")) {
      e.preventDefault();
      e.stopPropagation();
      const groupsChatWindow = document.getElementById("groupsChatWindow");
      const groupsChatEmptyState = document.getElementById("groupsChatEmptyState");
      
      if (groupsChatWindow) {
        groupsChatWindow.classList.add("hidden");
      }
      if (groupsChatEmptyState) {
        groupsChatEmptyState.classList.remove("hidden");
      }
      
      // Убираем активное выделение
      document.querySelectorAll("#groupsList .chat-list-item-btn").forEach(btn => {
        btn.classList.remove("active");
      });
      
      window.activeGroupChatId = null;
    }
  };
  
  // Добавляем обработчик только один раз
  document.addEventListener("click", backHandler);

  // Обработчик отправки сообщения в группе
  const groupsMessageForm = document.getElementById("groupsMessageForm");
  const groupsMessageInput = document.getElementById("groupsMessageInput");
  const groupsSendButton = document.getElementById("groupsSendButton");

  if (groupsMessageForm && groupsMessageInput) {
    groupsMessageForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      
      const messageText = groupsMessageInput.value.trim();
      if (!messageText || !window.activeGroupChatId) return;
      
      try {
        const response = await fetch(`/api/chat/${window.activeGroupChatId}/messages`, {
          method: "POST",
          credentials: 'include',
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            content: messageText
          })
        });
        
        if (!response.ok) {
          throw new Error("Ошибка отправки сообщения");
        }
        
        const data = await response.json();
        
        // Очищаем поле ввода
        groupsMessageInput.value = "";
        
        // Перезагружаем чат
        await openGroupChat(window.activeGroupChatId);
        
      } catch (error) {
        console.error("Ошибка отправки сообщения в группу:", error);
      }
    });
    
    // Показываем/скрываем кнопку отправки
    groupsMessageInput.addEventListener("input", () => {
      if (groupsSendButton) {
        if (groupsMessageInput.value.trim()) {
          groupsSendButton.classList.remove("hidden");
          // Скрываем микрофон и скрепку
          const groupsMicIcon = document.getElementById("groupsMicIcon");
          const groupsAttachmentIcon = document.getElementById("groupsAttachmentIcon");
          if (groupsMicIcon) groupsMicIcon.classList.add("hidden");
          if (groupsAttachmentIcon) groupsAttachmentIcon.classList.add("hidden");
        } else {
          groupsSendButton.classList.add("hidden");
          // Показываем микрофон и скрепку
          const groupsMicIcon = document.getElementById("groupsMicIcon");
          const groupsAttachmentIcon = document.getElementById("groupsAttachmentIcon");
          if (groupsMicIcon) groupsMicIcon.classList.remove("hidden");
          if (groupsAttachmentIcon) groupsAttachmentIcon.classList.remove("hidden");
        }
      }
    });
  }
  
  groupsHandlersInitialized = true;
}

// Загрузка групп при открытии вкладки
window.addEventListener("groupsTabOpened", () => {
  // Сбрасываем флаги инициализации, чтобы обработчики переинициализировались
  groupsHandlersInitialized = false;
  createGroupModalHandlersInitialized = false;
  createGroupFormHandlersInitialized = false;
  createGroupFormSubmitInitialized = false;
  
  loadGroups();
  // Инициализируем обработчики после небольшой задержки, чтобы DOM был готов
  setTimeout(() => {
    initGroupsHandlers();
    initCreateGroupModalHandlers();
    initCreateGroupFormHandlers();
    initCreateGroupFormSubmit();
  }, 100);
});

// Инициализация при загрузке страницы (на случай, если вкладка уже открыта)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      // Инициализируем только если вкладка групп видна
      const groupsSection = document.getElementById("groupsSection");
      if (groupsSection && !groupsSection.classList.contains("hidden")) {
        groupsHandlersInitialized = false;
        createGroupModalHandlersInitialized = false;
        createGroupFormHandlersInitialized = false;
        createGroupFormSubmitInitialized = false;
        initGroupsHandlers();
        initCreateGroupModalHandlers();
        initCreateGroupFormHandlers();
        initCreateGroupFormSubmit();
      }
    }, 100);
  });
} else {
  setTimeout(() => {
    // Инициализируем только если вкладка групп видна
    const groupsSection = document.getElementById("groupsSection");
    if (groupsSection && !groupsSection.classList.contains("hidden")) {
      groupsHandlersInitialized = false;
      createGroupModalHandlersInitialized = false;
      createGroupFormHandlersInitialized = false;
      createGroupFormSubmitInitialized = false;
      initGroupsHandlers();
      initCreateGroupModalHandlers();
      initCreateGroupFormHandlers();
      initCreateGroupFormSubmit();
    }
  }, 100);
}

// Экспортируем функции
window.openGroupChat = openGroupChat;
window.loadGroups = loadGroups;
    
    if (profileEmail) {
      const participantCount = chatData.participants ? chatData.participants.length : 0;
      profileEmail.textContent = `${participantCount} ${participantCount === 1 ? 'человек' : 'человека'}`;
    }
    
    if (profileQuote) {
      const isOwner = chatData.group_owner === currentUserEmail;
      profileQuote.textContent = isOwner ? "Владелец группы" : "Участник группы";
    }
    
    // Устанавливаем аватар группы
    if (profileHeaderBgImg) {
      profileHeaderBgImg.src = chatData.group_avatar || chatData.chat_avatar || "/images/юзер.svg";
      profileHeaderBgImg.onerror = function() {
        this.src = "/images/юзер.svg";
      };
    }
    
    // Скрываем кнопки действий, которые не нужны для группы
    if (profileCallBtn) profileCallBtn.style.display = "none";
    if (profileVideoCallBtn) profileVideoCallBtn.style.display = "none";
    if (profileMessageBtn) {
      profileMessageBtn.style.display = "block";
      // При клике открываем чат группы
      profileMessageBtn.onclick = () => {
        if (window.loadChat && typeof window.loadChat === 'function') {
          window.loadChat(chatId);
          // Закрываем профиль и открываем чат
          profileSection.classList.add("hidden");
          if (app) {
            app.classList.remove('profile-open');
          }
        }
      };
    }
    if (profileGiftBtn) profileGiftBtn.style.display = "none";
    
    // Загружаем медиа группы
    if (profileContentArea) {
      // Устанавливаем активную вкладку "Медиа"
      if (profileMediaTabs && profileMediaTabs.length > 0) {
        profileMediaTabs.forEach(tab => {
          tab.classList.remove("active");
          if (tab.dataset.tab === "media") {
            tab.classList.add("active");
          }
        });
      }
      loadGroupMedia(chatId);
    }
    
    // Сохраняем ID группы для использования в обработчиках вкладок
    window.currentGroupId = chatId;
    
    // Сохраняем ID группы для использования в других функциях
    window.currentGroupId = chatId;
    
  } catch (error) {
    console.error("Ошибка открытия группы:", error);
    alert("Не удалось открыть группу");
  }
}

// Загрузка медиа группы
async function loadGroupMedia(chatId) {
  await loadGroupProfileContent("media", chatId);
}

// Загрузка контента профиля группы
async function loadGroupProfileContent(tabType, chatId) {
  if (!profileContentArea) return;
  
  try {
    let response;
    let data;
    
    switch(tabType) {
      case 'media':
        response = await fetch(`/api/chat/${chatId}/media`, {
          credentials: 'include'
        });
        if (!response.ok) throw new Error("Ошибка загрузки медиа");
        data = await response.json();
        renderGroupMedia(data.media || []);
        break;
      
      case 'links':
        response = await fetch(`/api/chat/${chatId}/links`, {
          credentials: 'include'
        });
        if (!response.ok) throw new Error("Ошибка загрузки ссылок");
        data = await response.json();
        renderGroupLinks(data.links || []);
        break;
      
      case 'files':
        response = await fetch(`/api/chat/${chatId}/files`, {
          credentials: 'include'
        });
        if (!response.ok) throw new Error("Ошибка загрузки файлов");
        data = await response.json();
        renderGroupFiles(data.files || []);
        break;
      
      case 'voice':
        response = await fetch(`/api/chat/${chatId}/voice`, {
          credentials: 'include'
        });
        if (!response.ok) throw new Error("Ошибка загрузки голосовых");
        data = await response.json();
        renderGroupVoice(data.voice || []);
        break;
      
      default:
        profileContentArea.innerHTML = "";
        return;
    }
  } catch (error) {
    console.error(`Ошибка загрузки ${tabType} группы:`, error);
    profileContentArea.innerHTML = `<p style='text-align: center; color: var(--color-text-inactive); padding: 20px;'>Ошибка загрузки ${tabType}</p>`;
  }
}

// Рендеринг медиа группы
function renderGroupMedia(media) {
  if (!profileContentArea) return;
  
  profileContentArea.innerHTML = "";
  
  if (media.length === 0) {
    profileContentArea.innerHTML = "<p style='text-align: center; color: var(--color-text-inactive); padding: 20px;'>Нет медиа</p>";
    return;
  }
  
  const mediaGrid = document.createElement("div");
  mediaGrid.style.display = "grid";
  mediaGrid.style.gridTemplateColumns = "repeat(3, 1fr)";
  mediaGrid.style.gap = "8px";
  mediaGrid.style.padding = "16px";
  
  media.forEach(item => {
    const mediaItem = document.createElement("div");
    mediaItem.style.position = "relative";
    mediaItem.style.aspectRatio = "1";
    mediaItem.style.borderRadius = "8px";
    mediaItem.style.overflow = "hidden";
    mediaItem.style.cursor = "pointer";
    
    if (item.type === "image") {
      const img = document.createElement("img");
      img.src = item.file_url;
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "cover";
      mediaItem.appendChild(img);
    } else if (item.type === "video") {
      const video = document.createElement("video");
      video.src = item.file_url;
      video.style.width = "100%";
      video.style.height = "100%";
      video.style.objectFit = "cover";
      video.controls = false;
      mediaItem.appendChild(video);
      
      const videoIcon = document.createElement("div");
      videoIcon.style.position = "absolute";
      videoIcon.style.top = "8px";
      videoIcon.style.right = "8px";
      videoIcon.style.width = "24px";
      videoIcon.style.height = "24px";
      videoIcon.style.backgroundColor = "rgba(0,0,0,0.5)";
      videoIcon.style.borderRadius = "4px";
      videoIcon.style.display = "flex";
      videoIcon.style.alignItems = "center";
      videoIcon.style.justifyContent = "center";
      videoIcon.innerHTML = "▶";
      videoIcon.style.color = "white";
      mediaItem.appendChild(videoIcon);
    }
    
    mediaItem.addEventListener("click", () => {
      window.open(item.file_url, "_blank");
    });
    
    mediaGrid.appendChild(mediaItem);
  });
  
  profileContentArea.appendChild(mediaGrid);
}

// Рендеринг ссылок группы
function renderGroupLinks(links) {
  if (!profileContentArea) return;
  
  profileContentArea.innerHTML = "";
  
  if (links.length === 0) {
    profileContentArea.innerHTML = "<p style='text-align: center; color: var(--color-text-inactive); padding: 20px;'>Нет ссылок</p>";
    return;
  }
  
  // Простой список ссылок
  links.forEach(link => {
    const linkItem = document.createElement("div");
    linkItem.style.padding = "12px";
    linkItem.style.borderBottom = "1px solid var(--color-border)";
    linkItem.style.cursor = "pointer";
    
    const linkUrl = document.createElement("a");
    linkUrl.href = link.url;
    linkUrl.target = "_blank";
    linkUrl.rel = "noopener noreferrer";
    linkUrl.textContent = link.url;
    linkUrl.style.color = "var(--color-primary)";
    linkUrl.style.textDecoration = "none";
    
    linkItem.appendChild(linkUrl);
    profileContentArea.appendChild(linkItem);
  });
}

// Рендеринг файлов группы
function renderGroupFiles(files) {
  if (!profileContentArea) return;
  
  profileContentArea.innerHTML = "";
  
  if (files.length === 0) {
    profileContentArea.innerHTML = "<p style='text-align: center; color: var(--color-text-inactive); padding: 20px;'>Нет файлов</p>";
    return;
  }
  
  files.forEach(file => {
    const fileItem = document.createElement("div");
    fileItem.style.padding = "12px";
    fileItem.style.borderBottom = "1px solid var(--color-border)";
    fileItem.style.cursor = "pointer";
    
    const fileName = document.createElement("div");
    fileName.textContent = file.filename || "Файл";
    fileName.style.fontWeight = "500";
    
    fileItem.appendChild(fileName);
    fileItem.addEventListener("click", () => {
      window.open(file.file_url, "_blank");
    });
    
    profileContentArea.appendChild(fileItem);
  });
}

// Рендеринг голосовых сообщений группы
function renderGroupVoice(voice) {
  if (!profileContentArea) return;
  
  profileContentArea.innerHTML = "";
  
  if (voice.length === 0) {
    profileContentArea.innerHTML = "<p style='text-align: center; color: var(--color-text-inactive); padding: 20px;'>Нет голосовых сообщений</p>";
    return;
  }
  
  voice.forEach(item => {
    const voiceItem = document.createElement("div");
    voiceItem.style.padding = "12px";
    voiceItem.style.borderBottom = "1px solid var(--color-border)";
    voiceItem.style.cursor = "pointer";
    
    const duration = item.duration || 0;
    const minutes = Math.floor(duration / 60);
    const seconds = Math.floor(duration % 60);
    const durationText = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    voiceItem.textContent = `Голосовое сообщение (${durationText})`;
    voiceItem.addEventListener("click", () => {
      window.open(item.file_url, "_blank");
    });
    
    profileContentArea.appendChild(voiceItem);
  });
}

// Обработчик события открытия вкладки групп
window.addEventListener("groupsTabOpened", () => {
  loadGroups();
});

// Экспортируем функции
window.loadGroups = loadGroups;
window.openGroupModal = openGroupModal;


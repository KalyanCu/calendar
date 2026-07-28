// 生日名單設定 ("MM-DD": "壽星名字")
const birthdays = {
    "12-25": "🎂 K撚",
    "09-01": "🎂 Connie之蛙",
    "10-08": "🎂 陶乳液",
    "02-09": "🎂 Joe麥鳩",
    "09-20": "🎂 鄭Present",
    "12-08": "🎂 麻雀皇后"
  };
  
  //  Firebase
  const firebaseConfig = {
      apiKey: "AIzaSyCa1qo4WvrCXOwiHM4VIvLKS5mErmr5ATw",
      authDomain: "calendar-a4020.firebaseapp.com",
      projectId: "calendar-a4020",
      storageBucket: "calendar-a4020.firebasestorage.app",
      messagingSenderId: "985054353505",
      appId: "1:985054353505:web:e263922d36094cb866b220",
      measurementId: "G-DYPRTHPZGC"
    };
    
    // 初始化 Firebase 與 Firestore
    firebase.initializeApp(firebaseConfig);
    const db = firebase.firestore();
    
    // 全域狀態
    let currentUser = "";
    let currentDate = new Date();
    let availabilityData = {};
    let registeredMembers = [];
    
    // DOM 元素引用
    const loginModal = document.getElementById("login-modal");
    const usernameInput = document.getElementById("username-input");
    const loginBtn = document.getElementById("login-btn");
    const currentUserDisplay = document.getElementById("current-user-display");
    
    const calendarDays = document.getElementById("calendar-days");
    const monthYearDisplay = document.getElementById("month-year-display");
    const prevMonthBtn = document.getElementById("prev-month");
    const nextMonthBtn = document.getElementById("next-month");
    const membersList = document.getElementById("members-list");
    const clearAllDataBtn = document.getElementById("clear-all-data-btn");
    
    function isAdmin() {
      return currentUser.trim().toLowerCase() === "kk";
    }
    
    function init() {
      currentUser = "";
      if (loginModal) loginModal.classList.remove("hidden");
    
      setupEventListeners();
      listenToCloudData(); // 開啟雲端
    }
    
    function updateUserDisplay() {
      if (!currentUserDisplay) return;
      if (isAdmin()) {
        currentUserDisplay.innerHTML = `${currentUser} <span class="admin-badge">👑</span>`;
        if (clearAllDataBtn) clearAllDataBtn.classList.remove("hidden");
      } else {
        currentUserDisplay.textContent = currentUser;
        if (clearAllDataBtn) clearAllDataBtn.classList.add("hidden");
      }
    }
    
    // 監聽雲端資料庫
    function listenToCloudData() {
      db.collection("calendar_app").doc("members")
        .onSnapshot((doc) => {
          if (doc.exists && doc.data().list) {
            registeredMembers = doc.data().list;
          } else {
            registeredMembers = [];
          }
          renderMembers();
          renderCalendar();
        }, (err) => console.error("Firestore 監聽成員失敗:", err));
    
      db.collection("calendar_app").doc("availability")
        .onSnapshot((doc) => {
          if (doc.exists && doc.data().dates) {
            availabilityData = doc.data().dates;
          } else {
            availabilityData = {};
          }
          renderCalendar();
        }, (err) => console.error("Firestore 監聽日期失敗:", err));
    }
    
    function setupEventListeners() {
      if (loginBtn) loginBtn.addEventListener("click", handleLogin);
      if (usernameInput) {
        usernameInput.addEventListener("keypress", (e) => {
          if (e.key === "Enter") handleLogin();
        });
      }
      if (prevMonthBtn) {
        prevMonthBtn.addEventListener("click", () => {
          currentDate.setMonth(currentDate.getMonth() - 1);
          renderCalendar();
        });
      }
      if (nextMonthBtn) {
        nextMonthBtn.addEventListener("click", () => {
          currentDate.setMonth(currentDate.getMonth() + 1);
          renderCalendar();
        });
      }
      if (clearAllDataBtn) clearAllDataBtn.addEventListener("click", clearAllData);
    }
    
    // 追加成員
    function handleLogin() {
      const val = usernameInput.value.trim();
      if (!val) {
        alert("入名啦 唔係要我請你呀嘛？");
        return;
      }
    
      currentUser = val;
      updateUserDisplay();
    
      if (loginModal) loginModal.classList.add("hidden");
      usernameInput.value = "";
    
      // 防止覆蓋他人資料
      if (!registeredMembers.includes(currentUser) && !isAdmin()) {
        db.collection("calendar_app").doc("members").set({
          list: firebase.firestore.FieldValue.arrayUnion(currentUser)
        }, { merge: true });
      }
    
      renderCalendar();
      renderMembers();
    }
    
    function renderMembers() {
      if (!membersList) return;
      membersList.innerHTML = "";
    
      if (registeredMembers.length === 0) {
        membersList.innerHTML = '<li class="member-item">目前尚無成員</li>';
        return;
      }
    
      registeredMembers.forEach(member => {
        const li = document.createElement("li");
        const isMe = member === currentUser;
        const canManage = isMe || isAdmin();
    
        li.className = `member-item ${isMe ? 'is-me' : ''}`;
    
        let actionsHtml = "";
        if (canManage) {
          actionsHtml = `
            <div class="member-actions">
              <button class="btn-edit" onclick="editMemberName('${member}')">✏️ 修改</button>
              <button class="btn-delete" onclick="deleteMemberName('${member}')">🗑️ 刪除</button>
            </div>
          `;
        }
    
        li.innerHTML = `
          <span>
            <strong>${member}</strong> 
            ${isMe ? '(你)' : ''} 
            ${member.toLowerCase() === 'kk' ? '<span class="admin-tag">👑 Admin</span>' : ''}
          </span>
          ${actionsHtml}
        `;
    
        membersList.appendChild(li);
      });
    }
    
    function editMemberName(targetMember) {
      const newName = prompt(`係咪改你個死人名呀？`, targetMember);
      if (!newName || !newName.trim()) return;
      const trimmedNewName = newName.trim();
    
      if (trimmedNewName === targetMember) return;
      if (registeredMembers.includes(trimmedNewName)) {
        alert("做咩冒充我老友！");
        return;
      }
    
      const memberIndex = registeredMembers.indexOf(targetMember);
      if (memberIndex > -1) registeredMembers[memberIndex] = trimmedNewName;
    
      Object.keys(availabilityData).forEach(dateKey => {
        const list = availabilityData[dateKey];
        const userIndex = list.indexOf(targetMember);
        if (userIndex > -1) list[userIndex] = trimmedNewName;
      });
    
      if (currentUser === targetMember) {
        currentUser = trimmedNewName;
        updateUserDisplay();
      }
    
      // 同步整個更新後的名單與日曆到雲端
      db.collection("calendar_app").doc("members").set({ list: registeredMembers }, { merge: true });
      db.collection("calendar_app").doc("availability").set({ dates: availabilityData }, { merge: true });
    }
    
    function deleteMemberName(targetMember) {
      if (!confirm(`真係要del自己個名？ del咗返唔到轉頭㗎啦`)) return;
    
      registeredMembers = registeredMembers.filter(m => m !== targetMember);
      Object.keys(availabilityData).forEach(dateKey => {
        availabilityData[dateKey] = availabilityData[dateKey].filter(name => name !== targetMember);
      });
    
      if (currentUser === targetMember) {
        currentUser = "";
        if (currentUserDisplay) currentUserDisplay.textContent = "-";
        if (loginModal) loginModal.classList.remove("hidden");
      }
    
      db.collection("calendar_app").doc("members").set({ list: registeredMembers }, { merge: true });
      db.collection("calendar_app").doc("availability").set({ dates: availabilityData }, { merge: true });
    }
    
    function clearAllData() {
      if (!confirm("⚠️")) return;
    
      availabilityData = {};
      registeredMembers = [];
    
      db.collection("calendar_app").doc("members").set({ list: [] });
      db.collection("calendar_app").doc("availability").set({ dates: {} });
      alert("Done！");
    }
    
    function renderCalendar() {
      if (!calendarDays) return;
      calendarDays.innerHTML = "";
      
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
    
      if (monthYearDisplay) monthYearDisplay.textContent = `${year} 年 ${month + 1} 月`;
    
      const firstDayIndex = new Date(year, month, 1).getDay();
      const totalDays = new Date(year, month + 1, 0).getDate();
      const totalMembersCount = registeredMembers.length;
    
      for (let i = 0; i < firstDayIndex; i++) {
        const emptyCell = document.createElement("div");
        emptyCell.classList.add("day-cell", "empty");
        calendarDays.appendChild(emptyCell);
      }
    
      for (let day = 1; day <= totalDays; day++) {
        const monthStr = String(month + 1).padStart(2, "0");
        const dayStr = String(day).padStart(2, "0");
        const dateKey = `${year}-${monthStr}-${dayStr}`;
        const monthDayKey = `${monthStr}-${dayStr}`;
        
        const availableList = availabilityData[dateKey] || [];
    
        const cell = document.createElement("div");
        cell.classList.add("day-cell");
  
        // 生日
        const birthdayText = birthdays[monthDayKey];
        if (birthdayText) {
          cell.classList.add("is-birthday");
        }
    
        const isAllAvailable = totalMembersCount > 0 && availableList.length === totalMembersCount;
        if (isAllAvailable) cell.classList.add("most-free");
    
        let namesHtml = '<div class="names-list">';
        
        // 顯示壽星名字
        if (birthdayText) {
          namesHtml += `<span class="birthday-badge">${birthdayText}</span>`;
        }
  
        availableList.forEach(name => {
          const isMe = name === currentUser ? 'is-me' : '';
          namesHtml += `<span class="name-badge ${isMe}">${name}</span>`;
        });
        namesHtml += '</div>';
    
        cell.innerHTML = `<span class="day-number">${day}</span>${namesHtml}`;
    
        cell.addEventListener("click", () => {
          if (!currentUser) {
            alert("入名啦");
            if (loginModal) loginModal.classList.remove("hidden");
            return;
          }
          toggleAvailability(dateKey);
        });
    
        calendarDays.appendChild(cell);
      }
    }
    
    function toggleAvailability(dateKey) {
      if (!availabilityData[dateKey]) availabilityData[dateKey] = [];
    
      const list = availabilityData[dateKey];
      const userIndex = list.indexOf(currentUser);
    
      if (userIndex > -1) {
        list.splice(userIndex, 1);
      } else {
        list.push(currentUser);
      }
    
      db.collection("calendar_app").doc("availability").set({
        dates: availabilityData
      }, { merge: true });
    }
    
    init();
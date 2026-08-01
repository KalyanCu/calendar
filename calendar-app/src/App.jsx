import React, { useState, useEffect, useRef } from 'react';
import { doc, onSnapshot, setDoc, deleteDoc, arrayUnion, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import * as THREE from 'three';
import VANTA from 'vanta';
import './App.css';

export default function App() {
  const [roomModalOpen, setRoomModalOpen] = useState(true);
  
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [groupNameInput, setGroupNameInput] = useState("");
  const [roomPasswordInput, setRoomPasswordInput] = useState("");
  const [startUserNameInput, setStartUserNameInput] = useState("");

  const [currentRoomId, setCurrentRoomId] = useState("");
  const [groupName, setGroupName] = useState("約聚會日曆");
  const [roomPassword, setRoomPassword] = useState("");
  
  const [currentUser, setCurrentUser] = useState("");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [availabilityData, setAvailabilityData] = useState({});
  const [registeredMembers, setRegisteredMembers] = useState([]);
  
  const [adminVerifyModalOpen, setAdminVerifyModalOpen] = useState(false);
  const [inputAdminPassword, setInputAdminPassword] = useState("");

  const [birthdaysData, setBirthdaysData] = useState({});
  const [birthdayModalOpen, setBirthdayModalOpen] = useState(false);
  const [birthdayDateInput, setBirthdayDateInput] = useState("");
  const [birthdayNameInput, setBirthdayNameInput] = useState("");

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [recentRooms, setRecentRooms] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);

  const [loginMode, setLoginMode] = useState('join');

  const vantaRef = useRef(null);
  const [vantaEffect, setVantaEffect] = useState(null);

  // ====== Vanta.js 初始化（本地版本） ======
  useEffect(() => {
    if (roomModalOpen && !vantaEffect) {
      try {
        const effect = VANTA.WAVES({
          el: vantaRef.current,
          THREE: THREE,
          mouseControls: true,
          touchControls: true,
          gyroControls: false,
          minHeight: 200.00,
          minWidth: 200.00,
          scale: 1.00,
          scaleMobile: 1.00,
          color: 0x4b97cd,
          shininess: 0.00,
          waveHeight: 28.50,
          waveSpeed: 1.15,
          zoom: 0.81
        });
        setVantaEffect(effect);
      } catch (err) {
        console.error("Vanta init error:", err);
      }
    }

    return () => {
      if (vantaEffect) {
        vantaEffect.destroy();
        setVantaEffect(null);
      }
    };
  }, [roomModalOpen]);

  // ====== useEffect ======
  useEffect(() => {
    const savedRooms = JSON.parse(localStorage.getItem("recent_rooms_v2") || "[]");
    setRecentRooms(savedRooms);

    const hash = window.location.hash.replace("#", "").trim();
    if (hash) {
      setCurrentRoomId(hash);
      const savedUser = localStorage.getItem(`room_user_${hash}`) || "";
      if (savedUser) {
        setCurrentUser(savedUser);
        setRoomModalOpen(false);
      }
    } else if (savedRooms.length > 0) {
      const firstRoom = savedRooms[0];
      setCurrentRoomId(firstRoom.id);
      window.location.hash = firstRoom.id;
      const savedUser = localStorage.getItem(`room_user_${firstRoom.id}`) || "";
      if (savedUser) {
        setCurrentUser(savedUser);
        setRoomModalOpen(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!currentRoomId) return;

    const savedUserForThisRoom = localStorage.getItem(`room_user_${currentRoomId}`) || "";
    if (savedUserForThisRoom) {
      setCurrentUser(savedUserForThisRoom);
    }

    const checkAdminStatus = async () => {
      try {
        const roomDoc = await getDoc(doc(db, "rooms", currentRoomId));
        if (roomDoc.exists()) {
          const data = roomDoc.data();
          const adminUser = data.createdBy || "";
          const isUserAdmin = adminUser === savedUserForThisRoom;
          setIsAdmin(isUserAdmin);
          localStorage.setItem(`room_admin_${currentRoomId}`, isUserAdmin ? "true" : "false");
        }
      } catch (error) {
        console.error("Error checking admin status:", error);
      }
    };

    const localAdminStatus = localStorage.getItem(`room_admin_${currentRoomId}`) === "true";
    
    if (!localStorage.getItem(`room_admin_${currentRoomId}`)) {
      checkAdminStatus();
    } else {
      setIsAdmin(localAdminStatus);
    }

    const roomDocRef = doc(db, "rooms", currentRoomId);
    
    const unsubRoom = onSnapshot(roomDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.groupName) {
          setGroupName(data.groupName);
          updateRoomNameInStorage(currentRoomId, data.groupName);
        }
        if (data.password) {
          setRoomPassword(data.password);
        }
        if (data.birthdays) {
          setBirthdaysData(data.birthdays);
        } else {
          setBirthdaysData({});
        }
        if (data.createdBy) {
          const isUserAdmin = data.createdBy === savedUserForThisRoom;
          setIsAdmin(isUserAdmin);
          localStorage.setItem(`room_admin_${currentRoomId}`, isUserAdmin ? "true" : "false");
        }
      }
    });

    const unsubMembers = onSnapshot(doc(db, "rooms", currentRoomId, "data", "members"), (docSnap) => {
      setRegisteredMembers(docSnap.exists() && docSnap.data().list ? docSnap.data().list : []);
    });

    const unsubAvail = onSnapshot(doc(db, "rooms", currentRoomId, "data", "availability"), (docSnap) => {
      setAvailabilityData(docSnap.exists() && docSnap.data().dates ? docSnap.data().dates : {});
    });

    return () => {
      unsubRoom();
      unsubMembers();
      unsubAvail();
    };
  }, [currentRoomId]);

  const generateRoomId = () => Math.random().toString(36).substring(2, 8);

  const updateRoomNameInStorage = (roomId, name) => {
    const savedRooms = JSON.parse(localStorage.getItem("recent_rooms_v2") || "[]");
    const updated = savedRooms.map(item => item.id === roomId ? { ...item, name } : item);
    localStorage.setItem("recent_rooms_v2", JSON.stringify(updated));
    setRecentRooms(updated);
  };

  const enterRoomStorageAndState = async (roomId, name, userName, isAdminUser = false) => {
    if (vantaEffect) {
      vantaEffect.destroy();
      setVantaEffect(null);
    }

    setCurrentRoomId(roomId);
    window.location.hash = roomId;

    const cleanName = userName.trim();
    if (cleanName) {
      setCurrentUser(cleanName);
      localStorage.setItem(`room_user_${roomId}`, cleanName);

      if (isAdminUser) {
        setIsAdmin(true);
        localStorage.setItem(`room_admin_${roomId}`, "true");
      } else {
        setIsAdmin(false);
        localStorage.setItem(`room_admin_${roomId}`, "false");
      }

      const membersDocRef = doc(db, "rooms", roomId, "data", "members");
      await setDoc(membersDocRef, {
        list: arrayUnion(cleanName)
      }, { merge: true });
    }

    setRoomModalOpen(false);

    const savedRooms = JSON.parse(localStorage.getItem("recent_rooms_v2") || "[]");
    const filtered = savedRooms.filter(item => item.id !== roomId);
    const updatedRooms = [{ id: roomId, name }, ...filtered].slice(0, 10);
    
    localStorage.setItem("recent_rooms_v2", JSON.stringify(updatedRooms));
    setRecentRooms(updatedRooms);
  };

  const handleCreateRoom = async () => {
    const uName = startUserNameInput.trim();
    if (!uName) {
      alert("請輸入你的名字！");
      return;
    }
    const gName = groupNameInput.trim() || "歡樂約聚會";
    const pwd = roomPasswordInput.trim();
    if (!pwd) {
      alert("請設定一組房主專屬密碼！");
      return;
    }

    const newRoomId = generateRoomId();

    await setDoc(doc(db, "rooms", newRoomId), {
      groupName: gName,
      password: pwd,
      createdBy: uName,
      createdAt: new Date(),
      birthdays: {}
    });

    await enterRoomStorageAndState(newRoomId, gName, uName, true);
  };

  const handleJoinRoom = async () => {
    const uName = startUserNameInput.trim();
    if (!uName) {
      alert("請輸入你的名字！");
      return;
    }
    const code = roomCodeInput.trim();
    if (!code) {
      alert("請輸入房間代碼！");
      return;
    }

    const roomDoc = await getDoc(doc(db, "rooms", code));
    if (!roomDoc.exists()) {
      alert("房間不存在！請確認代碼是否正確。");
      return;
    }

    const roomData = roomDoc.data();
    await enterRoomStorageAndState(code, roomData.groupName || "載入中...", uName, false);
  };

  const handleCopyRoomCode = () => {
    if (!currentRoomId) {
      alert("沒有房間代碼可複製！");
      return;
    }
    navigator.clipboard.writeText(currentRoomId).then(() => {
      alert("房間代碼已複製！請分享給朋友讓他們加入。");
    }).catch(() => {
      alert(`房間代碼：${currentRoomId}`);
    });
  };

  const handleVerifyAdmin = () => {
    if (inputAdminPassword.trim() === roomPassword) {
      setIsAdmin(true);
      localStorage.setItem(`room_admin_${currentRoomId}`, "true");
      setAdminVerifyModalOpen(false);
      setInputAdminPassword("");
      alert("成功取得 Admin 權限！");
    } else {
      alert("密碼錯誤！");
    }
  };

  const handlePostRoomExit = () => {
    localStorage.removeItem(`room_user_${currentRoomId}`);
    localStorage.removeItem(`room_admin_${currentRoomId}`);

    const savedRooms = JSON.parse(localStorage.getItem("recent_rooms_v2") || "[]");
    const updatedRooms = savedRooms.filter(item => item.id !== currentRoomId);
    localStorage.setItem("recent_rooms_v2", JSON.stringify(updatedRooms));
    setRecentRooms(updatedRooms);

    if (updatedRooms.length > 0) {
      const nextRoom = updatedRooms[0];
      setCurrentRoomId(nextRoom.id);
      window.location.hash = nextRoom.id;
      const savedUser = localStorage.getItem(`room_user_${nextRoom.id}`) || "";
      setCurrentUser(savedUser);
      setIsAdmin(localStorage.getItem(`room_admin_${nextRoom.id}`) === "true");
    } else {
      setCurrentRoomId("");
      window.location.hash = "";
      setRoomModalOpen(true);
    }
  };

  const handleDeleteCurrentRoom = async () => {
    if (!isAdmin) return;
    if (!confirm(`確定要永久刪除房間 [${groupName}] 嗎？這將無法復原！`)) return;

    try {
      await deleteDoc(doc(db, "rooms", currentRoomId, "data", "members"));
      await deleteDoc(doc(db, "rooms", currentRoomId, "data", "availability"));
      await deleteDoc(doc(db, "rooms", currentRoomId));

      alert("房間已成功刪除！");
      handlePostRoomExit();
    } catch (err) {
      console.error(err);
      alert("刪除失敗，請稍後再試。");
    }
  };

  const handleLeaveRoom = async () => {
    if (isAdmin) return;
    if (!confirm(`確定要退出 [${groupName}] 嗎？`)) return;

    try {
      if (currentUser) {
        const updatedMembers = registeredMembers.filter(m => m !== currentUser);
        const updatedAvail = { ...availabilityData };
        Object.keys(updatedAvail).forEach(dateKey => {
          updatedAvail[dateKey] = updatedAvail[dateKey].filter(name => name !== currentUser);
        });

        await setDoc(doc(db, "rooms", currentRoomId, "data", "members"), { list: updatedMembers });
        await setDoc(doc(db, "rooms", currentRoomId, "data", "availability"), { dates: updatedAvail });
      }

      alert("已成功退出房間！");
      handlePostRoomExit();
    } catch (err) {
      console.error(err);
      alert("退出失敗，請稍後再試。");
    }
  };

  const handleAddBirthday = async () => {
    if (!birthdayDateInput || !birthdayNameInput.trim()) {
      alert("請完整選擇日期並輸入壽星名字！");
      return;
    }
    const parts = birthdayDateInput.split("-");
    if (parts.length !== 3) return;
    const monthDayKey = `${parts[1]}-${parts[2]}`;
    const cleanName = birthdayNameInput.trim();

    const updatedBirthdays = {
      ...birthdaysData,
      [monthDayKey]: `${cleanName}`
    };

    setBirthdaysData(updatedBirthdays);
    setBirthdayModalOpen(false);
    setBirthdayNameInput("");
    setBirthdayDateInput("");

    await setDoc(doc(db, "rooms", currentRoomId), {
      birthdays: updatedBirthdays
    }, { merge: true });

    alert("生日星君設定成功！");
  };

  const toggleAvailability = async (dateKey) => {
    if (!currentUser) {
      alert("請先輸入名字！");
      return;
    }
    const list = availabilityData[dateKey] || [];
    const userIndex = list.indexOf(currentUser);
    const updatedList = userIndex > -1 ? list.filter(n => n !== currentUser) : [...list, currentUser];

    const newAvail = { ...availabilityData, [dateKey]: updatedList };
    setAvailabilityData(newAvail);

    await setDoc(doc(db, "rooms", currentRoomId, "data", "availability"), { dates: newAvail }, { merge: true });
  };

  const editMemberName = async (targetMember) => {
    const newName = prompt(`改名：`, targetMember);
    if (!newName || !newName.trim()) return;
    const trimmedNewName = newName.trim();

    if (trimmedNewName === targetMember) return;
    if (registeredMembers.includes(trimmedNewName)) {
      alert("這個名字已經有人使用了！");
      return;
    }

    const updatedMembers = registeredMembers.map(m => m === targetMember ? trimmedNewName : m);
    const updatedAvail = { ...availabilityData };
    Object.keys(updatedAvail).forEach(dateKey => {
      updatedAvail[dateKey] = updatedAvail[dateKey].map(name => name === targetMember ? trimmedNewName : name);
    });

    if (currentUser === targetMember) {
      setCurrentUser(trimmedNewName);
      localStorage.setItem(`room_user_${currentRoomId}`, trimmedNewName);
    }

    setRegisteredMembers(updatedMembers);
    setAvailabilityData(updatedAvail);

    await setDoc(doc(db, "rooms", currentRoomId, "data", "members"), { list: updatedMembers });
    await setDoc(doc(db, "rooms", currentRoomId, "data", "availability"), { dates: updatedAvail });
  };

  const deleteMemberName = async (targetMember) => {
    if (!confirm(`確定要刪除 [${targetMember}] 嗎？`)) return;

    const updatedMembers = registeredMembers.filter(m => m !== targetMember);
    const updatedAvail = { ...availabilityData };
    Object.keys(updatedAvail).forEach(dateKey => {
      updatedAvail[dateKey] = updatedAvail[dateKey].filter(name => name !== targetMember);
    });

    if (currentUser === targetMember) {
      setCurrentUser("");
      localStorage.removeItem(`room_user_${currentRoomId}`);
    }

    setRegisteredMembers(updatedMembers);
    setAvailabilityData(updatedAvail);

    await setDoc(doc(db, "rooms", currentRoomId, "data", "members"), { list: updatedMembers });
    await setDoc(doc(db, "rooms", currentRoomId, "data", "availability"), { dates: updatedAvail });
  };

  const clearAllData = async () => {
    if (!confirm("確定清空房間資料嗎？")) return;
    setAvailabilityData({});
    setRegisteredMembers([]);
    await setDoc(doc(db, "rooms", currentRoomId, "data", "members"), { list: [] });
    await setDoc(doc(db, "rooms", currentRoomId, "data", "availability"), { dates: {} });
    alert("已清空！");
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  const calendarCells = [];
  for (let i = 0; i < firstDayIndex; i++) {
    calendarCells.push(<div key={`empty-${i}`} className="day-cell empty" />);
  }

  for (let day = 1; day <= totalDays; day++) {
    const monthStr = String(month + 1).padStart(2, "0");
    const dayStr = String(day).padStart(2, "0");
    const dateKey = `${year}-${monthStr}-${dayStr}`;
    const monthDayKey = `${monthStr}-${dayStr}`;
    const availableList = availabilityData[dateKey] || [];
    const birthdayText = birthdaysData[monthDayKey];
    const isAllAvailable = registeredMembers.length > 0 && availableList.length === registeredMembers.length;

    calendarCells.push(
      <div 
        key={dateKey} 
        className={`day-cell ${birthdayText ? 'is-birthday' : ''} ${isAllAvailable ? 'most-free' : ''}`}
        onClick={() => toggleAvailability(dateKey)}
      >
        <span className="day-number">{day}</span>
        <div className="names-list">
          {birthdayText && <span className="birthday-badge">{birthdayText}</span>}
          {availableList.map(name => (
            <span key={name} className={`name-badge ${name === currentUser ? 'is-me' : ''}`}>
              {name}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (roomModalOpen) {
    return (
      <div ref={vantaRef} className="login-page-wrapper">
        <div className="login-modal">
          <h2>歡迎使用約聚會日曆</h2>
          <p className="subtitle">請先輸入你的名字：</p>

          <input
            type="text"
            placeholder="請輸入你的名字"
            value={startUserNameInput}
            onChange={(e) => setStartUserNameInput(e.target.value)}
            autoComplete="off"
            autoFocus
            style={{ marginBottom: '16px' }}
          />

          <div style={{ 
            display: 'flex', 
            gap: '8px', 
            marginBottom: '16px', 
            background: '#f0f4f8', 
            borderRadius: '12px', 
            padding: '4px' 
          }}>
            <button
              onClick={() => setLoginMode('join')}
              style={{
                flex: 1,
                padding: '12px',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '0.95rem',
                background: loginMode === 'join' ? '#ffffff' : 'transparent',
                color: loginMode === 'join' ? '#1a2a3a' : '#8aabbf',
                boxShadow: loginMode === 'join' ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                transition: 'all 0.3s ease'
              }}
            >
              加入房間
            </button>
            <button
              onClick={() => setLoginMode('create')}
              style={{
                flex: 1,
                padding: '12px',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '0.95rem',
                background: loginMode === 'create' ? '#ffffff' : 'transparent',
                color: loginMode === 'create' ? '#1a2a3a' : '#8aabbf',
                boxShadow: loginMode === 'create' ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                transition: 'all 0.3s ease'
              }}
            >
              創建房間
            </button>
          </div>

          {loginMode === 'join' && (
            <div className="input-group">
              <input
                type="text"
                placeholder="輸入房間代碼"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value)}
                autoComplete="off"
              />
              <button onClick={handleJoinRoom} className="btn-primary">
                加入
              </button>
            </div>
          )}

          {loginMode === 'create' && (
            <div>
              <input
                type="text"
                placeholder="團體名稱（例：歡樂小GAY地）"
                value={groupNameInput}
                onChange={(e) => setGroupNameInput(e.target.value)}
                autoComplete="off"
                style={{ marginBottom: '8px' }}
              />
              <input
                type="password"
                placeholder="設定房主密碼（用來管理房間）"
                value={roomPasswordInput}
                onChange={(e) => setRoomPasswordInput(e.target.value)}
                autoComplete="off"
                style={{ marginBottom: '12px' }}
              />
              <button onClick={handleCreateRoom} className="btn-success">
                創建全新聚會房間
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div 
        className={`sidebar-overlay ${isSidebarOpen ? 'active' : ''}`} 
        onClick={() => setIsSidebarOpen(false)}
      />

      <div className={`sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h3>選單</h3>
          <button className="sidebar-close-btn" onClick={() => setIsSidebarOpen(false)}>✕</button>
        </div>

        <div className="sidebar-info-block">
          <div className="info-row">
            <span className="label">目前房間</span>
            <span className="value">{groupName}</span>
          </div>
          <div className="info-row">
            <span className="label">身分</span>
            <span className="value">
              {currentUser || '未登入'}
              {isAdmin && <span className="admin-badge">Admin</span>}
            </span>
          </div>
        </div>

        <button 
          className="sidebar-btn primary"
          onClick={() => { 
            window.location.hash = ""; 
            setRoomModalOpen(true); 
            setIsSidebarOpen(false); 
          }}
        >
          返回封面頁 / 輸入新代碼
        </button>

        {!isAdmin && (
          <button 
            className="sidebar-btn glow"
            onClick={() => setAdminVerifyModalOpen(true)}
          >
            輸入密碼取得 Admin
          </button>
        )}

        {isAdmin ? (
          <button 
            className="sidebar-btn danger"
            onClick={handleDeleteCurrentRoom}
          >
            刪除目前日曆房間
          </button>
        ) : (
          <button 
            className="sidebar-btn warning"
            onClick={handleLeaveRoom}
          >
            退出該日曆
          </button>
        )}

        <div className="sidebar-divider"><span>我造訪過的聚會</span></div>

        {recentRooms.length === 0 ? (
          <div className="sidebar-empty">尚無歷史房間紀錄</div>
        ) : (
          recentRooms.map(room => (
            <div 
              key={room.id} 
              className={`sidebar-history-item ${room.id === currentRoomId ? 'active-room' : ''}`}
              onClick={() => { 
                setCurrentRoomId(room.id);
                window.location.hash = room.id;
                const saved = localStorage.getItem(`room_user_${room.id}`) || "";
                if (saved) setCurrentUser(saved);
                else setRoomModalOpen(true);
                setIsSidebarOpen(false); 
              }}
            >
              <strong>{room.name}</strong> {room.id === currentRoomId ? '(目前)' : ''}
            </div>
          ))
        )}
      </div>

      {adminVerifyModalOpen && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h2>驗證房主身分</h2>
            <p>請輸入此房間的房主密碼：</p>
            <input 
              type="password" 
              placeholder="輸入房主密碼" 
              value={inputAdminPassword}
              onChange={(e) => setInputAdminPassword(e.target.value)}
              autoFocus
            />
            <div className="modal-actions">
              <button className="confirm" onClick={handleVerifyAdmin}>確認解鎖</button>
              <button className="cancel" onClick={() => setAdminVerifyModalOpen(false)}>取消</button>
            </div>
          </div>
        </div>
      )}

      {birthdayModalOpen && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h2>設定房間生日星君</h2>
            <p>請選擇日期並輸入壽星名字：</p>
            
            <input 
              type="date" 
              value={birthdayDateInput}
              onChange={(e) => setBirthdayDateInput(e.target.value)}
            />
            
            <input 
              type="text" 
              placeholder="輸入壽星名字" 
              value={birthdayNameInput}
              onChange={(e) => setBirthdayNameInput(e.target.value)}
              autoComplete="off"
            />

            <div className="modal-actions">
              <button className="confirm" onClick={handleAddBirthday}>確定新增</button>
              <button className="cancel" onClick={() => setBirthdayModalOpen(false)}>取消</button>
            </div>
          </div>
        </div>
      )}

      <div className="app-wrapper">
        <div className="app-container">
          <button className="hamburger-btn" onClick={() => setIsSidebarOpen(true)}>
            <span></span>
            <span></span>
            <span></span>
          </button>

          <header className="app-header">
            <h1>{groupName}</h1>
            <p className="subtitle">
              乜水呀你：
              <strong>
                {currentUser || '-'} {isAdmin && <span className="admin-badge">Admin</span>}
              </strong>
            </p>
            
            <div className="room-share-bar">
              <span>房間代碼：<strong>{currentRoomId}</strong></span>
              <button onClick={handleCopyRoomCode} className="btn-share">
                複製房間代碼
              </button>
            </div>
          </header>

          <div className="calendar-header">
            <button className="btn-nav" onClick={() => setCurrentDate(new Date(year, month - 1, 1))}>
              &lt; 上個月
            </button>
            <h2>{year} 年 {month + 1} 月</h2>
            <button className="btn-nav" onClick={() => setCurrentDate(new Date(year, month + 1, 1))}>
              下個月 &gt;
            </button>
          </div>

          <div className="calendar-grid">
            <div className="weekday-header">
              {['日', '一', '二', '三', '四', '五', '六'].map(w => (
                <div key={w}>{w}</div>
              ))}
            </div>
            <div className="days-container">{calendarCells}</div>
          </div>

          <div className="legend">
            <div className="legend-left">
              <div className="legend-item">
                <span className="color-box most-free"></span> 好撚齊人 go
              </div>
              <div className="legend-item">
                <span className="color-box birthday"></span> 生日星君
              </div>
              <div className="legend-item">
                <span className="color-box normal"></span> 唔齊人 建議自私玩
              </div>
            </div>
            <button onClick={() => setBirthdayModalOpen(true)} className="btn-add-birthday">
              新增生日星君
            </button>
          </div>

          <hr className="divider" />

          <section className="members-section">
            <div className="members-header">
              <h3>已出現的蛋散</h3>
              <button onClick={clearAllData} className={`btn-reset-all ${!isAdmin ? 'hidden' : ''}`}>
                清空房間資料
              </button>
            </div>
            <ul className="members-list">
              {registeredMembers.length === 0 ? (
                <li className="member-item">目前尚無成員</li>
              ) : (
                registeredMembers.map(member => {
                  const isMe = member === currentUser;
                  return (
                    <li key={member} className={`member-item ${isMe ? 'is-me' : ''}`}>
                      <span>
                        <strong>{member}</strong> {isMe ? '(你)' : ''} 
                      </span>
                      {(isMe || isAdmin) && (
                        <div className="member-actions">
                          <button className="btn-edit" onClick={() => editMemberName(member)}>修改</button>
                          <button className="btn-delete" onClick={() => deleteMemberName(member)}>刪除</button>
                        </div>
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, doc, setDoc, getDoc, getDocs, 
  updateDoc, onSnapshot, query, addDoc, arrayUnion, increment 
} from 'firebase/firestore';
import { 
  getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken 
} from 'firebase/auth';
import { 
  Send, Plus, Home, MessageCircle, User as UserIcon, Heart, 
  MessageSquare, LogOut, Camera, X, Paperclip, UserPlus, 
  Users, Search, Settings as SettingsIcon, Globe, Palette, 
  Check, MoreVertical, Move, UserCheck, AlertCircle, 
  Share2, Eye, ThumbsUp, ThumbsDown, Hash, RefreshCw, LayoutList,
  Instagram, Facebook, Github, ExternalLink
} from 'lucide-react';

// --- Firebase Initialization ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// [CRITICAL] 고정된 App ID를 사용하여 코드 수정 시에도 데이터가 유지되도록 함
const appId = typeof __app_id !== 'undefined' ? __app_id : 'signal-sns-stable-v1';

// --- Constants & Languages ---
const LANGUAGES = {
  KR: { name: "한국어", feed: "피드", chat: "채팅", friends: "네트워크", settings: "설정", logout: "로그아웃", add: "친구 추가", search: "ID로 찾기", createChat: "채팅방 개설", editProfile: "프로필 편집", found: "유저를 찾았습니다!", notFound: "유저가 존재하지 않습니다.", invite: "초대하기", langSelect: "언어 선택", shareMsg: "링크가 복사되었습니다!", myChat: "나와의 채팅", selectFriends: "친구 선택", roomName: "방 이름", create: "만들기", emptyFeed: "표시할 피드가 없습니다.", refresh: "새로고침", autoLogin: "자동 로그인", detail: "상세 보기", postTitle: "제목", postDesc: "설명", shareTitle: "공유하기" },
  EN: { name: "English", feed: "Feed", chat: "Chat", friends: "Network", settings: "Settings", logout: "Logout", add: "Add Friend", search: "Search ID", createChat: "Create Chat", editProfile: "Edit Profile", found: "User found!", notFound: "User not found.", invite: "Invite", langSelect: "Select Language", shareMsg: "Link copied!", myChat: "My Notes", selectFriends: "Select Friends", roomName: "Room Name", create: "Create", emptyFeed: "No posts to show.", refresh: "Refresh", autoLogin: "Auto Login", detail: "Detail", postTitle: "Title", postDesc: "Description", shareTitle: "Share" }
};

const AppSignatureAvatar = ({ size = 40, color = "#6366F1", photoUrl = null, className = "" }) => (
  <div 
    style={{ width: size, height: size, backgroundColor: photoUrl ? 'transparent' : color }} 
    className={`rounded-[32%] flex items-center justify-center overflow-hidden shrink-0 shadow-inner border border-white/10 ${className} select-none`}
  >
    {photoUrl ? (
      <img src={photoUrl} alt="p" className="w-full h-full object-cover pointer-events-none select-none" draggable="false" />
    ) : (
      <div className="relative flex items-center justify-center w-full h-full">
        <div className="absolute w-[40%] h-[40%] bg-white/20 rounded-full -top-1 -right-1 blur-sm"></div>
        <UserIcon size={size * 0.5} className="text-white opacity-80" strokeWidth={3} />
      </div>
    )}
  </div>
);

export default function App() {
  const [view, setView] = useState('feed'); 
  const [user, setUser] = useState(null); 
  const [fUser, setFUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login');
  const [userIdInput, setUserIdInput] = useState(''); 
  const [nicknameInput, setNicknameInput] = useState('');
  const [selectedColor, setSelectedColor] = useState('#6366F1');
  const [authError, setAuthError] = useState(''); 
  const [isAutoLogin, setIsAutoLogin] = useState(true);

  const [posts, setPosts] = useState([]);
  const [channels, setChannels] = useState([]);
  const [currentChannel, setCurrentChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [lang, setLang] = useState('KR'); 
  const [searchUserId, setSearchUserId] = useState('');
  const [searchStatus, setSearchStatus] = useState(null); 
  const [foundUser, setFoundUser] = useState(null);
  const [myFriends, setMyFriends] = useState([]);

  const [rawImage, setRawImage] = useState(null);
  const [finalPhoto, setFinalPhoto] = useState(null);
  const [showCropModal, setShowCropModal] = useState(false);

  const [showPostModal, setShowPostModal] = useState(false);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [postFile, setPostFile] = useState(null);

  const [selectedPost, setSelectedPost] = useState(null);
  const [showShareModal, setShowShareModal] = useState(false);

  const [showCreateChatModal, setShowCreateChatModal] = useState(false);
  const [selectedFriendsForChat, setSelectedFriendsForChat] = useState([]);
  const [newChatRoomName, setNewChatRoomName] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [toast, setToast] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const scrollRef = useRef(null);
  const t = LANGUAGES[lang] || LANGUAGES.EN;

  // --- RULE 3: Auth Before Queries ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) { console.error("Auth Error", err); }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      setFUser(authUser);
      if (authUser) {
        const storedLogin = localStorage.getItem('signal_logged_in_uid');
        if (storedLogin === authUser.uid) {
          const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', authUser.uid);
          const docSnap = await getDoc(userRef);
          if (docSnap.exists()) {
            setUser({ ...docSnap.data(), uid: authUser.uid });
          }
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Firestore Listeners ---
  useEffect(() => {
    if (!fUser || !user) return;
    const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', fUser.uid);
    const unsub = onSnapshot(userRef, async (docSnap) => {
      if (docSnap.exists()) {
        const userData = { ...docSnap.data(), uid: fUser.uid };
        setUser(userData);
        if (userData.friends?.length > 0) {
          const usersRef = collection(db, 'artifacts', appId, 'public', 'data', 'users');
          const snap = await getDocs(usersRef);
          const friendsData = snap.docs
            .map(d => ({ uid: d.id, ...d.data() }))
            .filter(u => userData.friends.includes(u.uid));
          setMyFriends(friendsData);
        }
      }
    }, (err) => console.error("User Snapshot Error", err));
    return () => unsub();
  }, [fUser, user?.uid]);

  useEffect(() => {
    if (!user) return;
    const postsRef = collection(db, 'artifacts', appId, 'public', 'data', 'posts');
    const unsub = onSnapshot(postsRef, (snap) => {
      const p = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPosts(p.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    }, (err) => console.error("Posts Snapshot Error", err));
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const channelsRef = collection(db, 'artifacts', appId, 'public', 'data', 'channels');
    const unsub = onSnapshot(channelsRef, (snap) => {
      const c = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setChannels(c.filter(ch => ch.members && ch.members.includes(user.uid)));
    }, (err) => console.error("Channels Snapshot Error", err));
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user || !currentChannel) return;
    const msgsRef = collection(db, 'artifacts', appId, 'public', 'data', 'messages');
    const unsub = onSnapshot(msgsRef, (snap) => {
      const m = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const filtered = m.filter(msg => msg.channelId === currentChannel.id)
                        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      setMessages(filtered);
      setTimeout(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }, (err) => console.error("Messages Snapshot Error", err));
    return () => unsub();
  }, [user, currentChannel]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      showToast(t.refresh + "!");
    }, 600);
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    if (!fUser) return;
    const cleanId = userIdInput.trim().toLowerCase();
    const cleanName = nicknameInput.trim();

    const usersRef = collection(db, 'artifacts', appId, 'public', 'data', 'users');
    const snap = await getDocs(usersRef);
    const allUsers = snap.docs.map(d => ({ uid: d.id, ...d.data() }));

    if (authMode === 'signup') {
      if (allUsers.find(u => u.id === cleanId)) { setAuthError("ID EXISTS!"); return; }
      const userData = {
        id: cleanId,
        name: cleanName || cleanId,
        avatarColor: selectedColor,
        photoUrl: finalPhoto,
        friends: [],
        createdAt: new Date().toISOString()
      };
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', fUser.uid), userData);
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'channels'), {
        name: t.myChat,
        members: [fUser.uid],
        type: 'private_notes',
        createdAt: new Date().toISOString()
      });
      setUser({ ...userData, uid: fUser.uid });
    } else {
      const existing = allUsers.find(u => u.id === cleanId);
      if (!existing) { setAuthError("NOT FOUND!"); return; }
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', fUser.uid), { ...existing });
      setUser({ ...existing, uid: fUser.uid });
    }

    if (isAutoLogin) {
      localStorage.setItem('signal_logged_in_uid', fUser.uid);
    }
    setAuthError('');
  };

  const handleLogout = () => {
    localStorage.removeItem('signal_logged_in_uid');
    setUser(null);
    auth.signOut();
  };

  const handleCreatePost = async () => {
    if (!newPostContent.trim() && !postFile) return;
    const postData = {
      author: user.name,
      uid: user.uid,
      avatarColor: user.avatarColor,
      photoUrl: user.photoUrl,
      title: newPostTitle.trim() || "Signal Update",
      content: newPostContent.trim(),
      attachedFile: postFile,
      likes: 0,
      dislikes: 0,
      views: 0,
      createdAt: new Date().toISOString()
    };
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'posts'), postData);
    setNewPostTitle('');
    setNewPostContent('');
    setPostFile(null);
    setShowPostModal(false);
    showToast("Signal Sent!");
  };

  const handleViewPost = async (post) => {
    setSelectedPost(post);
    const postRef = doc(db, 'artifacts', appId, 'public', 'data', 'posts', post.id);
    await updateDoc(postRef, { views: increment(1) });
  };

  const handleShare = (platform, post) => {
    const url = `https://signal.app/p/${post.id}`;
    if (platform === 'link') {
      navigator.clipboard.writeText(url);
      showToast(t.shareMsg);
    } else {
      showToast(`${platform.toUpperCase()} Sharing...`);
    }
  };

  const handleReaction = async (postId, type) => {
    const postRef = doc(db, 'artifacts', appId, 'public', 'data', 'posts', postId);
    await updateDoc(postRef, { [type]: increment(1) });
  };

  const onFileChange = (e, target) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => { 
        if (target === 'profile') { setRawImage(ev.target.result); setShowCropModal(true); }
        else { setPostFile(ev.target.result); }
      };
      reader.readAsDataURL(file);
    }
  };

  if (loading) return <div className="h-screen bg-[#111214] flex items-center justify-center text-white font-black uppercase tracking-tighter">Signal Syncing...</div>;

  return (
    <div className="h-screen bg-[#1e1f22] text-[#dbdee1] flex overflow-hidden font-sans select-none">
      {toast && (
        <div className="fixed top-10 left-1/2 -translate-x-1/2 z-[1000] bg-indigo-500 text-white px-8 py-3 rounded-full font-black uppercase shadow-2xl animate-in slide-in-from-top-4">
          {toast}
        </div>
      )}

      {!user && (
        <div className="fixed inset-0 bg-[#1e1f22] z-50 flex items-center justify-center p-6">
          <div className="bg-[#2b2d31] w-full max-w-md p-10 rounded-[40px] shadow-2xl border border-indigo-500/20 text-center">
            <div className="flex flex-col items-center mb-8">
              <AppSignatureAvatar size={100} color={selectedColor} photoUrl={finalPhoto} className="mb-6 border-4 border-[#2b2d31]" />
              <div className="flex bg-[#1e1f22] p-1 rounded-xl border border-[#3f4147]">
                <button onClick={() => setAuthMode('login')} className={`px-6 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${authMode === 'login' ? 'bg-indigo-500 text-white shadow-lg' : 'text-gray-500'}`}>Login</button>
                <button onClick={() => setAuthMode('signup')} className={`px-6 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${authMode === 'signup' ? 'bg-indigo-500 text-white shadow-lg' : 'text-gray-500'}`}>Sign Up</button>
              </div>
            </div>
            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === 'signup' && (
                <>
                  <div className="flex gap-2 justify-center mb-4 text-left">
                    {['#6366F1', '#F43F5E', '#10B981', '#F59E0B', '#8B5CF6'].map(c => (
                      <button key={c} type="button" onClick={()=>setSelectedColor(c)} className={`w-6 h-6 rounded-full ${selectedColor === c ? 'ring-2 ring-white scale-110' : 'opacity-40'}`} style={{backgroundColor: c}} />
                    ))}
                    <input id="profile-up" type="file" className="hidden" accept="image/*" onChange={(e)=>onFileChange(e, 'profile')} />
                    <button type="button" onClick={()=>document.getElementById('profile-up').click()} className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white"><Camera size={12}/></button>
                  </div>
                  <input value={nicknameInput} onChange={e=>setNicknameInput(e.target.value)} placeholder="NICKNAME" className="w-full bg-[#1e1f22] border border-[#3f4147] rounded-2xl p-4 text-white outline-none focus:border-indigo-500 font-bold" required />
                </>
              )}
              <input value={userIdInput} onChange={e=>setUserIdInput(e.target.value)} placeholder="USER ID" className="w-full bg-[#1e1f22] border border-[#3f4147] rounded-2xl p-4 text-white outline-none focus:border-indigo-500 font-bold" required />
              
              <div className="flex items-center gap-2 px-2 py-1 justify-center">
                <button 
                  type="button" 
                  onClick={() => setIsAutoLogin(!isAutoLogin)}
                  className={`w-10 h-6 rounded-full relative transition-colors ${isAutoLogin ? 'bg-indigo-500' : 'bg-white/10'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${isAutoLogin ? 'left-5' : 'left-1'}`} />
                </button>
                <span className="text-[10px] font-black uppercase text-gray-400">{t.autoLogin}</span>
              </div>

              {authError && <div className="text-rose-500 text-[10px] font-black text-center animate-bounce uppercase">{authError}</div>}
              <button type="submit" className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-xl transition-all text-lg uppercase tracking-widest active:scale-95">CONTINUE</button>
            </form>
          </div>
        </div>
      )}

      {user && (
        <>
          <nav className="w-20 bg-[#111214] flex flex-col items-center py-8 border-r border-[#2b2d31] shrink-0">
            <div className="w-10 h-10 bg-indigo-500 rounded-2xl flex items-center justify-center text-white font-black shadow-lg shadow-indigo-500/20">S</div>
            <div className="flex flex-col gap-6 flex-1 mt-12">
              <button onClick={() => setView('feed')} className={`p-3 rounded-2xl transition-all ${view === 'feed' ? 'bg-indigo-500 text-white' : 'text-gray-500 hover:text-gray-300'}`}><Home size={24} /></button>
              <button onClick={() => setView('chat')} className={`p-3 rounded-2xl transition-all ${view === 'chat' ? 'bg-indigo-500 text-white' : 'text-gray-500 hover:text-gray-300'}`}><MessageCircle size={24} /></button>
              <button onClick={() => setView('friends')} className={`p-3 rounded-2xl transition-all ${view === 'friends' ? 'bg-indigo-500 text-white' : 'text-gray-500 hover:text-gray-300'}`}><UserPlus size={24} /></button>
              <button onClick={() => setView('settings')} className={`p-3 rounded-2xl transition-all ${view === 'settings' ? 'bg-indigo-500 text-white' : 'text-gray-500 hover:text-gray-300'}`}><SettingsIcon size={24} /></button>
            </div>
            <div className="mt-auto flex flex-col items-center gap-6 w-full">
              <AppSignatureAvatar size={48} color={user.avatarColor} photoUrl={user.photoUrl} className="border-2 border-indigo-500/50" />
              <button onClick={handleLogout} className="p-2 text-gray-500 hover:text-rose-500"><LogOut size={20} /></button>
            </div>
          </nav>

          <main className="flex-1 bg-[#313338] overflow-hidden relative">
            {view === 'feed' && (
              <div className="flex-1 h-full overflow-y-auto p-6 space-y-6 flex flex-col items-center pb-24 no-scrollbar">
                <div className="w-full max-w-lg flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-black text-white uppercase border-l-4 border-indigo-500 pl-4 text-left">{t.feed}</h2>
                  <button onClick={handleRefresh} disabled={isRefreshing} className={`p-2 rounded-xl bg-white/5 text-gray-400 hover:text-white transition-all ${isRefreshing ? 'animate-spin' : ''}`}>
                    <RefreshCw size={20}/>
                  </button>
                </div>

                {posts.length === 0 ? (
                  <div className="w-full max-w-lg flex flex-col items-center justify-center py-20 bg-[#2b2d31] rounded-[32px] border border-dashed border-[#3f4147] opacity-40">
                    <LayoutList size={48} className="mb-4 text-gray-500" />
                    <span className="font-black uppercase tracking-widest text-xs">{t.emptyFeed}</span>
                  </div>
                ) : (
                  posts.map(post => (
                    <div key={post.id} onClick={() => handleViewPost(post)} className="w-full max-w-lg bg-[#2b2d31] rounded-[32px] p-6 border border-[#35373c] shadow-lg cursor-pointer hover:border-indigo-500/50 transition-all group">
                      <div className="flex items-center justify-between mb-4 text-left">
                        <div className="flex items-center gap-3">
                          <AppSignatureAvatar size={40} color={post.avatarColor} photoUrl={post.photoUrl} />
                          <div>
                            <div className="font-black text-white uppercase text-sm leading-tight">{post.author}</div>
                            <div className="text-[8px] text-gray-500 uppercase font-black">Connected</div>
                          </div>
                        </div>
                        <MoreVertical size={16} className="text-gray-600 group-hover:text-white"/>
                      </div>
                      <div className="text-left mb-4">
                        <h3 className="text-indigo-400 font-black uppercase text-[10px] mb-1 tracking-widest">{post.title}</h3>
                        <p className="text-gray-200 font-bold text-sm leading-relaxed line-clamp-3 whitespace-pre-wrap">{post.content}</p>
                      </div>
                      {post.attachedFile && <img src={post.attachedFile} className="w-full h-48 object-cover rounded-2xl mb-4" alt="p" />}
                      <div className="flex items-center justify-between border-t border-white/5 pt-4">
                        <div className="flex gap-4">
                          <button onClick={(e)=>{e.stopPropagation(); handleReaction(post.id, 'likes');}} className="flex items-center gap-1.5 text-gray-500 hover:text-indigo-400"><ThumbsUp size={16}/> <span className="text-[10px] font-black">{post.likes || 0}</span></button>
                          <div className="flex items-center gap-1.5 text-gray-600"><Eye size={16}/> <span className="text-[10px] font-black">{post.views || 0}</span></div>
                        </div>
                        <button onClick={(e)=>{e.stopPropagation(); handleShare('link', post);}} className="text-gray-500 hover:text-white"><Share2 size={18}/></button>
                      </div>
                    </div>
                  ))
                )}
                <button onClick={() => setShowPostModal(true)} className="fixed bottom-10 right-10 bg-indigo-500 text-white w-16 h-16 rounded-full shadow-2xl flex items-center justify-center transform hover:scale-110 active:scale-95 transition-all z-20"><Plus size={32} /></button>
              </div>
            )}

            {view === 'friends' && (
              <div className="p-10 max-w-xl mx-auto space-y-8 text-left">
                <h2 className="text-2xl font-black text-white uppercase border-l-4 border-indigo-500 pl-4">{t.friends}</h2>
                <div className="flex gap-2">
                  <input value={searchUserId} onChange={e=>setSearchUserId(e.target.value)} placeholder={t.search} className="flex-1 bg-[#2b2d31] rounded-2xl p-4 text-white font-bold outline-none" />
                  <button onClick={async () => {
                    const snap = await getDocs(collection(db, 'artifacts', appId, 'public', 'data', 'users'));
                    const found = snap.docs.find(d => d.data().id === searchUserId.toLowerCase() && d.id !== user.uid);
                    if (found) { setFoundUser({ uid: found.id, ...found.data() }); setSearchStatus('found'); }
                    else { setSearchStatus('not_found'); }
                  }} className="bg-indigo-500 p-4 rounded-2xl text-white"><Search/></button>
                </div>
                {searchStatus === 'found' && foundUser && (
                  <div className="bg-[#2b2d31] p-6 rounded-3xl flex items-center justify-between">
                    <div className="flex items-center gap-4"><AppSignatureAvatar size={40} color={foundUser.avatarColor} photoUrl={foundUser.photoUrl}/><span className="font-black text-white">{foundUser.name}</span></div>
                    <button onClick={async () => {
                      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', user.uid), { friends: arrayUnion(foundUser.uid) });
                      setSearchStatus(null); showToast("Added!");
                    }} className="bg-indigo-500 px-4 py-2 rounded-xl text-xs font-black text-white">ADD</button>
                  </div>
                )}
              </div>
            )}

            {view === 'chat' && (
              <div className="h-full flex items-center justify-center opacity-40 font-black uppercase tracking-widest">
                <MessageCircle size={48} className="mr-4"/> {t.chat} Coming Soon
              </div>
            )}

            {view === 'settings' && (
              <div className="p-10 max-w-xl mx-auto space-y-8 text-left">
                <h2 className="text-2xl font-black text-white uppercase border-l-4 border-indigo-500 pl-4">{t.settings}</h2>
                <div className="bg-[#2b2d31] p-8 rounded-[40px] space-y-4">
                  <label className="text-[10px] font-black text-gray-500 uppercase">{t.langSelect}</label>
                  <select value={lang} onChange={(e)=>setLang(e.target.value)} className="w-full bg-[#1e1f22] p-4 rounded-2xl text-white font-bold outline-none">
                    <option value="KR">한국어</option>
                    <option value="EN">English</option>
                  </select>
                </div>
              </div>
            )}
          </main>
        </>
      )}

      {selectedPost && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[500] flex items-center justify-center p-6 animate-in fade-in zoom-in-95">
          <div className="bg-[#2b2d31] w-full max-w-2xl rounded-[40px] overflow-hidden border border-[#35373c] flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3 text-left">
                <AppSignatureAvatar size={40} color={selectedPost.avatarColor} photoUrl={selectedPost.photoUrl} />
                <div>
                  <div className="font-black text-white uppercase text-sm">{selectedPost.author}</div>
                  <div className="text-[10px] text-gray-500 font-black uppercase">Signal Post</div>
                </div>
              </div>
              <button onClick={() => setSelectedPost(null)} className="text-gray-400 hover:text-white"><X/></button>
            </div>
            <div className="flex-1 overflow-y-auto p-8 text-left space-y-6 no-scrollbar">
              {selectedPost.attachedFile && <img src={selectedPost.attachedFile} className="w-full rounded-3xl shadow-xl" alt="attached" />}
              <div>
                <h2 className="text-indigo-400 font-black text-2xl uppercase tracking-tighter mb-4">{selectedPost.title}</h2>
                <p className="text-gray-200 font-bold leading-relaxed whitespace-pre-wrap">{selectedPost.content}</p>
              </div>
              <div className="flex items-center gap-6 pt-6 border-t border-white/5">
                <div className="flex items-center gap-2 text-indigo-400"><Eye size={20}/> <span className="font-black text-lg">{selectedPost.views || 0}</span></div>
                <div className="flex items-center gap-2 text-rose-500"><Heart size={20}/> <span className="font-black text-lg">{selectedPost.likes || 0}</span></div>
              </div>
            </div>
            <div className="p-6 bg-[#1e1f22]/50 border-t border-white/5">
              <button onClick={()=>setShowShareModal(true)} className="w-full bg-indigo-500 text-white font-black py-4 rounded-3xl uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95">
                <Share2 size={20}/> {t.shareTitle}
              </button>
            </div>
          </div>
        </div>
      )}

      {showShareModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[600] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-[#2b2d31] w-full max-w-sm rounded-[40px] p-10 text-center border border-[#35373c]">
              <div className="flex justify-between items-center mb-10 text-left">
                 <h2 className="text-2xl font-black text-white uppercase">{t.shareTitle}</h2>
                 <button onClick={()=>setShowShareModal(false)} className="text-gray-400 hover:text-white"><X/></button>
              </div>
              <div className="grid grid-cols-3 gap-6">
                 {[
                   { id: 'link', icon: <ExternalLink size={24}/>, color: 'bg-gray-500' },
                   { id: 'kakao', icon: <MessageCircle size={24}/>, color: 'bg-yellow-400 text-black' },
                   { id: 'instagram', icon: <Instagram size={24}/>, color: 'bg-pink-500' },
                   { id: 'facebook', icon: <Facebook size={24}/>, color: 'bg-blue-600' },
                   { id: 'github', icon: <Github size={24}/>, color: 'bg-slate-800' }
                 ].map(plat => (
                   <button key={plat.id} onClick={() => { handleShare(plat.id, selectedPost); if(plat.id==='link') setShowShareModal(false); }} className="flex flex-col items-center gap-2 group">
                     <div className={`w-14 h-14 ${plat.color} rounded-2xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform`}>
                        {plat.icon}
                     </div>
                     <span className="text-[10px] font-black uppercase text-gray-500">{plat.id}</span>
                   </button>
                 ))}
              </div>
           </div>
        </div>
      )}

      {showPostModal && (
        <div className="fixed inset-0 bg-black/95 z-[400] flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-[#2b2d31] w-full max-w-lg rounded-[40px] p-10 border border-[#35373c]">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-3xl font-black text-white uppercase">{t.feed}</h2>
              <button onClick={() => setShowPostModal(false)} className="text-gray-400 hover:text-white"><X/></button>
            </div>
            <div className="space-y-4">
               <input value={newPostTitle} onChange={e=>setNewPostTitle(e.target.value)} placeholder={t.postTitle} className="w-full bg-[#1e1f22] rounded-2xl p-4 text-white font-black uppercase outline-none focus:border-indigo-500 text-xs text-left" />
               <textarea value={newPostContent} onChange={e=>setNewPostContent(e.target.value)} placeholder={t.postDesc} className="w-full bg-[#1e1f22] rounded-[32px] p-8 text-white min-h-[150px] outline-none border border-[#3f4147] focus:border-indigo-500 font-bold resize-none text-left" />
            </div>
            <div className="flex gap-4 mt-4">
               <button onClick={()=>document.getElementById('post-file-up').click()} className="p-5 bg-white/5 rounded-2xl text-gray-400">
                  <Paperclip size={24}/>
                  <input id="post-file-up" type="file" className="hidden" accept="image/*" onChange={(e)=>onFileChange(e, 'post')} />
               </button>
               <button onClick={handleCreatePost} className="flex-1 bg-indigo-500 py-5 rounded-[24px] text-white font-black uppercase shadow-xl tracking-widest transition-all active:scale-95">SEND SIGNAL</button>
            </div>
          </div>
        </div>
      )}

      {showCropModal && (
        <div className="fixed inset-0 z-[1000] flex flex-col items-center justify-center p-6 bg-black animate-in fade-in">
          <div className="w-64 h-64 rounded-[32%] overflow-hidden border-4 border-indigo-500 mb-8 shadow-[0_0_50px_rgba(99,102,241,0.5)]">
            <img src={rawImage} className="w-full h-full object-cover" alt="crop" />
          </div>
          <div className="flex gap-4">
            <button onClick={()=>{setFinalPhoto(rawImage); setShowCropModal(false);}} className="bg-indigo-500 text-white font-black px-10 py-4 rounded-2xl uppercase transition-all active:scale-95">SET</button>
            <button onClick={()=>setShowCropModal(false)} className="bg-white/10 text-white font-black px-10 py-4 rounded-2xl uppercase transition-all active:scale-95">X</button>
          </div>
        </div>
      )}
    </div>
  );
}

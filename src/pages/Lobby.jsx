import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { rtdb, db } from '../firebase';
import { ref, onValue, update, remove, onDisconnect, set, get, off } from 'firebase/database';
import { doc, getDoc } from 'firebase/firestore';
import { useGame } from '../context/GameContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Users, Play, LogOut, Check, ShieldAlert, Loader2 } from 'lucide-react';

const Lobby = () => {
  const { roomId } = useParams();
  const { user } = useGame();
  const navigate = useNavigate();
  
  const [roomData, setRoomData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  // قائمة الكلمات السرية (Secret Topics)
  const secretWords = ["قلم", "موزة", "طيارة", "بنك", "حمام", "مدرسة", "مستشفى", "قهوة", "ساعة", "نظارة", "موبايل"];

  useEffect(() => {
    if (!user || !roomId) return;

    const roomRef = ref(rtdb, `rooms/${roomId}`);

    // 1. تسجيل اللاعب في قائمة الانتظار فور دخول الصفحة
    const joinLobby = async () => {
      const snap = await get(roomRef);
      if (snap.exists()) {
        const data = snap.val();
        
        // التحقق من السعة قبل الدخول
        const currentPlayers = data.players ? Object.keys(data.players).length : 0;
        const isAlreadyIn = data.players && data.players[user.uid];

        if (!isAlreadyIn && currentPlayers >= data.maxPlayers) {
          alert("عذراً.. هذه الثغرة اكتملت سعتها!");
          navigate('/dashboard');
          return;
        }

        // جلب اسم اللاعب من فيرستور
        const playerDoc = await getDoc(doc(db, "players", user.uid));
        const username = playerDoc.exists() ? playerDoc.data().username : "لاعب مجهول";

        // إضافة اللاعب للـ RTDB
        const playerRef = ref(rtdb, `rooms/${roomId}/players/${user.uid}`);
        await set(playerRef, {
          id: user.uid,
          name: username,
          isHost: data.hostId === user.uid,
          votes: 0
        });

        // حماية: حذف اللاعب تلقائياً لو فصل النت أو قفل الصفحة
        onDisconnect(playerRef).remove();
      } else {
        navigate('/dashboard');
      }
    };

    joinLobby();

    // 2. الاستماع اللحظي لتحديثات الغرفة
    const unsub = onValue(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setRoomData(data);
        
        // التحويل التلقائي لصفحة اللعبة عند البداية
        if (data.status === "playing") {
          navigate(`/game/${roomId}`);
        }
      } else {
        navigate('/dashboard');
      }
    });

    return () => off(roomRef);
  }, [roomId, user, navigate]);

  // دالة بدء اللعبة (للمضيف فقط)
  const handleStartGame = async () => {
    const playersKeys = Object.keys(roomData.players || {});
    
    if (playersKeys.length < 3) {
      alert("يجب تواجد 3 لاعبين على الأقل لفتح الثغرة!");
      return;
    }

    setIsStarting(true);
    try {
      // اختيار الكلمة السرية والمحتال عشوائياً
      const randomWord = secretWords[Math.floor(Math.random() * secretWords.length)];
      const imposterId = playersKeys[Math.floor(Math.random() * playersKeys.length)];

      await update(ref(rtdb, `rooms/${roomId}`), {
        status: "playing",
        imposterId: imposterId,
        secretWord: randomWord,
        timeLeft: 180, // 3 دقائق
        currentRound: 1,
        entityMessage: "لقد بدأت اللعبة.. أمامكم 10 ثوانٍ لقراءة التعليمات!"
      });
    } catch (error) {
      alert("فشل في بدء اللعبة.. حاول مرة أخرى.");
      setIsStarting(false);
    }
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLeave = async () => {
    if (window.confirm("هل تريد حقاً مغادرة هذه الثغرة؟")) {
      await remove(ref(rtdb, `rooms/${roomId}/players/${user.uid}`));
      navigate('/dashboard');
    }
  };

  if (!roomData) return (
    <div className="h-screen bg-void flex items-center justify-center">
      <Loader2 className="text-gold animate-spin" size={40} />
    </div>
  );

  const playersList = Object.values(roomData.players || {});

  return (
    <div className="min-h-screen bg-[#050505] text-white font-tajawal p-6">
      <div className="max-w-6xl mx-auto">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-center mb-12 gap-6 bg-dark-surface/50 p-8 rounded-[2.5rem] border border-white/5 shadow-2xl">
          <button onClick={handleLeave} className="flex items-center gap-2 text-gray-500 hover:text-red-500 transition-colors font-bold order-2 md:order-1">
            <LogOut size={20}/> مغادرة الثغرة
          </button>
          
          <div className="text-center md:text-right order-1 md:order-2">
            <h1 className="text-4xl font-black text-gold mb-1">{roomData.roomName}</h1>
            <p className="text-gray-500 font-bold uppercase tracking-widest text-xs">
              نمط اللعب: الامبوستر | السعة: {playersList.length} / {roomData.maxPlayers}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* كارت شفرة البعد */}
          <div className="lg:col-span-1">
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-dark-surface border-2 border-gold/20 p-8 rounded-[3rem] text-center shadow-[0_0_50px_rgba(212,175,55,0.05)]">
              <p className="text-[10px] font-black text-gold uppercase tracking-[0.3em] mb-4">شفرة البعد المفقود</p>
              <div className="bg-black/60 p-6 rounded-2xl border border-white/5 mb-6">
                <span className="text-4xl font-black text-white block tracking-widest italic">{roomId}</span>
                <p className="text-[9px] text-gray-600 font-bold mt-2 uppercase">أرسلها لرفاقك للعبور</p>
              </div>
              <button 
                onClick={handleCopyId}
                className={`w-full py-5 rounded-2xl flex items-center justify-center gap-3 font-black transition-all ${copied ? 'bg-green-500/20 text-green-500 border border-green-500/50' : 'bg-gold text-black hover:bg-gold-light shadow-lg shadow-gold/20'}`}
              >
                {copied ? <Check size={22}/> : <Copy size={22}/>}
                {copied ? "تم النسخ بنجاح" : "نسخ شفرة الثغرة"}
              </button>
            </motion.div>
          </div>

          {/* قائمة اللاعبين المتواجدين */}
          <div className="lg:col-span-2 bg-dark-surface border border-white/5 p-8 rounded-[3rem] relative min-h-[500px] shadow-2xl">
            <div className="flex items-center justify-between mb-10 border-b border-white/5 pb-6">
               <div className="flex gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">انتظار بقية الكيانات</span>
               </div>
               <h2 className="text-2xl font-black flex items-center gap-3 text-right">اللاعبين المتصلين <Users className="text-gold" /></h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" dir="rtl">
              <AnimatePresence>
                {playersList.map((p) => (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }} 
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    key={p.id} 
                    className="flex items-center gap-4 bg-white/5 p-4 rounded-2xl border border-white/5 hover:border-gold/30 transition-all"
                  >
                    <div className="w-14 h-14 bg-gradient-to-br from-gold to-gold-light rounded-2xl rotate-3 flex items-center justify-center text-black font-black text-2xl shadow-lg">
                      {p.name[0].toUpperCase()}
                    </div>
                    <div className="text-right">
                      <p className="font-black text-xl text-white">{p.name} {p.id === user.uid && <span className="text-xs text-gray-600">(أنت)</span>}</p>
                      {p.isHost && (
                        <p className="text-[10px] text-gold font-black uppercase flex items-center gap-1 justify-end">
                          <ShieldAlert size={12}/> سيد الغرفة
                        </p>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* زر البدء للمضيف */}
            {user.uid === roomData.hostId && (
              <div className="absolute bottom-10 left-10 right-10">
                <button 
                  onClick={handleStartGame} 
                  disabled={isStarting}
                  className="w-full bg-white text-black font-black py-5 rounded-2xl flex items-center justify-center gap-4 hover:bg-gold transition-all shadow-xl shadow-white/5 group active:scale-95 disabled:opacity-50"
                >
                  {isStarting ? (
                    <Loader2 size={24} className="animate-spin" />
                  ) : (
                    <Play size={24} className="group-hover:fill-current" />
                  )}
                  {isStarting ? "جاري فتح البوابة..." : "بدء المعركة الآن"}
                </button>
                <p className="text-center text-gray-500 text-xs mt-4 font-bold italic tracking-wide">
                  * الحد الأدنى لبدء اللعب هو 3 لاعبين
                </p>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default Lobby;
import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { rtdb } from '../firebase';
import { ref, onValue, update, remove, off } from 'firebase/database';
import { useGame } from '../context/GameContext';
import { motion, AnimatePresence } from 'framer-motion';
import useSound from 'use-sound';
import entitySfx from '../assets/entity-sound.mp3';

import { 
  Skull, Timer, Users, ShieldAlert, Trophy, Loader2, 
  LogOut, Mic, MicOff, Radio, Menu, X, Zap, ExternalLink, AlertCircle, Ghost
} from 'lucide-react';

// --- لوحة التحكم (تقدر تغير الأوقات هنا وهتسمع في الجيم كله) ---
const GAME_CONFIG = {
  ROUND_TIME: 180,   // وقت الجولة
  VOTE_TIME: 30,    // وقت التصويت
  MAX_ROUNDS: 3,    // أقصى عدد جولات
  SYNC_DELAY: 4000  // وقت التهيئة
};

const Game = () => {
  const { roomId } = useParams();
  const { user } = useGame();
  const navigate = useNavigate();
  
  const [roomData, setRoomData] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [votedFor, setVotedFor] = useState(null); // التصويت المحلي
  const [isSyncing, setIsSyncing] = useState(true);
  const [toast, setToast] = useState({ show: false, msg: "" });
  const [roundTitle, setRoundTitle] = useState("");

  const [playSfx] = useSound(entitySfx);
  const DISCORD_LINK = "https://discord.gg/uTKFcQnW";

  const showToast = (msg) => {
    setToast({ show: true, msg });
    setTimeout(() => setToast({ show: false, msg: "" }), 4000);
  };

  // 1. مراقبة البيانات والمزامنة
  useEffect(() => {
    if (!user || !roomId) return;
    const roomRef = ref(rtdb, `rooms/${roomId}`);
    const syncTimeout = setTimeout(() => setIsSyncing(false), GAME_CONFIG.SYNC_DELAY);

    const unsub = onValue(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        
        // التحقق من حالة اللعب ونقص العدد
        const aliveOnes = Object.values(data.players || {}).filter(p => p.isAlive !== false);
        if (aliveOnes.length < 2 || !data.players[data.imposterId]) {
          showToast("انهار البعد! أحد الكيانات غادر المعركة.");
          setTimeout(() => { remove(roomRef); navigate('/dashboard'); }, 3000);
          return;
        }

        // تصفير التصويت المحلي عند العودة لحالة اللعب (حل مشكلة الجولة التانية)
        if (data.status === "playing" && roomData?.status === "voting") {
            setVotedFor(null);
        }

        // أنيميشن الجولات والصوت
        if (data.status !== roomData?.status) {
            playSfx();
            setRoundTitle(data.status === "voting" ? "بدء التصويت" : `الجولة ${data.currentRound || 1}`);
            setTimeout(() => setRoundTitle(""), 3000);
        }

        setRoomData(data);
      } else {
        navigate('/dashboard');
      }
    });

    return () => { off(roomRef); clearTimeout(syncTimeout); };
  }, [roomId, user?.uid, isSyncing, roomData?.status]);

  // 2. منطق إدارة الجولات والوقت (Host Only)
  useEffect(() => {
    if (!roomData || user.uid !== roomData.hostId || isSyncing) return;

    const gameInterval = setInterval(async () => {
      const newTime = (roomData.timeLeft || 0) - 1;

      if (roomData.status === "playing") {
        if (newTime <= 0) {
          await update(ref(rtdb, `rooms/${roomId}`), { 
            status: "voting", 
            timeLeft: GAME_CONFIG.VOTE_TIME 
          });
        } else {
          // اختيار متحدثين كل 20 ثانية
          if (newTime % 20 === 0 && newTime > 5) {
            const alivePlayers = Object.values(roomData.players).filter(p => p.isAlive !== false);
            const p1 = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
            const p2 = alivePlayers.filter(p => p.id !== p1.id)[Math.floor(Math.random() * (alivePlayers.length - 1))];
            if (p1 && p2) {
              await update(ref(rtdb, `rooms/${roomId}`), { 
                activeSpeakers: { p1: p1.id, p1Name: p1.name, p2: p2.id, p2Name: p2.name } 
              });
            }
          }
          await update(ref(rtdb, `rooms/${roomId}`), { timeLeft: newTime });
        }
      } 
      
      else if (roomData.status === "voting" && newTime <= 0) {
        // --- معالجة نتائج التصويت بدقة ---
        const playersArr = Object.values(roomData.players);
        const updates = {};
        
        // تصفير التصويت ومعاقبة الكسالى
        playersArr.forEach(p => {
          if (p.isAlive !== false && !p.hasVoted) updates[`players/${p.id}/isAlive`] = false;
          updates[`players/${p.id}/votes`] = 0;
          updates[`players/${p.id}/hasVoted`] = false;
        });

        // تحديد المطرود
        const maxVotes = Math.max(...playersArr.map(p => p.votes || 0));
        const target = playersArr.find(p => p.votes === maxVotes && maxVotes > 0);

        if (target) {
          updates[`players/${target.id}/isAlive`] = false;
          if (target.id === roomData.imposterId) {
            updates.status = "finished";
            updates.winner = "innocents";
          }
        }

        // الانتقال للجولة التالية
        const currentRound = roomData.currentRound || 1;
        if (updates.status !== "finished") {
          if (currentRound >= GAME_CONFIG.MAX_ROUNDS) {
            updates.status = "finished";
            updates.winner = "imposter";
          } else {
            updates.status = "playing";
            updates.timeLeft = GAME_CONFIG.ROUND_TIME;
            updates.currentRound = currentRound + 1;
          }
        }
        await update(ref(rtdb, `rooms/${roomId}`), updates);
      } else {
        await update(ref(rtdb, `rooms/${roomId}`), { timeLeft: newTime });
      }
    }, 1000);

    return () => clearInterval(gameInterval);
  }, [roomData?.timeLeft, roomData?.status, isSyncing]);

  const handleVote = async (targetId) => {
    if (votedFor || roomData.status !== "voting" || roomData.players[user.uid].isAlive === false) return;
    const currentVotes = (roomData.players[targetId].votes || 0) + 1;
    await update(ref(rtdb, `rooms/${roomId}`), {
      [`players/${targetId}/votes`]: currentVotes,
      [`players/${user.uid}/hasVoted`]: true
    });
    setVotedFor(roomData.players[targetId].name);
    showToast(`تم إرسال صوتك ضد ${roomData.players[targetId].name}`);
  };

  if (isSyncing || !roomData) return <div className="h-screen bg-black flex flex-col items-center justify-center font-tajawal"><Loader2 size={60} className="text-gold animate-spin mb-4" /><h2 className="text-gold font-black text-2xl animate-pulse italic uppercase tracking-widest">Breaching Reality...</h2></div>;

  // تعريف المتغيرات قبل الاستخدام في الـ UI
  const isImposter = roomData.imposterId === user.uid;
  const myData = roomData.players[user.uid];
  const isAlive = myData?.isAlive !== false;
  const playersList = Object.values(roomData.players || {});

  return (
    <div className="h-screen bg-[#050505] text-white font-tajawal flex flex-col overflow-hidden relative selection:bg-gold/30">
      
      {/* Toast Notification */}
      <AnimatePresence>{toast.show && <motion.div initial={{ y: -100 }} animate={{ y: 20 }} exit={{ y: -100 }} className="fixed top-0 left-1/2 -translate-x-1/2 z-[2000] bg-gold/10 border border-gold/50 backdrop-blur-xl p-4 rounded-2xl flex items-center gap-3 shadow-2xl"><AlertCircle className="text-gold" size={20} /><span className="text-white font-bold text-sm">{toast.msg}</span></motion.div>}</AnimatePresence>

      {/* Round Animation */}
      <AnimatePresence>{roundTitle && <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.5, opacity: 0 }} className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-xl"><div className="text-center"><motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity }} className="mb-4 inline-block"><Zap size={60} className="text-gold" /></motion.div><h1 className="text-6xl md:text-8xl font-black text-gold italic tracking-tighter uppercase">{roundTitle}</h1></div></motion.div>}</AnimatePresence>

      {/* Header */}
      <header className="p-4 md:p-6 flex justify-between items-center border-b border-white/5 bg-black/40 backdrop-blur-md z-[900]">
        <div className="flex items-center gap-3">
          <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden text-gold p-2 bg-white/5 rounded-xl"><Menu size={24}/></button>
          <div className="text-right">
            <h2 className="font-black text-gold text-lg md:text-2xl italic tracking-tighter uppercase">Rift Zone</h2>
            <p className="text-[10px] text-gray-500 font-black uppercase tracking-[0.3em]">الجولة {roomData.currentRound || 1} / 3</p>
          </div>
        </div>
        <div className={`flex items-center gap-4 px-6 py-2 rounded-2xl border transition-all duration-500 ${roomData.status === 'voting' ? 'bg-red-500/10 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.2)]' : 'bg-gold/5 border-gold/20'}`}><Timer size={20} className={roomData.status === 'voting' ? 'text-red-500 animate-spin' : 'text-gold animate-pulse'} /><span className={`text-xl md:text-3xl font-black tabular-nums ${roomData.status === 'voting' ? 'text-red-500' : 'text-gold'}`}>{Math.floor(roomData.timeLeft / 60)}:{(roomData.timeLeft % 60).toString().padStart(2, '0')}</span></div>
        <button onClick={() => { if(window.confirm("هروب؟")) { remove(ref(rtdb, `rooms/${roomId}/players/${user.uid}`)); navigate('/dashboard'); }}} className="p-2 text-gray-500 hover:text-red-500"><LogOut size={24}/></button>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        <main className="flex-1 flex flex-col items-center justify-center p-6 relative bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-gold/5 via-transparent to-transparent">
          
          <AnimatePresence mode="wait">
            {roomData.status === "playing" ? (
              <motion.div key="playing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center w-full">
                <div className="bg-white/5 border border-white/10 px-8 py-4 rounded-[2rem] backdrop-blur-xl mb-16">
                  <p className="text-[10px] text-gold font-black uppercase tracking-[0.4em] mb-2 text-center">كلمة العبور</p>
                  <h3 className="text-3xl md:text-5xl font-black italic tracking-widest uppercase">{isImposter ? "؟؟؟؟؟" : roomData.secretWord}</h3>
                </div>
                <div className="flex flex-col md:flex-row items-center gap-16 md:gap-32">
                   <SpeakerNode name={roomData.activeSpeakers?.p1Name} isActive={true} />
                   <div className="hidden md:flex w-24 h-24 rounded-full border-2 border-dashed border-gold/20 items-center justify-center"><Radio className="text-gold/40" size={40} /></div>
                   <SpeakerNode name={roomData.activeSpeakers?.p2Name} isActive={true} />
                </div>
                <div className="mt-20"><a href={DISCORD_LINK} target="_blank" rel="noreferrer" className="bg-[#5865F2] hover:bg-[#4752C4] text-white px-8 py-4 rounded-2xl font-black flex items-center gap-3 shadow-2xl transition-all hover:scale-105 group"><ExternalLink size={20} /> انضم للصوت (Discord)</a></div>
              </motion.div>
            ) : roomData.status === "voting" ? (
              <motion.div key="voting" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.1, opacity: 0 }} className="w-full max-w-4xl p-8 bg-dark-surface/40 border-2 border-red-500/20 rounded-[3.5rem] backdrop-blur-md">
                <div className="text-center mb-10"><Skull className="text-red-500 mx-auto mb-4 animate-pulse" size={48} /><h2 className="text-4xl font-black text-white italic uppercase tracking-tighter">مجلس القضاء</h2><p className="text-gray-500 font-bold mt-2">اختر كياناً لنفيه من البعد</p></div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {playersList.filter(p => p.isAlive !== false).map((p) => (
                    <motion.button key={p.id} whileHover={{ y: -5 }} onClick={() => handleVote(p.id)} disabled={votedFor || p.id === user.uid || !isAlive} className={`relative p-6 rounded-[2.5rem] border-2 transition-all flex flex-col items-center gap-3 ${votedFor === p.name ? 'border-green-500 bg-green-500/10' : 'border-white/5 bg-black/40 hover:border-gold/50'}`}><div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center font-black text-xl text-gold">{p.name[0]}</div><span className="font-black text-xs text-white uppercase truncate w-full text-center">{p.name}</span>{p.votes > 0 && <span className="bg-red-500/20 text-red-500 text-[10px] font-black px-2 py-1 rounded-lg">أصوات: {p.votes}</span>}</motion.button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div key="finished" initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="text-center"><Trophy size={100} className="text-gold mx-auto mb-6 shadow-gold" /><h1 className="text-6xl md:text-8xl font-black text-white italic uppercase mb-4 tracking-tighter">انتهى البروتوكول</h1><p className="text-3xl font-black text-gold uppercase tracking-widest">{roomData.winner === "innocents" ? "فوز الكيانات الحية" : "فوز المحتال الخفي"}</p><button onClick={() => navigate('/dashboard')} className="mt-12 bg-gold text-black px-12 py-4 rounded-full font-black text-xl hover:scale-110 shadow-lg shadow-gold/20 transition-transform">العودة للواقع</button></motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* سايد بار الكيانات */}
        <aside className={`fixed lg:relative inset-y-0 left-0 w-80 bg-[#080808] border-r border-gold/10 z-[1000] transform transition-transform duration-500 shadow-2xl ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
          <div className="p-8 h-full flex flex-col">
             <div className="flex justify-between items-center mb-10"><h3 className="text-gold font-black text-2xl italic tracking-tighter uppercase font-tajawal">الكيانات</h3><button onClick={() => setIsSidebarOpen(false)} className="lg:hidden text-gold p-2 bg-white/5 rounded-xl"><X size={24}/></button></div>
             <div className="space-y-4 overflow-y-auto flex-1 custom-scrollbar pr-2">
                {playersList.map((p) => (
                  <div key={p.id} className={`flex items-center justify-between p-4 rounded-2xl border transition-all duration-500 ${p.isAlive === false ? 'opacity-30 border-transparent grayscale' : (roomData.activeSpeakers?.p1 === p.id || roomData.activeSpeakers?.p2 === p.id ? 'bg-gold/10 border-gold shadow-[0_0_10px_rgba(212,175,55,0.1)]' : 'bg-white/5 border-white/5')}`}><div className="flex items-center gap-4"><div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-xs shadow-lg ${p.isAlive === false ? 'bg-gray-800' : 'bg-gold text-black'}`}>{p.name[0].toUpperCase()}</div><div className="text-right"><p className={`font-black text-xs ${p.isAlive === false ? 'line-through text-gray-600' : 'text-white'}`}>{p.name}</p><p className="text-[9px] text-gray-500 font-bold uppercase">{p.isAlive === false ? 'منفي' : 'نشط'}</p></div></div>{p.isAlive === false && <Skull size={14} className="text-red-900" />}</div>
                ))}
             </div>
          </div>
        </aside>
      </div>
      <style>{`.custom-scrollbar::-webkit-scrollbar { width: 3px; } .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(212, 175, 55, 0.2); border-radius: 10px; }`}</style>
    </div>
  );
};

const SpeakerNode = ({ name, isActive }) => (
  <div className="flex flex-col items-center">
    <div className="relative mb-6">
        <AnimatePresence>{isActive && <div className="absolute inset-0 flex items-center justify-center"><div className="flex gap-2 h-12">{[1, 2, 3, 4, 5].map(i => (<motion.div key={i} animate={{ height: [10, 45, 10] }} transition={{ repeat: Infinity, duration: 0.3 + Math.random(), delay: i * 0.1 }} className="w-2 bg-gold/40 rounded-full shadow-[0_0_15px_rgba(212,175,55,0.3)]"/>))}</div><div className="absolute inset-[-30px] rounded-full border border-gold/10 animate-ping"></div></div>}</AnimatePresence>
        <div className={`w-32 h-32 md:w-44 md:h-44 rounded-full border-4 ${isActive ? 'border-gold shadow-[0_0_60px_rgba(212,175,55,0.15)]' : 'border-white/10'} bg-black flex items-center justify-center relative z-10 transition-all duration-700`}><Mic className={isActive ? 'text-gold' : 'text-gray-800'} size={isActive ? 48 : 40} /></div>
    </div>
    <p className={`text-2xl md:text-4xl font-black italic tracking-tighter transition-colors duration-500 ${isActive ? 'text-gold' : 'text-gray-900'}`}>{name || "صمت البعد"}</p>
  </div>
);

export default Game;
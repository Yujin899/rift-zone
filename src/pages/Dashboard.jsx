import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { rtdb, db, auth } from '../firebase';
import { ref, set, get } from 'firebase/database';
import { doc, getDoc } from 'firebase/firestore';
import { useGame } from '../context/GameContext';
import { Gamepad2, Ghost, Users, Brain, Lock, Plus, LogIn, Trophy, Star, Shield, LogOut, AlertCircle } from 'lucide-react';

const Dashboard = () => {
  const { user } = useGame();
  const navigate = useNavigate();
  const [playerData, setPlayerData] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, msg: '' });

  const showToast = (msg) => {
    setToast({ show: true, msg });
    setTimeout(() => setToast({ show: false, msg: '' }), 3000);
  };

  useEffect(() => {
    if (user) {
      getDoc(doc(db, "players", user.uid)).then(snap => snap.exists() && setPlayerData(snap.data()));
    }
  }, [user]);

  const generateArabicId = () => {
    const chars = "ابجدهوزحطيكلمنسعفصقرشتثخذضظغ";
    return Array.from({length: 6}, () => chars[Math.floor(Math.random()*chars.length)]).join('');
  };

  const handleCreateRoom = async () => {
    if (!roomName.trim()) return showToast("أعطِ اسماً لغرفتك أولاً!");
    setLoading(true);
    const roomId = generateArabicId();
    try {
      await set(ref(rtdb, 'rooms/' + roomId), {
        roomName,
        hostId: user.uid,
        hostName: playerData.username,
        maxPlayers: parseInt(maxPlayers),
        status: "waiting",
        players: {
          [user.uid]: { name: playerData.username, id: user.uid, isHost: true }
        }
      });
      navigate(`/lobby/${roomId}`);
    } catch (e) { showToast("فشل في إنشاء الغرفة"); }
    setLoading(false);
  };

  const handleJoinRoom = async () => {
    const id = roomIdInput.trim();
    if (!id) return showToast("أدخل شفرة الغرفة");
    const snap = await get(ref(rtdb, 'rooms/' + id));
    if (snap.exists()) {
      const room = snap.val();
      const playersCount = room.players ? Object.keys(room.players).length : 0;
      if (playersCount >= room.maxPlayers) return showToast("الغرفة ممتلئة!");
      navigate(`/lobby/${id}`);
    } else { showToast("الشفرة غير صحيحة"); }
  };

  if (!playerData) return <div className="h-screen bg-void flex items-center justify-center"><div className="w-10 h-10 border-4 border-gold border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-void text-white font-tajawal p-6">
      <AnimatePresence>
        {toast.show && (
          <motion.div initial={{ y: -50 }} animate={{ y: 20 }} exit={{ y: -50 }} className="fixed top-0 left-1/2 -translate-x-1/2 z-[500] bg-red-600/20 border border-red-500 p-4 rounded-xl backdrop-blur-md flex items-center gap-2">
            <AlertCircle size={18}/> {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      <header className="flex justify-between items-center mb-12 max-w-7xl mx-auto border-b border-gold/10 pb-6">
        <div className="text-2xl font-black text-gold">RIFTZONE</div>
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-[10px] text-gold uppercase font-black">{playerData.rank}</p>
            <p className="font-black">{playerData.username}</p>
          </div>
          <div className="w-12 h-12 bg-gold text-black flex items-center justify-center rounded-xl font-black text-xl">{playerData.username[0]}</div>
          <button onClick={() => auth.signOut()} className="p-2 text-gray-500 hover:text-red-500 transition-colors"><LogOut/></button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto" dir="rtl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <StatBox label="النقاط" value={playerData.score} icon={<Trophy color="#d4af37"/>}/>
          <StatBox label="المستوى" value={playerData.level} icon={<Star color="#d4af37"/>}/>
          <StatBox label="الحالة" value="عالق" icon={<Shield color="#d4af37"/>}/>
        </div>

        <h2 className="text-3xl font-black mb-8 flex items-center gap-3">تحديات البعد <Gamepad2 className="text-gold"/></h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <GameCard title="الامبوستر" icon={<Ghost size={40}/>} isActive={true} onClick={() => setIsModalOpen(true)} desc="اكتشف الخائن المختبئ." color="border-red-500/20 hover:border-red-500/50"/>
          <GameCard title="المافيا" icon={<Users size={40}/>} isActive={false} desc="قريباً: حرب العصابات." color="border-blue-500/10"/>
          <GameCard title="تريفيا" icon={<Brain size={40}/>} isActive={false} desc="قريباً: شفرة المعلومات." color="border-purple-500/10"/>
        </div>
      </main>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-black/90 backdrop-blur-md"/>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="bg-dark-surface border-2 border-gold/30 p-8 rounded-[2.5rem] max-w-md w-full relative z-10 shadow-2xl">
              <h2 className="text-2xl font-black text-gold text-center mb-6">إعداد الثغرة</h2>
              <div className="space-y-6 text-right">
                <div className="space-y-2">
                  <label className="text-xs text-gray-500 font-bold">اسم الغرفة</label>
                  <input type="text" placeholder="مثلاً: غرفة الرعب" className="w-full bg-black border border-white/10 p-4 rounded-xl text-right outline-none focus:border-gold" onChange={(e) => setRoomName(e.target.value)}/>
                </div>
                <div className="space-y-2">
                  <label className="flex justify-between text-xs text-gold font-bold"><span>السعة</span> <span>{maxPlayers} لاعب</span></label>
                  <input type="range" min="3" max="25" value={maxPlayers} onChange={(e) => setMaxPlayers(e.target.value)} className="w-full accent-gold cursor-pointer"/>
                </div>
                <button onClick={handleCreateRoom} disabled={loading} className="w-full bg-gold text-black font-black py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-gold-light transition-all shadow-lg shadow-gold/20"><Plus size={20}/> {loading ? "جاري البناء..." : "إنشاء غرفة"}</button>
                <div className="relative py-2"><div className="absolute inset-0 flex items-center"><span className="w-full border-t border-white/5"></span></div><div className="relative flex justify-center text-xs"><span className="bg-dark-surface px-4 text-gray-700 italic">أو انضم بشفرة</span></div></div>
                <input type="text" placeholder="أدخل الشفرة العربية" className="w-full bg-black border border-white/10 p-4 rounded-xl text-center text-gold font-bold text-xl outline-none" onChange={(e) => setRoomIdInput(e.target.value)}/>
                <button onClick={handleJoinRoom} className="w-full bg-white/5 border border-white/10 text-white font-black py-4 rounded-xl hover:bg-white/10 transition-all"><LogIn size={20}/> انضمام</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const StatBox = ({ label, value, icon }) => (
  <div className="bg-dark-surface p-6 rounded-3xl border border-white/5 flex items-center justify-between group hover:border-gold/20 transition-all">
    <div className="text-right"><p className="text-[10px] font-black text-gray-600 uppercase mb-1">{label}</p><p className="text-2xl font-black group-hover:text-gold transition-colors">{value}</p></div>
    <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center text-gold group-hover:scale-110 transition-transform">{icon}</div>
  </div>
);

const GameCard = ({ title, icon, desc, isActive, onClick, color }) => (
  <motion.div whileHover={isActive ? { y: -10 } : {}} onClick={isActive ? onClick : null} className={`p-8 rounded-[2.5rem] border-2 transition-all ${color} ${isActive ? 'bg-dark-surface cursor-pointer shadow-lg shadow-black/20' : 'bg-dark-surface/40 opacity-50'}`}>
    <div className={`mb-6 flex justify-end ${isActive ? 'text-gold' : 'text-gray-700'}`}>{icon}</div>
    <h3 className="text-2xl font-black mb-3">{title}</h3>
    <p className="text-gray-500 text-sm mb-6">{desc}</p>
    {isActive ? <div className="flex justify-end items-center gap-2 text-gold font-black"><span>ابدأ المعركة</span> <Plus size={16}/></div> : <div className="flex justify-end items-center gap-2 text-gray-700 font-bold"><span>قيد التجهيز</span> <Lock size={16}/></div>}
  </motion.div>
);

export default Dashboard;
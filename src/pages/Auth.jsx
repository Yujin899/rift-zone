import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { registerPlayer, loginPlayer } from '../authService';

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // ريجيكس يقبل الحروف العربية والمسافات فقط
  const arabicRegex = /^[\u0621-\u064A\u0660-\u0669 ]+$/;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!arabicRegex.test(form.username)) {
      setError("نعتذر.. قوانين البعد تمنع الأسماء الأعجمية. استخدم حروف لغة الضاد فقط.");
      return;
    }

    setLoading(true);
    try {
      if (isLogin) await loginPlayer(form.username, form.password);
      else await registerPlayer(form.username, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError("فشل الاتصال بالبوابة.. تأكد من هوية اللاعب وكود التشفير.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-void p-4 font-tajawal">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }} 
        animate={{ scale: 1, opacity: 1 }}
        className="bg-dark-surface border-2 border-gold/20 p-8 md:p-12 rounded-[2.5rem] w-full max-w-md shadow-[0_0_60px_rgba(212,175,55,0.1)]"
      >
        <div className="text-center mb-10">
          <h2 className="text-4xl font-black text-gold mb-2 tracking-tighter">
            {isLogin ? "تسجيل الدخول" : "إنشاء هوية لاعب"}
          </h2>
          <p className="text-gray-500 text-sm">اكتب اسمك بالعربي لنتعرف عليك في هذا البعد</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-gold/70 mr-2 uppercase tracking-widest">اسم المستخدم (بالعربي)</label>
            <input 
              type="text" 
              required
              dir="rtl"
              placeholder="مثال: الفارس العربي"
              className={`w-full bg-black/60 border ${error ? 'border-red-500' : 'border-white/10'} p-4 rounded-2xl text-white outline-none focus:border-gold transition-all text-lg`}
              onChange={e => setForm({...form, username: e.target.value})}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-gold/70 mr-2 uppercase tracking-widest">كود التشفير (السر)</label>
            <input 
              type="password" 
              required
              className="w-full bg-black/60 border border-white/10 p-4 rounded-2xl text-white outline-none focus:border-gold text-lg"
              onChange={e => setForm({...form, password: e.target.value})}
            />
          </div>

          {error && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 text-xs font-bold text-center bg-red-500/10 p-2 rounded-lg">
              {error}
            </motion.p>
          )}

          <button 
            disabled={loading}
            className="w-full bg-gold text-black font-black py-5 rounded-2xl hover:bg-gold-light hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-gold/20 disabled:opacity-50"
          >
            {loading ? "جاري اختراق البوابة..." : (isLogin ? "دخول النظام" : "تسجيل الهوية")}
          </button>
        </form>

        <p 
          className="text-center mt-8 text-gray-500 cursor-pointer hover:text-gold transition-colors font-bold text-sm"
          onClick={() => setIsLogin(!isLogin)}
        >
          {isLogin ? "لا تملك هوية رقمية؟ اصنع واحدة" : "لديك هوية بالفعل؟ سجل دخولك"}
        </p>
      </motion.div>
    </div>
  );
};

export default Auth;